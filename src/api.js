const H = { 'content-type': 'application/json' };
const BASE = '/api';

async function call(path, options) {
  const res = await fetch(`${BASE}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
  return data;
}

const send = (path, method, body) =>
  call(path, { method, headers: H, body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  getState: () => call('/state'),

  addProject: (name) => send('/projects', 'POST', { name }),
  updateProject: (id, patch) => send(`/projects/${id}`, 'PATCH', patch),
  removeProject: (id) => send(`/projects/${id}`, 'DELETE'),

  addRepo: (projectId, body) => send(`/projects/${projectId}/repos`, 'POST', body),
  removeRepo: (projectId, repoId) => send(`/projects/${projectId}/repos/${repoId}`, 'DELETE'),

  branches: (repoId) => call(`/repos/${repoId}/branches`),
  worktrees: (repoId) => call(`/repos/${repoId}/worktrees`),

  createWorktrees: (body) => send('/worktrees', 'POST', body),
  removeWorktree: (body) => send('/worktrees', 'DELETE', body),
  push: (path) => send('/worktrees/push', 'POST', { path }),
  sync: (body) => send('/worktrees/sync', 'POST', body),

  openEditor: (body) => send('/actions/open-editor', 'POST', body),
  openTerminal: (path) => send('/actions/open-terminal', 'POST', { path }),

  addAccount: (name) => send('/claude-accounts', 'POST', { name }),
  removeAccount: (id) => send(`/claude-accounts/${id}`, 'DELETE'),
};
