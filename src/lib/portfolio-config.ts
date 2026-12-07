export type PortfolioConfig = { url: string; key: string; mediaOrigin: string; serverKeyVar?: string };

/** Media is served straight from the portfolio database's own Storage when the origin equals its URL. */
export function usesPortfolioStorage(config: PortfolioConfig): boolean {
  return config.mediaOrigin === config.url;
}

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
  const config: PortfolioConfig = { url: url.replace(/\/$/, ''), key, mediaOrigin: mediaOrigin.replace(/\/$/, '') };
  // Only the NAME of an existing server-side variable is configured; its value never appears in files.
  const serverKeyVar = env['PORTFOLIO_SUPABASE_SERVER_KEY_VAR']?.trim();
  if (serverKeyVar) {
    if (!/^[A-Z][A-Z0-9_]*$/.test(serverKeyVar) || serverKeyVar.startsWith('VITE_') || serverKeyVar.startsWith('PORTFOLIO_')) {
      throw new Error('Некорректное имя серверной переменной ключа раздела работ.');
    }
    config.serverKeyVar = serverKeyVar;
  }
  return config;
}