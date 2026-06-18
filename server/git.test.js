import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { simpleGit } from 'simple-git';
import { initRepo, initBareRepo, cleanup } from './test-helpers.js';
import * as gitlib from './git.js';

test('sanitizeBranch replaces slashes and unsafe chars with dashes', () => {
  assert.equal(gitlib.sanitizeBranch('feature/login'), 'feature-login');
  assert.equal(gitlib.sanitizeBranch('bugfix/JIRA-123/x'), 'bugfix-JIRA-123-x');
  assert.equal(gitlib.sanitizeBranch('feature/login '), 'feature-login');
});

test('defaultWorktreePath places worktrees in a sibling <repo>.worktrees dir', () => {
  const p = gitlib.defaultWorktreePath('/Users/me/meu-repo', 'feature/login');
  assert.equal(p, '/Users/me/meu-repo.worktrees/feature-login');
});

test('listBranches returns local branch names', async () => {
  const { dir, git } = await initRepo({ branch: 'preprd' });
  await git.branch(['develop']);
  const branches = await gitlib.listBranches(dir);
  assert.ok(branches.includes('preprd'));
  assert.ok(branches.includes('develop'));
  cleanup(dir);
});

test('addWorktree creates a new branch and folder from base', async () => {
  const { dir } = await initRepo({ branch: 'preprd' });
  const res = await gitlib.addWorktree(dir, { newBranch: 'feature/x', base: 'preprd' });
  assert.equal(res.branch, 'feature/x');
  assert.ok(existsSync(res.path));
  assert.equal(basename(res.path), 'feature-x');
  const st = await simpleGit(res.path).status();
  assert.equal(st.current, 'feature/x');
  cleanup(dir, dirname(res.path));
});

test('addWorktree honors a custom worktreesDir', async () => {
  const { dir } = await initRepo({ branch: 'preprd' });
  const custom = join(dir, '..', 'custom-wts');
  const res = await gitlib.addWorktree(dir, { newBranch: 'feat/c', base: 'preprd', worktreesDir: custom });
  assert.equal(res.path, join(custom, 'feat-c'));
  assert.ok(existsSync(res.path));
  cleanup(dir, custom);
});

test('checkoutWorktree opens an EXISTING branch in a new worktree (no -b)', async () => {
  const { dir, git } = await initRepo({ branch: 'preprd' });
  await git.branch(['develop']); // branch já existe
  const res = await gitlib.checkoutWorktree(dir, { branch: 'develop' });
  assert.equal(res.branch, 'develop');
  assert.ok(existsSync(res.path));
  const st = await simpleGit(res.path).status();
  assert.equal(st.current, 'develop');
  cleanup(dir, dirname(res.path));
});

test('listWorktrees reports the main worktree and added worktrees', async () => {
  const { dir } = await initRepo({ branch: 'preprd' });
  const res = await gitlib.addWorktree(dir, { newBranch: 'feature/y', base: 'preprd' });
  const wts = await gitlib.listWorktrees(dir);
  const branches = wts.map((w) => w.branch);
  assert.ok(branches.includes('preprd'));
  assert.ok(branches.includes('feature/y'));
  const main = wts.find((w) => w.branch === 'preprd');
  assert.equal(main.isMain, true);
  cleanup(dir, dirname(res.path));
});

test('status reports branch and dirty state', async () => {
  const { dir } = await initRepo({ branch: 'preprd' });
  const res = await gitlib.addWorktree(dir, { newBranch: 'feature/z', base: 'preprd' });
  let st = await gitlib.status(res.path);
  assert.equal(st.branch, 'feature/z');
  assert.equal(st.dirty, false);
  writeFileSync(join(res.path, 'new.txt'), 'hi');
  st = await gitlib.status(res.path);
  assert.equal(st.dirty, true);
  assert.ok(st.dirtyCount >= 1);
  cleanup(dir, dirname(res.path));
});

test('removeWorktree deletes the worktree folder', async () => {
  const { dir } = await initRepo({ branch: 'preprd' });
  const res = await gitlib.addWorktree(dir, { newBranch: 'feature/del', base: 'preprd' });
  assert.ok(existsSync(res.path));
  await gitlib.removeWorktree(dir, res.path, { force: true });
  assert.equal(existsSync(res.path), false);
  cleanup(dir, dirname(res.path));
});

test('syncWithBase merges new base commits into the worktree branch', async () => {
  const { dir, git } = await initRepo({ branch: 'preprd' });
  const res = await gitlib.addWorktree(dir, { newBranch: 'feature/sync', base: 'preprd' });
  writeFileSync(join(dir, 'base.txt'), 'from base');
  await git.add('.');
  await git.commit('base change');
  assert.equal(existsSync(join(res.path, 'base.txt')), false);
  await gitlib.syncWithBase(res.path, 'preprd', 'merge');
  assert.ok(existsSync(join(res.path, 'base.txt')));
  cleanup(dir, dirname(res.path));
});

test('push publishes the branch to origin and sets upstream', async () => {
  const { dir, git } = await initRepo({ branch: 'preprd' });
  const bare = await initBareRepo();
  await git.addRemote('origin', bare);
  await git.push(['-u', 'origin', 'preprd']);
  const res = await gitlib.addWorktree(dir, { newBranch: 'feature/push', base: 'preprd' });
  await gitlib.push(res.path);
  const remote = await simpleGit(bare).branch();
  assert.ok(remote.all.includes('feature/push'));
  cleanup(dir, bare, dirname(res.path));
});
