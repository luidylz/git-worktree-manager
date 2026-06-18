import { useCallback, useEffect, useState } from 'react';
import { FolderGit2, RefreshCw, Trash2, ChevronDown, AlertCircle } from 'lucide-react';
import { IconButton, Spinner, useToast } from '../ui.jsx';
import { api } from '../api.js';
import { WorktreeCard } from './WorktreeCard.jsx';

export function RepoSection({ project, repo, onRepoRemoved, reloadSignal }) {
  const toast = useToast();
  const [worktrees, setWorktrees] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      setWorktrees(await api.worktrees(repo.id));
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setRefreshing(false);
    }
  }, [repo.id]);

  useEffect(() => {
    load();
  }, [load, reloadSignal]);

  const count = worktrees?.length ?? 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-surface/70">
      <header className="flex items-center gap-3 px-4 py-3">
        <button onClick={() => setOpen((o) => !o)} className="grid h-7 w-7 place-items-center text-faint hover:text-text">
          <ChevronDown size={16} className={`transition-transform duration-200 ${open ? '' : '-rotate-90'}`} />
        </button>
        <FolderGit2 size={17} className="text-brand" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-display text-[15px] font-semibold">{repo.name}</h3>
            <span className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[10.5px] text-muted">
              base: {repo.defaultBase}
            </span>
          </div>
          <p className="truncate font-mono text-[11px] text-faint" title={repo.path}>
            {repo.path}
          </p>
        </div>
        <span className="flex-1" />
        <span className="tnum text-[12px] text-muted">
          {count} {count === 1 ? 'worktree' : 'worktrees'}
        </span>
        <IconButton icon={RefreshCw} label="Recarregar" loading={refreshing} onClick={load} />
        <IconButton icon={Trash2} label="Remover repositório do projeto" tone="danger" onClick={onRepoRemoved} />
      </header>

      {open && (
        <div className="border-t border-border-soft p-3">
          {error ? (
            <div className="flex items-center gap-2 rounded-lg bg-[#241317] px-3 py-2.5 text-[13px] text-behind">
              <AlertCircle size={15} /> {error}
            </div>
          ) : worktrees === null ? (
            <div className="flex items-center gap-2 px-2 py-6 text-[13px] text-faint">
              <Spinner /> carregando worktrees…
            </div>
          ) : (
            <div className="grid gap-2.5 md:grid-cols-2">
              {worktrees.map((wt, i) => (
                <WorktreeCard
                  key={wt.path}
                  worktree={wt}
                  project={project}
                  repo={repo}
                  onChanged={load}
                  style={{ animationDelay: `${i * 35}ms` }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
