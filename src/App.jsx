import { useCallback, useEffect, useState } from 'react';
import { Plus, FolderPlus, GitBranch, Users, FolderGit2, Boxes, Trash2, ChevronDown } from 'lucide-react';
import { Button, IconButton, Spinner, useToast } from './ui.jsx';
import { api } from './api.js';
import { RepoSection } from './components/RepoSection.jsx';
import { NewWorktreeDialog, AddProjectDialog, AddRepoDialog, AccountsDialog } from './components/Dialogs.jsx';

export default function App() {
  const toast = useToast();
  const [state, setState] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [dialog, setDialog] = useState(null); // 'project' | 'repo' | 'worktree' | 'accounts'
  const [wtRefresh, setWtRefresh] = useState(0); // bump para recarregar a lista de worktrees das RepoSections

  const reload = useCallback(async () => {
    const next = await api.getState();
    setState(next);
    setActiveId((cur) => {
      if (cur && next.projects.some((p) => p.id === cur)) return cur;
      return next.projects[0]?.id ?? null;
    });
    return next;
  }, []);

  useEffect(() => {
    reload().catch((e) => toast.error(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!state) {
    return (
      <div className="grid h-full place-items-center text-faint">
        <span className="flex items-center gap-2 text-sm">
          <Spinner /> carregando…
        </span>
      </div>
    );
  }

  const { projects, claudeAccounts } = state;
  const active = projects.find((p) => p.id === activeId) || null;

  async function setAccount(projectId, accountId) {
    try {
      await api.updateProject(projectId, { claudeAccountId: accountId || null });
      await reload();
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function removeRepo(projectId, repoId) {
    try {
      await api.removeRepo(projectId, repoId);
      await reload();
      toast.success('Repositório removido do projeto');
    } catch (e) {
      toast.error(e.message);
    }
  }

  async function removeProject(projectId) {
    try {
      await api.removeProject(projectId);
      await reload();
    } catch (e) {
      toast.error(e.message);
    }
  }

  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col px-5">
      {/* Header */}
      <header className="flex items-center gap-3 py-5">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-[#06140f] shadow-[0_8px_24px_-10px_rgba(52,211,153,0.7)]">
          <Boxes size={19} strokeWidth={2.2} />
        </div>
        <div className="flex-1">
          <h1 className="font-display text-[19px] font-semibold leading-none">Worktrees</h1>
          <p className="mt-1 text-[12px] text-faint">gerenciador local de projetos e branches</p>
        </div>
        <Button variant="ghost" onClick={() => setDialog('accounts')}>
          <Users size={15} /> Contas do Claude
        </Button>
      </header>

      {/* Project tabs */}
      <nav className="flex items-center gap-1.5 overflow-x-auto border-b border-border pb-3">
        {projects.map((p) => (
          <button
            key={p.id}
            onClick={() => setActiveId(p.id)}
            className={`group relative flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-[13.5px] transition-colors ${
              p.id === activeId ? 'bg-surface text-text' : 'text-muted hover:bg-surface/60 hover:text-text'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${p.id === activeId ? 'bg-brand' : 'bg-faint group-hover:bg-muted'}`}
            />
            {p.name}
            <span className="tnum text-[11px] text-faint">{p.repos?.length || 0}</span>
          </button>
        ))}
        <button
          onClick={() => setDialog('project')}
          className="flex shrink-0 items-center gap-1 rounded-lg px-3 py-2 text-[13px] text-faint transition-colors hover:bg-surface/60 hover:text-text"
        >
          <Plus size={15} /> Projeto
        </button>
      </nav>

      {/* Body */}
      <main className="flex-1 overflow-y-auto py-5">
        {projects.length === 0 ? (
          <EmptyState
            icon={Boxes}
            title="Comece criando um projeto"
            hint="Cada projeto é uma aba e agrupa os repositórios de uma empresa ou produto."
            action={
              <Button variant="primary" onClick={() => setDialog('project')}>
                <Plus size={15} /> Novo projeto
              </Button>
            }
          />
        ) : (
          active && (
            <div className="animate-fade-in space-y-4">
              {/* Project toolbar */}
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-display text-[22px] font-semibold">{active.name}</h2>
                <AccountSelect
                  accounts={claudeAccounts}
                  value={active.claudeAccountId || ''}
                  onChange={(v) => setAccount(active.id, v)}
                  onManage={() => setDialog('accounts')}
                />
                <span className="flex-1" />
                <Button variant="subtle" onClick={() => setDialog('repo')}>
                  <FolderPlus size={15} /> Repositório
                </Button>
                <Button
                  variant="primary"
                  onClick={() => setDialog('worktree')}
                  disabled={!active.repos || active.repos.length === 0}
                >
                  <GitBranch size={15} /> Novo worktree
                </Button>
                <button
                  onClick={() => removeProject(active.id)}
                  title="Excluir projeto"
                  className="grid h-9 w-9 place-items-center rounded-lg text-faint transition-colors hover:bg-[#241317] hover:text-behind"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              {/* Repos */}
              {(!active.repos || active.repos.length === 0) ? (
                <EmptyState
                  icon={FolderGit2}
                  title="Nenhum repositório neste projeto"
                  hint="Adicione as pastas git deste projeto (ex.: o repositório do front e o do back)."
                  action={
                    <Button variant="subtle" onClick={() => setDialog('repo')}>
                      <FolderPlus size={15} /> Adicionar repositório
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {active.repos.map((repo) => (
                    <RepoSection
                      key={repo.id}
                      project={active}
                      repo={repo}
                      reloadSignal={wtRefresh}
                      onRepoRemoved={() => removeRepo(active.id, repo.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        )}
      </main>

      {/* Dialogs */}
      <AddProjectDialog
        open={dialog === 'project'}
        onClose={() => setDialog(null)}
        onCreated={(p) => {
          reload().then(() => setActiveId(p.id));
        }}
      />
      {active && (
        <>
          <AddRepoDialog
            open={dialog === 'repo'}
            onClose={() => setDialog(null)}
            project={active}
            onAdded={() => {
              reload();
              setWtRefresh((n) => n + 1);
            }}
          />
          <NewWorktreeDialog
            open={dialog === 'worktree'}
            onClose={() => setDialog(null)}
            project={active}
            onCreated={() => setWtRefresh((n) => n + 1)}
          />
        </>
      )}
      <AccountsDialog open={dialog === 'accounts'} onClose={() => setDialog(null)} accounts={claudeAccounts} onChanged={reload} />
    </div>
  );
}

function AccountSelect({ accounts, value, onChange, onManage }) {
  if (accounts.length === 0) {
    return (
      <button
        onClick={onManage}
        className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-border px-2.5 py-1.5 text-[12.5px] text-muted transition-colors hover:border-brand/50 hover:text-text"
      >
        <Users size={14} /> definir conta Claude
      </button>
    );
  }
  return (
    <div className="relative inline-flex items-center">
      <Users size={14} className="pointer-events-none absolute left-2.5 text-faint" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="tnum appearance-none rounded-lg border border-border bg-surface-2 py-1.5 pl-8 pr-7 text-[12.5px] text-text outline-none transition-colors hover:border-border focus:border-brand/60"
      >
        <option value="">Conta global (padrão)</option>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2 text-faint" />
    </div>
  );
}

function EmptyState({ icon: Icon, title, hint, action }) {
  return (
    <div className="animate-fade-up mt-10 grid place-items-center rounded-2xl border border-dashed border-border bg-surface/40 px-6 py-16 text-center">
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-surface-2 text-faint">
        <Icon size={26} />
      </span>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[13.5px] text-muted">{hint}</p>
      <div className="mt-5">{action}</div>
    </div>
  );
}
