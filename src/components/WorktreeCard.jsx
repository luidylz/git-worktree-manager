import { useState } from 'react';
import {
  Code2,
  SquareTerminal,
  ArrowUpFromLine,
  RefreshCw,
  Trash2,
  GitBranch,
  Check,
  CircleDot,
} from 'lucide-react';
import { IconButton, Spinner, useToast } from '../ui.jsx';
import { api } from '../api.js';

function StatusBadges({ status, isMain }) {
  if (!status) return <span className="text-[11px] text-faint">sem status</span>;
  const { ahead, behind, dirty, dirtyCount, tracking } = status;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {isMain && (
        <span className="rounded-md bg-brand-dim px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wide text-brand">
          principal
        </span>
      )}
      {dirty ? (
        <span className="inline-flex items-center gap-1 rounded-md bg-[#2c2410] px-1.5 py-0.5 text-[11px] font-medium text-dirty">
          <CircleDot size={11} /> {dirtyCount} {dirtyCount === 1 ? 'alteração' : 'alterações'}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] text-muted">
          <Check size={11} className="text-clean" /> limpo
        </span>
      )}
      {ahead > 0 && (
        <span className="tnum rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium text-ahead">↑ {ahead}</span>
      )}
      {behind > 0 && (
        <span className="tnum rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium text-behind">↓ {behind}</span>
      )}
      {!tracking && <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] text-faint">sem upstream</span>}
    </div>
  );
}

export function WorktreeCard({ worktree, project, repo, onChanged, style }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const { path, branch, isMain, status } = worktree;

  async function run(name, fn, successMsg) {
    setBusy(name);
    try {
      await fn();
      if (successMsg) toast.success(successMsg);
      if (name !== 'editor' && name !== 'terminal') onChanged();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div
      style={style}
      className="group animate-fade-up rounded-xl border border-border-soft bg-surface-2/60 p-3.5 transition-colors duration-200 hover:border-border hover:bg-surface-2"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <GitBranch size={15} className="shrink-0 text-faint" />
            <span className="truncate font-mono text-[13.5px] font-medium text-text" title={branch}>
              {branch || '(detached)'}
            </span>
          </div>
          <p className="mt-1.5 truncate font-mono text-[11px] text-faint" title={path}>
            {path}
          </p>
        </div>
        <StatusBadges status={status} isMain={isMain} />
      </div>

      {confirming ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#3a2024] bg-[#1f1416] px-3 py-2">
          <span className="text-[12.5px] text-behind">Remover esse worktree?</span>
          <div className="flex gap-1.5">
            <button
              className="rounded-md px-2 py-1 text-[12px] text-muted hover:text-text"
              onClick={() => setConfirming(false)}
            >
              Cancelar
            </button>
            <button
              className="inline-flex items-center gap-1.5 rounded-md bg-behind/15 px-2 py-1 text-[12px] font-medium text-behind hover:bg-behind/25"
              onClick={() =>
                run('remove', () => api.removeWorktree({ repoId: repo.id, path, force: true }), 'Worktree removido').then(
                  () => setConfirming(false),
                )
              }
            >
              {busy === 'remove' ? <Spinner /> : <Trash2 size={13} />} Remover
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <IconButton
            icon={Code2}
            label="Abrir no VS Code"
            loading={busy === 'editor'}
            onClick={() => run('editor', () => api.openEditor({ projectId: project.id, path }), 'Abrindo no VS Code…')}
          />
          <IconButton
            icon={SquareTerminal}
            label="Abrir terminal"
            loading={busy === 'terminal'}
            onClick={() => run('terminal', () => api.openTerminal(path))}
          />
          <span className="mx-1 h-5 w-px bg-border-soft" />
          <IconButton
            icon={ArrowUpFromLine}
            label="Push"
            loading={busy === 'push'}
            onClick={() => run('push', () => api.push(path), `Push enviado · ${branch}`)}
          />
          <IconButton
            icon={RefreshCw}
            label={`Atualizar com ${repo.defaultBase}`}
            loading={busy === 'sync'}
            onClick={() =>
              run(
                'sync',
                () => api.sync({ path, base: repo.defaultBase, strategy: 'merge' }),
                `Atualizado com ${repo.defaultBase}`,
              )
            }
          />
          {!isMain && (
            <>
              <span className="flex-1" />
              <IconButton icon={Trash2} label="Remover worktree" tone="danger" onClick={() => setConfirming(true)} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
