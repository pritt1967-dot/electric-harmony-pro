import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolvePortfolioConfig } from './portfolio-config';

const separate = {
  PORTFOLIO_SUPABASE_URL: 'https://portfolio.example.org',
  PORTFOLIO_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  PORTFOLIO_MEDIA_ORIGIN: 'https://media.example.org',
};

test('portfolio configuration selects a separate source without modifying global keys', () => {
  const env = { ...separate, SUPABASE_URL: 'https://global.example.org', SUPABASE_PUBLISHABLE_KEY: 'global-test', VITE_SUPABASE_URL: 'https://build.example.org' };
  const before = { ...env };
  assert.deepEqual(resolvePortfolioConfig(env), { url: separate.PORTFOLIO_SUPABASE_URL, key: separate.PORTFOLIO_SUPABASE_PUBLISHABLE_KEY, mediaOrigin: separate.PORTFOLIO_MEDIA_ORIGIN });
  assert.deepEqual(env, before);
});
test('no override keeps existing configuration', () => {
  assert.equal(resolvePortfolioConfig({ SUPABASE_URL: 'https://global.example.org' }), null);
});
test('partial configuration fails rather than mixing keys from different databases', () => {
  assert.throws(() => resolvePortfolioConfig({ PORTFOLIO_SUPABASE_URL: separate.PORTFOLIO_SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: 'global-test' }));
});
test('private key and unsafe media origin are rejected', () => {
  assert.throws(() => resolvePortfolioConfig({ ...separate, PORTFOLIO_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test' }));
  assert.throws(() => resolvePortfolioConfig({ ...separate, PORTFOLIO_MEDIA_ORIGIN: 'http://media.example.org' }));
});test('server key is configured only by variable name and storage mode is detected', async () => {
  const { usesPortfolioStorage } = await import('./portfolio-config');
  const cfg = resolvePortfolioConfig({ ...separate, PORTFOLIO_MEDIA_ORIGIN: separate.PORTFOLIO_SUPABASE_URL, PORTFOLIO_SUPABASE_SERVER_KEY_VAR: 'FINANCE_SUPABASE_SERVICE_ROLE_KEY' });
  assert.equal(cfg?.serverKeyVar, 'FINANCE_SUPABASE_SERVICE_ROLE_KEY');
  assert.equal(usesPortfolioStorage(cfg!), true);
  assert.equal(usesPortfolioStorage(resolvePortfolioConfig(separate)!), false);
  assert.throws(() => resolvePortfolioConfig({ ...separate, PORTFOLIO_SUPABASE_SERVER_KEY_VAR: 'VITE_KEY' }));
  assert.throws(() => resolvePortfolioConfig({ ...separate, PORTFOLIO_SUPABASE_SERVER_KEY_VAR: 'eyJhbGciOi.secret' }));
});
