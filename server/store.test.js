import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { makeTempDir, cleanup } from './test-helpers.js';
import { createStore } from './store.js';

function freshStore() {
  const dir = makeTempDir('wt-store-');
  const file = join(dir, 'config.json');
  return { store: createStore(file), dir };
}

test('a fresh store has default settings and no projects', () => {
  const { store, dir } = freshStore();
  const cfg = store.read();
  assert.deepEqual(cfg.projects, []);
  assert.equal(cfg.settings.editorApp, 'Visual Studio Code');
  cleanup(dir);
});

test('addProject persists a project with an id', () => {
  const { store, dir, } = freshStore();
  const p = store.addProject({ name: 'Projeto Teste' });
  assert.ok(p.id);
  assert.equal(p.name, 'Projeto Teste');
  // a new store reading the same file sees it (persisted)
  const reloaded = createStore(join(dir, 'config.json'));
  assert.equal(reloaded.getProjects().length, 1);
  assert.equal(reloaded.getProjects()[0].name, 'Projeto Teste');
  cleanup(dir);
});

test('addRepo nests a repo under a project', () => {
  const { store, dir } = freshStore();
  const p = store.addProject({ name: 'Projeto Teste' });
  const repo = store.addRepo(p.id, { name: 'meu-app', path: '/x/meu-app', defaultBase: 'preprd' });
  assert.ok(repo.id);
  const project = store.getProjects()[0];
  assert.equal(project.repos.length, 1);
  assert.equal(project.repos[0].name, 'meu-app');
  assert.equal(project.repos[0].defaultBase, 'preprd');
  cleanup(dir);
});

test('updateProject merges a patch', () => {
  const { store, dir } = freshStore();
  const p = store.addProject({ name: 'Projeto Teste' });
  store.updateProject(p.id, { claudeAccountId: 'acc-1' });
  assert.equal(store.getProjects()[0].claudeAccountId, 'acc-1');
  assert.equal(store.getProjects()[0].name, 'Projeto Teste');
  cleanup(dir);
});

test('removeRepo and removeProject delete entities', () => {
  const { store, dir } = freshStore();
  const p = store.addProject({ name: 'Projeto Teste' });
  const repo = store.addRepo(p.id, { name: 'meu-app', path: '/x' });
  store.removeRepo(p.id, repo.id);
  assert.equal(store.getProjects()[0].repos.length, 0);
  store.removeProject(p.id);
  assert.equal(store.getProjects().length, 0);
  cleanup(dir);
});

test('settings can be read and updated', () => {
  const { store, dir } = freshStore();
  store.updateSettings({ terminal: 'iTerm' });
  assert.equal(store.getSettings().terminal, 'iTerm');
  assert.equal(store.getSettings().editorApp, 'Visual Studio Code');
  cleanup(dir);
});

test('claude accounts can be added and removed, detaching from projects', () => {
  const { store, dir } = freshStore();
  const acc = store.addClaudeAccount({ name: 'Empresa A', userDataDir: '/uud', configDir: '/cfg' });
  assert.ok(acc.id);
  assert.equal(store.getClaudeAccounts().length, 1);
  store.updateClaudeAccount(acc.id, { configDir: '/cfg2' });
  assert.equal(store.getClaudeAccounts()[0].configDir, '/cfg2');
  const p = store.addProject({ name: 'Projeto Teste' });
  store.updateProject(p.id, { claudeAccountId: acc.id });
  store.removeClaudeAccount(acc.id);
  assert.equal(store.getClaudeAccounts().length, 0);
  assert.equal(store.getProjects()[0].claudeAccountId, undefined);
  cleanup(dir);
});
