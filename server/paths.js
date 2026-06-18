import { homedir } from 'node:os';
import { join } from 'node:path';

// All app data lives under one root (overridable for tests/dev).
export const ROOT = process.env.WT_MANAGER_DIR || join(homedir(), '.wt-manager');
export const CONFIG_FILE = join(ROOT, 'config.json');

// Per-account isolated VS Code profile and Claude CLI config dirs.
export const vscodeProfileDir = (id) => join(ROOT, 'vscode-profiles', id);
export const claudeProfileDir = (id) => join(ROOT, 'claude-profiles', id);
