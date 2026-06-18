import { spawn } from 'node:child_process';
import { mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join, delimiter } from 'node:path';
import { homedir } from 'node:os';

// macOS defaults — overridable via settings.
export const DEFAULT_EDITOR_APP = 'Visual Studio Code';
export const DEFAULT_BASE_USER_DIR = join(homedir(), 'Library', 'Application Support', 'Code', 'User');
export const DEFAULT_EXTENSIONS_DIR = join(homedir(), '.vscode', 'extensions');

// Pure: builds the editor command using macOS `open` (via LaunchServices), which
// finds the app regardless of PATH / App Translocation — unlike the `code` CLI.
// With an account we open an ISOLATED instance (`open -n` + own user-data-dir =>
// own Claude login) sharing installed extensions, and point the integrated
// terminal's CLI at the account config dir.
export function editorLaunch({ editorApp = DEFAULT_EDITOR_APP, path, account = null, extensionsDir = DEFAULT_EXTENSIONS_DIR }) {
  if (account) {
    return {
      cmd: 'open',
      args: ['-na', editorApp, '--args', '--user-data-dir', account.userDataDir, '--extensions-dir', extensionsDir, '--new-window', path],
      env: { CLAUDE_CONFIG_DIR: account.configDir },
    };
  }
  return { cmd: 'open', args: ['-a', editorApp, path], env: {} };
}

// Pure: builds the terminal command (macOS `open -a <app> <path>`).
export function terminalLaunch({ terminal = 'Terminal', path }) {
  return { cmd: 'open', args: ['-a', terminal, path] };
}

// Creates an account's isolated VS Code profile + Claude config dir, seeding the
// profile with the user's existing settings/keybindings so it feels familiar.
export function ensureAccountDirs(account, { baseUserDir = DEFAULT_BASE_USER_DIR } = {}) {
  const userDir = join(account.userDataDir, 'User');
  mkdirSync(userDir, { recursive: true });
  mkdirSync(account.configDir, { recursive: true });
  for (const file of ['settings.json', 'keybindings.json']) {
    const src = join(baseUserDir, file);
    const dest = join(userDir, file);
    if (existsSync(src) && !existsSync(dest)) {
      try {
        copyFileSync(src, dest);
      } catch {
        /* best-effort seeding */
      }
    }
  }
}

// Side-effecting launcher. Resolves when the command launches OK, rejects with a
// readable message on failure — and NEVER throws an unhandled 'error' that could
// crash the server. `open` returns immediately after handing off to the app.
function launch({ cmd, args, env = {} }) {
  return new Promise((resolve, reject) => {
    const PATH = [process.env.PATH || '', '/usr/local/bin', '/opt/homebrew/bin'].filter(Boolean).join(delimiter);
    let stderr = '';
    let child;
    try {
      child = spawn(cmd, args, { env: { ...process.env, ...env, PATH } });
    } catch (err) {
      reject(err);
      return;
    }
    child.on('error', (err) =>
      reject(err.code === 'ENOENT' ? new Error(`Comando "${cmd}" não encontrado.`) : err),
    );
    if (child.stderr) child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `Não foi possível abrir (código ${code}).`));
    });
  });
}

export function openInVSCode(opts) {
  return launch(editorLaunch(opts));
}

export function openTerminal(opts) {
  return launch(terminalLaunch(opts));
}
