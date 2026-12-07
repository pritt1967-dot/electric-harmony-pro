import { createServerOnlyFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { createPublicSupabaseClient } from './supabase-public';
import { resolvePortfolioConfig, usesPortfolioStorage, type PortfolioConfig } from './portfolio-config';
import { createPublicProjectMediaQueries, canServePublicProjectPhoto, canServePublicProjectVideo } from './public-project-media.server';

export const getPortfolioConfig = createServerOnlyFn(() => resolvePortfolioConfig({
  PORTFOLIO_SUPABASE_URL: process.env['PORTFOLIO_SUPABASE_URL'],
  PORTFOLIO_SUPABASE_PUBLISHABLE_KEY: process.env['PORTFOLIO_SUPABASE_PUBLISHABLE_KEY'],
  PORTFOLIO_MEDIA_ORIGIN: process.env['PORTFOLIO_MEDIA_ORIGIN'],
  PORTFOLIO_SUPABASE_SERVER_KEY_VAR: process.env['PORTFOLIO_SUPABASE_SERVER_KEY_VAR'],
}));

/** Server-only key named by PORTFOLIO_SUPABASE_SERVER_KEY_VAR; used only for publication-filtered reads and media. */
function portfolioServerKey(config: PortfolioConfig): string | null {
  if (!config.serverKeyVar) return null;
  const value = process.env[config.serverKeyVar]?.trim();
  if (!value) throw new Error('Серверный ключ раздела работ не задан в окружении процесса.');
  return value;
}

export function createPortfolioPublicClient() {
  const config = getPortfolioConfig();
  if (!config) return createPublicSupabaseClient();
  const serverKey = portfolioServerKey(config);
  if (serverKey) {
    return createClient<Database>(config.url, serverKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (input, init) => {
        const timeout = AbortSignal.timeout(10_000);
        return fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
      } },
    });
  }
  return createClient<Database>(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (config.key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${config.key}`) headers.delete('Authorization');
      headers.set('apikey', config.key);
      const timeout = AbortSignal.timeout(10_000);
      const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
      return fetch(input, { ...init, headers, signal });
    } },
  });
}

/** Only published portfolio media is relayed; no credentials leave this server. */
export async function serveConfiguredPortfolioMedia(kind: 'photo' | 'video', path: string, requestUrl: string): Promise<Response | null> {
  const config = getPortfolioConfig();
  if (!config) return null;
  if (new URL(requestUrl).origin === config.mediaOrigin) throw new Error('Источник файлов не должен совпадать с этим сайтом.');
  const queries = createPublicProjectMediaQueries(createPortfolioPublicClient());
  if (usesPortfolioStorage(config)) {
    // Own Storage mode: portfolio, posters and client-review photos live in the same database; fail closed.
    const ok = kind === 'video' ? await canServePublicProjectVideo(queries, path) : await canServePublicProjectPhoto(queries, path);
    return ok ? servePortfolioStorage(kind, path) : new Response('Not found', { status: 404 });
  }
  const allowed = kind === 'video'
    ? await queries.hasPublishedVideo(path)
    : (await Promise.all([queries.hasPublishedImage(path), queries.hasPublishedPoster(path), queries.hasPublishedLegacyReview(path)])).some(Boolean);
  // Photos not belonging to the portfolio may still be existing review photos.
  if (!allowed) return kind === 'photo' ? null : new Response('Not found', { status: 404 });
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const source = `${config.mediaOrigin}/api/public/${kind}/${encodedPath}`;
  if (kind === 'video') return new Response(null, { status: 302, headers: { Location: source, 'Cache-Control': 'no-store' } });
  const response = await fetch(source, { signal: AbortSignal.timeout(15_000), redirect: 'manual' });
  const contentType = response.headers.get('Content-Type') ?? '';
  if (!response.ok || !contentType.startsWith('image/')) return new Response('Not found', { status: 404 });
  return new Response(response.body, { headers: { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=3600' } });
}
/** Publication was verified by the caller; files come from the portfolio database's own Storage. */
async function servePortfolioStorage(kind: 'photo' | 'video', path: string): Promise<Response> {
  const storage = createPortfolioPublicClient().storage;
  if (kind === 'video') {
    const signed = await storage.from('work-videos').createSignedUrl(path, 3600);
    if (signed.error || !signed.data?.signedUrl) return new Response('Not found', { status: 404 });
    return new Response(null, { status: 302, headers: { Location: signed.data.signedUrl, 'Cache-Control': 'no-store' } });
  }
  const file = await storage.from('projects').download(path);
  if (file.error || !file.data) return new Response('Not found', { status: 404 });
  return new Response(file.data.stream(), { headers: { 'Content-Type': file.data.type || 'image/jpeg', 'Cache-Control': 'public, max-age=3600' } });
}
