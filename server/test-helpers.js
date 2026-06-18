import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { simpleGit } from 'simple-git';

export function makeTempDir(prefix = 'wt-test-') {
  return mkdtempSync(join(tmpdir(), prefix));
}

// Creates a real git repo with one initial commit on `branch`.
export async function initRepo({ branch = 'preprd' } = {}) {
  const dir = makeTempDir();
  const git = simpleGit(dir);
  await git.init(['-b', branch]);
  await git.addConfig('user.email', 'test@example.com');
  await git.addConfig('user.name', 'Test User');
  writeFileSync(join(dir, 'README.md'), '# test\n');
  await git.add('.');
  await git.commit('init');
  return { dir, git };
}

// Creates an empty bare repo usable as `origin`.
export async function initBareRepo() {
  const dir = makeTempDir('wt-bare-');
  await simpleGit(dir).init(['--bare']);
  return dir;
}

export function cleanup(...dirs) {
  for (const d of dirs) {
    // Safety: never let a bad path nuke the cwd or root.
    if (!d || d === '.' || d === '/' || d === process.cwd()) continue;
    try {
      rmSync(d, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
}
