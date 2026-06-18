import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeTempDir, cleanup } from './test-helpers.js';
import { editorLaunch, terminalLaunch, ensureAccountDirs, openInVSCode } from './system.js';

test('editorLaunch without account opens the folder via `open -a` (robust no macOS)', () => {
  const { cmd, args, env } = editorLaunch({ path: '/x/wt' });
  assert.equal(cmd, 'open');
  assert.deepEqual(args, ['-a', 'Visual Studio Code', '/x/wt']);
  assert.deepEqual(env, {});
});

test('editorLaunch with account opens an isolated instance (open -na + flags)', () => {
  const account = { userDataDir: '/uud', configDir: '/cfg' };
  const { cmd, args, env } = editorLaunch({
    editorApp: 'Visual Studio Code',
    path: '/x/wt',
    account,
    extensionsDir: '/ext',
  });
  assert.equal(cmd, 'open');
  assert.deepEqual(args, [
    '-na',
    'Visual Studio Code',
    '--args',
    '--user-data-dir',
    '/uud',
    '--extensions-dir',
    '/ext',
    '--new-window',
    '/x/wt',
  ]);
  assert.equal(env.CLAUDE_CONFIG_DIR, '/cfg');
});

test('terminalLaunch uses macOS `open -a`', () => {
  const { cmd, args } = terminalLaunch({ terminal: 'iTerm', path: '/x/wt' });
  assert.equal(cmd, 'open');
  assert.deepEqual(args, ['-a', 'iTerm', '/x/wt']);
});

test('openInVSCode rejects (não derruba o processo) quando o app não existe', async () => {
  await assert.rejects(() => openInVSCode({ editorApp: '__App_Inexistente_zzz__', path: '/tmp' }));
});

test('ensureAccountDirs creates the dirs and seeds base VS Code settings', () => {
  const baseUserDir = makeTempDir('base-user-');
  writeFileSync(join(baseUserDir, 'settings.json'), '{"editor.fontSize":14}');
  const root = makeTempDir('acct-');
  const account = { id: 'a1', userDataDir: join(root, 'uud'), configDir: join(root, 'cfg') };

  ensureAccountDirs(account, { baseUserDir });

  assert.ok(existsSync(account.userDataDir));
  assert.ok(existsSync(account.configDir));
  const seeded = join(account.userDataDir, 'User', 'settings.json');
  assert.ok(existsSync(seeded));
  assert.equal(readFileSync(seeded, 'utf8'), '{"editor.fontSize":14}');
  cleanup(baseUserDir, root);
});
