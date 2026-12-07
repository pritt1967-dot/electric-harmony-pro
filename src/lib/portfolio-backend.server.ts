import { createServerOnlyFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { createPublicSupabaseClient } from './supabase-public';
import { resolvePortfolioConfig } from './portfolio-config';
import { createPublicProjectMediaQueries } from './public-project-media.server';

export const getPortfolioConfig = createServerOnlyFn(() => resolvePortfolioConfig({
  PORTFOLIO_SUPABASE_URL: process.env['PORTFOLIO_SUPABASE_URL'],
  PORTFOLIO_SUPABASE_PUBLISHABLE_KEY: process.env['PORTFOLIO_SUPABASE_PUBLISHABLE_KEY'],
  PORTFOLIO_MEDIA_ORIGIN: process.env['PORTFOLIO_MEDIA_ORIGIN'],
}));

export function createPortfolioPublicClient() {
  const config = getPortfolioConfig();
  if (!config) return createPublicSupabaseClient();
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