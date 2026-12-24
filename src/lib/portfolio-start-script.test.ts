import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

function temporaryDirectory(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

test('production launcher resolves the env file and server entry from any working directory', (t) => {
  // The launcher is a POSIX shell script. Windows does not provide `sh` by default,
  // so this integration check runs on Linux and is explicitly skipped on Windows.
  if (process.platform === 'win32') {
    t.skip('requires POSIX sh; the production launcher is intentionally POSIX-only');
    return;
  }
  const appRoot = temporaryDirectory('sm-electric-launcher-');
  const otherDirectory = temporaryDirectory('sm-electric-other-cwd-');
  try {
    const scriptsDirectory = join(appRoot, 'scripts');
    const binDirectory = join(appRoot, 'bin');
    mkdirSync(scriptsDirectory, { recursive: true });
    mkdirSync(join(appRoot, '.output', 'server'), { recursive: true });
    mkdirSync(binDirectory, { recursive: true });
    const script = join(scriptsDirectory, 'start-portfolio-production.sh');
    copyFileSync(fileURLToPath(new URL('../../scripts/start-portfolio-production.sh', import.meta.url)), script);
    writeFileSync(join(appRoot, '.env.portfolio.production'), 'PORTFOLIO_TEST=from-file\n');
    writeFileSync(join(appRoot, '.output', 'server', 'index.mjs'), '// test entry\n');
    const capture = join(appRoot, 'capture.txt');
    const fakeNode = join(binDirectory, 'node');
    writeFileSync(fakeNode, '#!/bin/sh\nprintf \'%s\\n\' "$PWD" "$@" > "$CAPTURE_FILE"\n');
    chmodSync(fakeNode, 0o755);
    const result = spawnSync('sh', [script], {
      cwd: otherDirectory,
      env: { ...process.env, PATH: `${binDirectory}:${process.env['PATH'] ?? ''}`, CAPTURE_FILE: capture },
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.error?.message ?? result.stderr ?? 'shell launcher exited without a successful status');
    assert.deepEqual(readFileSync(capture, 'utf8').trim().split('\n'), [
      appRoot,
      `--env-file=${join(appRoot, '.env.portfolio.production')}`,
      join(appRoot, '.output', 'server', 'index.mjs'),
    ]);
  } finally {
    rmSync(appRoot, { recursive: true, force: true });
    rmSync(otherDirectory, { recursive: true, force: true });
  }
});

test('Node env-file keeps existing process variables and loads missing portfolio variables', () => {
  const directory = temporaryDirectory('sm-electric-env-precedence-');
  try {
    const envFile = join(directory, '.env.portfolio.production');
    writeFileSync(envFile, 'PORTFOLIO_TEST=from-file\nPORTFOLIO_ONLY=loaded\n');
    const result = spawnSync(process.execPath, [
      `--env-file=${envFile}`,
      '--eval',
      'process.stdout.write(JSON.stringify([process.env.PORTFOLIO_TEST, process.env.PORTFOLIO_ONLY]))',
    ], {
      env: { ...process.env, PORTFOLIO_TEST: 'from-panel', PORTFOLIO_ONLY: undefined },
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), ['from-panel', 'loaded']);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
