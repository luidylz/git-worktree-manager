import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { existsSync, writeFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { createStore } from './store.js';
import { createRouter } from './routes.js';
import { initRepo, makeTempDir, cleanup } from './test-helpers.js';

async function startServer() {
  const dir = makeTempDir('wt-routes-');
  const store = createStore(join(dir, 'config.json'));
  const app = express();
  app.use(express.json());
  app.use('/api', createRouter(store));
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  return { base: `http://localhost:${server.address().port}/api`, server, dir };
}

const post = (base, path, body) =>
  fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

test('full flow: project -> repo -> worktree -> list', async () => {
  const { base, server, dir } = await startServer();
  const { dir: repoDir } = await initRepo({ branch: 'preprd' });
  try {
    const project = await (await post(base, '/projects', { name: 'Projeto Teste' })).json();
    assert.ok(project.id);

    const repo = await (await post(base, `/projects/${project.id}/repos`, { path: repoDir, defaultBase: 'preprd' })).json();
    assert.equal(repo.name, basename(repoDir));

    const branches = await (await fetch(`${base}/repos/${repo.id}/branches`)).json();
    assert.ok(branches.includes('preprd'));

    const { results } = await (
      await post(base, '/worktrees', {
        projectId: project.id,
        repoIds: [repo.id],
        newBranch: 'feature/api',
        base: 'preprd',
      })
    ).json();
    assert.equal(results[0].ok, true);

    const wts = await (await fetch(`${base}/repos/${repo.id}/worktrees`)).json();
    const fx = wts.find((w) => w.branch === 'feature/api');
    assert.ok(fx);
    assert.equal(fx.status.branch, 'feature/api');

    cleanup(dirname(results[0].path));
  } finally {
    server.close();
    cleanup(dir, repoDir);
  }
});

test('POST /worktrees with mode=existing checks out an existing branch', async () => {
  const { base, server, dir } = await startServer();
  const { dir: repoDir, git } = await initRepo({ branch: 'preprd' });
  await git.branch(['develop']); // branch já existente
  try {
    const project = await (await post(base, '/projects', { name: 'Projeto Teste' })).json();
    const repo = await (await post(base, `/projects/${project.id}/repos`, { path: repoDir, defaultBase: 'preprd' })).json();

    const { results } = await (
      await post(base, '/worktrees', { projectId: project.id, repoIds: [repo.id], mode: 'existing', branch: 'develop' })
    ).json();
    assert.equal(results[0].ok, true, JSON.stringify(results[0]));

    const wts = await (await fetch(`${base}/repos/${repo.id}/worktrees`)).json();
    assert.ok(wts.some((w) => w.branch === 'develop'), 'worktree da branch existente deveria aparecer');

    cleanup(dirname(results[0].path));
  } finally {
    server.close();
    cleanup(dir, repoDir);
  }
});

test('DELETE /worktrees removes a worktree (even with local changes)', async () => {
  const { base, server, dir } = await startServer();
  const { dir: repoDir } = await initRepo({ branch: 'preprd' });
  try {
    const project = await (await post(base, '/projects', { name: 'Projeto Teste' })).json();
    const repo = await (await post(base, `/projects/${project.id}/repos`, { path: repoDir, defaultBase: 'preprd' })).json();
    const { results } = await (
      await post(base, '/worktrees', { projectId: project.id, repoIds: [repo.id], newBranch: 'feature/del', base: 'preprd' })
    ).json();
    assert.equal(results[0].ok, true);

    // read back the path exactly as git reports it (what the frontend uses)
    const wts = await (await fetch(`${base}/repos/${repo.id}/worktrees`)).json();
    const target = wts.find((w) => w.branch === 'feature/del');
    assert.ok(target, 'worktree feature/del deveria existir');

    // make it dirty, like a real in-progress worktree
    writeFileSync(join(target.path, 'wip.txt'), 'work in progress');

    const r = await fetch(`${base}/worktrees`, {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ repoId: repo.id, path: target.path, force: true }),
    });
    assert.equal(r.status, 200, `esperava 200, veio ${r.status}: ${JSON.stringify(await r.clone().json())}`);

    const after = await (await fetch(`${base}/repos/${repo.id}/worktrees`)).json();
    assert.ok(!after.some((w) => w.branch === 'feature/del'), 'worktree deveria ter sido removido');
    assert.equal(existsSync(target.path), false, 'pasta do worktree deveria ter sido apagada');

    // regressão: remover um worktree NÃO pode remover o repositório do projeto
    const state = await (await fetch(`${base}/state`)).json();
    assert.equal(state.projects[0].repos.length, 1, 'o repositório deve continuar no projeto');

    cleanup(dirname(results[0].path));
  } finally {
    server.close();
    cleanup(dir, repoDir);
  }
});

test('adding a non-git folder returns a 400 error', async () => {
  const { base, server, dir } = await startServer();
  try {
    const project = await (await post(base, '/projects', { name: 'X' })).json();
    const r = await post(base, `/projects/${project.id}/repos`, { path: '/tmp/definitely-not-a-repo-xyz' });
    assert.equal(r.status, 400);
    assert.match((await r.json()).error, /repositório git/);
  } finally {
    server.close();
    cleanup(dir);
  }
});
