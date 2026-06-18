import { useEffect, useState } from 'react';
import { GitBranch, FolderPlus, Plus, Trash2, UserRound, Info } from 'lucide-react';
import { Modal, Field, Button, inputClass, useToast, Spinner } from '../ui.jsx';
import { api } from '../api.js';

/* --------------------------- New worktree --------------------------- */
export function NewWorktreeDialog({ open, onClose, project, onCreated }) {
  const toast = useToast();
  const repos = project?.repos || [];
  const [mode, setMode] = useState('new'); // 'new' | 'existing'
  const [branch, setBranch] = useState('');
  const [base, setBase] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [bases, setBases] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode('new');
    setBranch('');
    setSelected(new Set(repos.map((r) => r.id)));
    setBase(repos[0]?.defaultBase || '');
    Promise.all(repos.map((r) => api.branches(r.id).catch(() => [])))
      .then((lists) => setBases([...new Set(lists.flat())].sort()))
      .catch(() => setBases([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project?.id]);

  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  async function submit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { results } = await api.createWorktrees({
        projectId: project.id,
        repoIds: [...selected],
        mode,
        branch: branch.trim(),
        base: mode === 'new' ? base.trim() || undefined : undefined,
      });
      const ok = results.filter((r) => r.ok);
      const failed = results.filter((r) => !r.ok);
      const verb = mode === 'existing' ? 'aberto(s)' : 'criado(s)';
      if (ok.length) toast.success(`${ok.length} worktree(s) ${verb} · ${branch.trim()}`);
      failed.forEach((f) => toast.error(`${repos.find((r) => r.id === f.repoId)?.name || 'repo'}: ${f.error}`));
      onCreated();
      if (!failed.length) onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit = branch.trim() && selected.size > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo worktree"
      subtitle="Cria uma branch nova ou abre uma existente nos repositórios marcados"
      width="max-w-lg"
    >
      <form onSubmit={submit} className="space-y-4">
        {/* modo: nova branch x branch existente */}
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-bg p-1">
          {[
            { id: 'new', label: 'Nova branch' },
            { id: 'existing', label: 'Branch existente' },
          ].map((m) => (
            <button
              type="button"
              key={m.id}
              onClick={() => {
                setMode(m.id);
                setBranch('');
              }}
              className={`rounded-md py-1.5 text-[13px] font-medium transition-colors ${
                mode === m.id ? 'bg-surface-2 text-text' : 'text-muted hover:text-text'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode === 'new' ? (
          <>
            <Field label="Nome da nova branch" hint="ex.: feature/login">
              <input
                autoFocus
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="feature/minha-feature"
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Criar a partir de (base)" hint="branch existente">
              <input
                list="base-branches"
                value={base}
                onChange={(e) => setBase(e.target.value)}
                placeholder="main"
                className={`${inputClass} font-mono`}
              />
              <datalist id="base-branches">
                {bases.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </Field>
          </>
        ) : (
          <Field label="Branch existente" hint="local ou remota">
            <select
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className={`${inputClass} font-mono`}
            >
              <option value="" disabled>
                {bases.length ? 'selecione uma branch…' : 'nenhuma branch encontrada'}
              </option>
              {bases.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </Field>
        )}

        <div>
          <div className="mb-1.5 text-[12.5px] font-medium text-muted">Repositórios</div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {repos.map((r) => {
              const on = selected.has(r.id);
              return (
                <button
                  type="button"
                  key={r.id}
                  onClick={() => toggle(r.id)}
                  className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors ${
                    on ? 'border-brand/50 bg-brand-dim/40' : 'border-border bg-bg hover:bg-surface-2'
                  }`}
                >
                  <span
                    className={`grid h-4 w-4 place-items-center rounded border ${
                      on ? 'border-brand bg-brand text-[#06140f]' : 'border-border'
                    }`}
                  >
                    {on && <Plus size={11} className="rotate-45" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px]">{r.name}</span>
                    <span className="block truncate font-mono text-[10.5px] text-faint">base {r.defaultBase}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={submitting} disabled={!canSubmit}>
            <GitBranch size={15} /> Criar worktree
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* --------------------------- Add project ---------------------------- */
export function AddProjectDialog({ open, onClose, onCreated }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setName(''), [open]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const p = await api.addProject(name.trim());
      toast.success(`Projeto "${p.name}" criado`);
      onCreated(p);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Novo projeto" subtitle="Uma aba por empresa/produto">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nome do projeto" hint="como você chama esse conjunto de repos">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Meu projeto" className={inputClass} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={busy} disabled={!name.trim()}>
            Criar projeto
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ----------------------------- Add repo ----------------------------- */
export function AddRepoDialog({ open, onClose, project, onAdded }) {
  const toast = useToast();
  const [path, setPath] = useState('');
  const [defaultBase, setDefaultBase] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setPath('');
    setDefaultBase('');
  }, [open]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const repo = await api.addRepo(project.id, {
        path: path.trim(),
        defaultBase: defaultBase.trim() || undefined,
      });
      toast.success(`Repositório "${repo.name}" adicionado`);
      onAdded();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Adicionar repositório" subtitle={`para o projeto ${project?.name}`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Caminho da pasta do repositório git" hint="cole o caminho absoluto">
          <input
            autoFocus
            value={path}
            onChange={(e) => setPath(e.target.value)}
            placeholder="/Users/voce/meu-repositorio"
            className={`${inputClass} font-mono`}
          />
        </Field>
        <Field label="Branch base padrão" hint="default ao criar/atualizar worktrees">
          <input
            value={defaultBase}
            onChange={(e) => setDefaultBase(e.target.value)}
            placeholder="main"
            className={`${inputClass} font-mono`}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={busy} disabled={!path.trim()}>
            <FolderPlus size={15} /> Adicionar
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* -------------------------- Claude accounts ------------------------- */
export function AccountsDialog({ open, onClose, accounts, onChanged }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setName(''), [open]);

  async function add(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.addAccount(name.trim());
      toast.success(`Conta "${name.trim()}" criada`);
      setName('');
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    try {
      await api.removeAccount(id);
      onChanged();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Contas do Claude" subtitle="Uma conta isolada por projeto" width="max-w-lg">
      <div className="mb-4 flex gap-2.5 rounded-lg border border-border-soft bg-bg px-3 py-2.5 text-[12.5px] text-muted">
        <Info size={15} className="mt-0.5 shrink-0 text-ahead" />
        <p>
          Cada conta abre o VS Code numa instância própria (perfil isolado), reaproveitando suas extensões. Você faz{' '}
          <span className="text-text">login no Claude uma vez por conta</span> e ela fica salva. Depois, associe a conta a um projeto.
        </p>
      </div>

      <div className="space-y-1.5">
        {accounts.length === 0 && <p className="px-1 py-3 text-[13px] text-faint">Nenhuma conta ainda.</p>}
        {accounts.map((a) => (
          <div key={a.id} className="flex items-center gap-3 rounded-lg border border-border-soft bg-surface-2 px-3 py-2.5">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-dim text-brand">
              <UserRound size={15} />
            </span>
            <span className="flex-1 truncate text-[13.5px]">{a.name}</span>
            <button onClick={() => remove(a.id)} className="text-faint transition-colors hover:text-behind" title="Remover conta">
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={add} className="mt-4 flex gap-2 border-t border-border-soft pt-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome da conta (ex.: Empresa A)"
          className={inputClass}
        />
        <Button type="submit" variant="primary" loading={busy} disabled={!name.trim()}>
          {busy ? <Spinner /> : <Plus size={15} />} Criar
        </Button>
      </form>
    </Modal>
  );
}
