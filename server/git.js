import { dirname, join, basename } from 'node:path';
import { simpleGit } from 'simple-git';

// Turns a branch name into a filesystem-safe folder name.
// e.g. "feature/login" -> "feature-login"
export function sanitizeBranch(name) {
  return String(name)
    .trim()
    .replace(/[^\w.-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Default location for a repo's worktrees: a sibling "<repo>.worktrees" folder.
export function defaultWorktreePath(repoPath, branch) {
  const repoName = basename(repoPath);
  const parent = dirname(repoPath);
  return join(parent, `${repoName}.worktrees`, sanitizeBranch(branch));
}

// Local branch names, used to pick a base when creating a worktree.
export async function listBranches(repoPath) {
  const res = await simpleGit(repoPath).branchLocal();
  return res.all;
}

// Creates a new branch from `base` and checks it out in a fresh worktree folder.
export async function addWorktree(repoPath, { newBranch, base, worktreesDir } = {}) {
  const targetPath = worktreesDir
    ? join(worktreesDir, sanitizeBranch(newBranch))
    : defaultWorktreePath(repoPath, newBranch);
  const args = ['worktree', 'add', '-b', newBranch, targetPath];
  if (base) args.push(base);
  await simpleGit(repoPath).raw(args);
  return { path: targetPath, branch: newBranch };
}

// Opens an EXISTING branch (local, or a remote one via git's DWIM) in a new worktree.
export async function checkoutWorktree(repoPath, { branch, worktreesDir } = {}) {
  const targetPath = worktreesDir
    ? join(worktreesDir, sanitizeBranch(branch))
    : defaultWorktreePath(repoPath, branch);
  await simpleGit(repoPath).raw(['worktree', 'add', targetPath, branch]);
  return { path: targetPath, branch };
}

// Parses `git worktree list --porcelain` into structured entries.
export async function listWorktrees(repoPath) {
  const out = await simpleGit(repoPath).raw(['worktree', 'list', '--porcelain']);
  const blocks = out
    .split(/\n\n+/)
    .map((b) => b.trim())
    .filter(Boolean);
  return blocks.map((block, idx) => {
    const wt = { path: '', head: null, branch: null, isMain: idx === 0, isBare: false, isDetached: false };
    for (const line of block.split('\n')) {
      if (line.startsWith('worktree ')) wt.path = line.slice('worktree '.length);
      else if (line.startsWith('HEAD ')) wt.head = line.slice('HEAD '.length);
      else if (line.startsWith('branch ')) wt.branch = line.slice('branch '.length).replace('refs/heads/', '');
      else if (line === 'bare') wt.isBare = true;
      else if (line === 'detached') wt.isDetached = true;
    }
    return wt;
  });
}

// Branch + dirty/ahead/behind summary for a single worktree.
export async function status(worktreePath) {
  const st = await simpleGit(worktreePath).status();
  return {
    branch: st.current,
    tracking: st.tracking,
    ahead: st.ahead,
    behind: st.behind,
    dirty: st.files.length > 0,
    dirtyCount: st.files.length,
  };
}

export async function removeWorktree(repoPath, worktreePath, { force = false } = {}) {
  const args = ['worktree', 'remove'];
  if (force) args.push('--force');
  args.push(worktreePath);
  await simpleGit(repoPath).raw(args);
}

// Resolves whether a ref points at a real commit. (simple-git swallows the
// exit-1 from `--quiet` on a missing ref, so we check the output, not a throw.)
async function refExists(git, ref) {
  try {
    const out = await git.raw(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
    return Boolean(out && out.trim());
  } catch {
    return false;
  }
}

// Brings the latest base changes into the worktree's branch.
// Prefers origin/<base> (after a fetch) so it reflects the remote; falls back to the local ref.
export async function syncWithBase(worktreePath, base, strategy = 'merge') {
  const git = simpleGit(worktreePath);
  try {
    await git.fetch();
  } catch {
    /* offline or no remote — fall back to local base */
  }
  let ref;
  if (await refExists(git, `origin/${base}`)) ref = `origin/${base}`;
  else if (await refExists(git, base)) ref = base;
  else throw new Error(`Base "${base}" não encontrada para sincronizar`);
  if (strategy === 'rebase') await git.rebase([ref]);
  else await git.merge([ref]);
}

// Pushes the worktree's branch, setting upstream on first push.
export async function push(worktreePath) {
  const git = simpleGit(worktreePath);
  const st = await git.status();
  if (st.tracking) return git.raw(['push']);
  return git.raw(['push', '-u', 'origin', st.current]);
}
