import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

const DEFAULTS = {
  settings: { editorApp: 'Visual Studio Code', terminal: 'Terminal' },
  projects: [],
  // Claude accounts (profiles) shared across projects; each project may reference one.
  claudeAccounts: [],
};

// File-backed config store. `filePath` is injected so it's trivially testable.
export function createStore(filePath) {
  function load() {
    if (!existsSync(filePath)) return structuredClone(DEFAULTS);
    try {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
      return { ...structuredClone(DEFAULTS), ...parsed };
    } catch {
      return structuredClone(DEFAULTS);
    }
  }

  function save(cfg) {
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, JSON.stringify(cfg, null, 2));
    return cfg;
  }

  function mutate(fn) {
    const cfg = load();
    const result = fn(cfg);
    save(cfg);
    return result;
  }

  function findProject(cfg, id) {
    const project = cfg.projects.find((p) => p.id === id);
    if (!project) throw new Error(`Projeto ${id} não encontrado`);
    return project;
  }

  return {
    read: load,
    getProjects: () => load().projects,
    getSettings: () => load().settings,

    addProject: ({ name }) =>
      mutate((cfg) => {
        const project = { id: randomUUID(), name, repos: [] };
        cfg.projects.push(project);
        return project;
      }),

    updateProject: (id, patch) =>
      mutate((cfg) => {
        const project = findProject(cfg, id);
        Object.assign(project, patch);
        return project;
      }),

    removeProject: (id) =>
      mutate((cfg) => {
        cfg.projects = cfg.projects.filter((p) => p.id !== id);
      }),

    addRepo: (projectId, { name, path, defaultBase = 'main', worktreesDir = null }) =>
      mutate((cfg) => {
        const project = findProject(cfg, projectId);
        const repo = { id: randomUUID(), name, path, defaultBase, worktreesDir };
        project.repos.push(repo);
        return repo;
      }),

    updateRepo: (projectId, repoId, patch) =>
      mutate((cfg) => {
        const project = findProject(cfg, projectId);
        const repo = project.repos.find((r) => r.id === repoId);
        if (!repo) throw new Error(`Repo ${repoId} não encontrado`);
        Object.assign(repo, patch);
        return repo;
      }),

    removeRepo: (projectId, repoId) =>
      mutate((cfg) => {
        const project = findProject(cfg, projectId);
        project.repos = project.repos.filter((r) => r.id !== repoId);
      }),

    updateSettings: (patch) =>
      mutate((cfg) => {
        Object.assign(cfg.settings, patch);
        return cfg.settings;
      }),

    // --- Claude accounts (profiles) ---
    getClaudeAccounts: () => load().claudeAccounts,

    addClaudeAccount: (account) =>
      mutate((cfg) => {
        const saved = { id: randomUUID(), ...account };
        cfg.claudeAccounts.push(saved);
        return saved;
      }),

    updateClaudeAccount: (id, patch) =>
      mutate((cfg) => {
        const account = cfg.claudeAccounts.find((a) => a.id === id);
        if (!account) throw new Error(`Conta ${id} não encontrada`);
        Object.assign(account, patch);
        return account;
      }),

    removeClaudeAccount: (id) =>
      mutate((cfg) => {
        cfg.claudeAccounts = cfg.claudeAccounts.filter((a) => a.id !== id);
        // detach from any project referencing it
        for (const p of cfg.projects) if (p.claudeAccountId === id) delete p.claudeAccountId;
      }),
  };
}
