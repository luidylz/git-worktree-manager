import { Router } from 'express';
import { existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import * as git from './git.js';
import { openInVSCode, openTerminal, ensureAccountDirs } from './system.js';
import { vscodeProfileDir, claudeProfileDir } from './paths.js';

// Wrap handlers so thrown errors (sync or async) become clean JSON 400s.
const h = (fn) => (req, res) => {
  Promise.resolve()
    .then(() => fn(req, res))
    .catch((err) => {
      res.status(400).json({ error: err.message || String(err) });
    });
};

export function createRouter(store) {
  const router = Router();

  function locateRepo(repoId) {
    for (const project of store.getProjects()) {
      const repo = project.repos.find((r) => r.id === repoId);
      if (repo) return { project, repo };
    }
    throw new Error(`Repositório ${repoId} não encontrado`);
  }

  function accountForProject(project) {
    if (!project?.claudeAccountId) return null;
    return store.getClaudeAccounts().find((a) => a.id === project.claudeAccountId) || null;
  }

  // --- State ---
  router.get('/state', h((req, res) => {
    res.json({
      settings: store.getSettings(),
      projects: store.getProjects(),
      claudeAccounts: store.getClaudeAccounts(),
    });
  }));

  // --- Projects ---
  router.post('/projects', h((req, res) => res.json(store.addProject({ name: req.body.name }))));
  router.patch('/projects/:id', h((req, res) => res.json(store.updateProject(req.params.id, req.body))));
  router.delete('/projects/:id', h((req, res) => {
    store.removeProject(req.params.id);
    res.json({ ok: true });
  }));

  // --- Repos ---
  router.post('/projects/:id/repos', h((req, res) => {
    const { path, defaultBase } = req.body;
    if (!path) throw new Error('Informe o caminho do repositório');
    if (!existsSync(join(path, '.git'))) throw new Error('Essa pasta não é um repositório git');
    const repo = store.addRepo(req.params.id, {
      name: req.body.name || basename(path),
      path,
      defaultBase: defaultBase || 'main',
    });
    res.json(repo);
  }));
  router.delete('/projects/:id/repos/:repoId', h((req, res) => {
    store.removeRepo(req.params.id, req.params.repoId);
    res.json({ ok: true });
  }));

  // --- Git reads ---
  router.get('/repos/:repoId/branches', h(async (req, res) => {
    const { repo } = locateRepo(req.params.repoId);
    res.json(await git.listBranches(repo.path));
  }));

  router.get('/repos/:repoId/worktrees', h(async (req, res) => {
    const { repo } = locateRepo(req.params.repoId);
    const worktrees = await git.listWorktrees(repo.path);
    const withStatus = await Promise.all(
      worktrees.map(async (wt) => {
        try {
          return { ...wt, status: await git.status(wt.path) };
        } catch (e) {
          return { ...wt, status: null, statusError: e.message };
        }
      }),
    );
    res.json(withStatus);
  }));

  // --- Worktree mutations ---
  router.post('/worktrees', h(async (req, res) => {
    const { projectId, repoIds, mode = 'new', base } = req.body;
    const branch = req.body.branch || req.body.newBranch;
    if (!branch) throw new Error('Informe a branch');
    const project = store.getProjects().find((p) => p.id === projectId);
    if (!project) throw new Error('Projeto não encontrado');
    const results = [];
    for (const repoId of repoIds || []) {
      const repo = project.repos.find((r) => r.id === repoId);
      if (!repo) {
        results.push({ repoId, ok: false, error: 'repo não encontrado' });
        continue;
      }
      const worktreesDir = repo.worktreesDir || undefined;
      try {
        const out =
          mode === 'existing'
            ? await git.checkoutWorktree(repo.path, { branch, worktreesDir })
            : await git.addWorktree(repo.path, { newBranch: branch, base: base || repo.defaultBase, worktreesDir });
        results.push({ repoId, ok: true, ...out });
      } catch (e) {
        results.push({ repoId, ok: false, error: e.message });
      }
    }
    res.json({ results });
  }));

  router.delete('/worktrees', h(async (req, res) => {
    const { repoId, path, force } = req.body;
    const { repo } = locateRepo(repoId);
    await git.removeWorktree(repo.path, path, { force: Boolean(force) });
    res.json({ ok: true });
  }));

  router.post('/worktrees/push', h(async (req, res) => {
    await git.push(req.body.path);
    res.json({ ok: true });
  }));

  router.post('/worktrees/sync', h(async (req, res) => {
    const { path, base, strategy } = req.body;
    await git.syncWithBase(path, base, strategy || 'merge');
    res.json({ ok: true });
  }));

  // --- System actions ---
  router.post('/actions/open-editor', h(async (req, res) => {
    const { projectId, path } = req.body;
    const settings = store.getSettings();
    const project = store.getProjects().find((p) => p.id === projectId);
    await openInVSCode({
      editorApp: settings.editorApp,
      path,
      account: accountForProject(project),
      extensionsDir: settings.extensionsDir,
    });
    res.json({ ok: true });
  }));

  router.post('/actions/open-terminal', h(async (req, res) => {
    await openTerminal({ terminal: store.getSettings().terminal, path: req.body.path });
    res.json({ ok: true });
  }));

  // --- Claude accounts ---
  router.post('/claude-accounts', h((req, res) => {
    if (!req.body.name) throw new Error('Informe um nome para a conta');
    const account = store.addClaudeAccount({ name: req.body.name });
    store.updateClaudeAccount(account.id, {
      userDataDir: vscodeProfileDir(account.id),
      configDir: claudeProfileDir(account.id),
    });
    const full = store.getClaudeAccounts().find((a) => a.id === account.id);
    ensureAccountDirs(full, { baseUserDir: store.getSettings().baseUserDir });
    res.json(full);
  }));

  router.delete('/claude-accounts/:id', h((req, res) => {
    store.removeClaudeAccount(req.params.id);
    res.json({ ok: true });
  }));

  router.patch('/settings', h((req, res) => res.json(store.updateSettings(req.body))));

  return router;
}
