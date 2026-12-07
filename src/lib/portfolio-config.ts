export type PortfolioConfig = { url: string; key: string; mediaOrigin: string };

export function resolvePortfolioConfig(env: Record<string, string | undefined>): PortfolioConfig | null {
  const url = env['PORTFOLIO_SUPABASE_URL']?.trim();
  const key = env['PORTFOLIO_SUPABASE_PUBLISHABLE_KEY']?.trim();
  const mediaOrigin = env['PORTFOLIO_MEDIA_ORIGIN']?.trim();
  if (!url && !key && !mediaOrigin) return null;
  if (!url || !key || !mediaOrigin) throw new Error('Не полностью настроено отдельное подключение раздела работ.');
  for (const value of [url, mediaOrigin]) {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
      throw new Error('Некорректный адрес отдельного подключения раздела работ.');
    }
  }
  if (key.startsWith('sb_secret_')) throw new Error('Для чтения работ нужен публичный ключ, не секретный.');
  return { url: url.replace(/\/$/, ''), key, mediaOrigin: mediaOrigin.replace(/\/$/, '') };
}