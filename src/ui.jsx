import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { X, Check, AlertTriangle, Loader2 } from 'lucide-react';

/* ----------------------------- Spinner ----------------------------- */
export function Spinner({ className = '' }) {
  return <Loader2 className={`animate-[spin_0.7s_linear_infinite] ${className}`} size={15} />;
}

/* ----------------------------- Button ------------------------------ */
const VARIANTS = {
  primary:
    'bg-brand text-[#06140f] hover:bg-brand-strong font-medium shadow-[0_1px_0_rgba(255,255,255,0.15)_inset,0_8px_24px_-12px_rgba(52,211,153,0.6)]',
  ghost: 'bg-transparent text-text hover:bg-surface-2 border border-border',
  subtle: 'bg-surface-2 text-text hover:bg-elevated border border-border-soft',
  danger: 'bg-transparent text-behind hover:bg-[#2a1417] border border-[#3a2024]',
};

export function Button({ variant = 'subtle', size = 'md', loading, children, className = '', ...props }) {
  const pad = size === 'sm' ? 'h-7 px-2.5 text-[12.5px] gap-1.5' : 'h-9 px-3.5 text-sm gap-2';
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={`inline-flex items-center justify-center rounded-lg ${pad} ${VARIANTS[variant]} transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap ${className}`}
    >
      {loading ? <Spinner /> : children}
    </button>
  );
}

/* --------------------------- Icon button --------------------------- */
export function IconButton({ icon: Icon, label, tone = 'default', loading, ...props }) {
  const tones = {
    default: 'text-muted hover:text-text hover:bg-surface-2',
    danger: 'text-faint hover:text-behind hover:bg-[#241317]',
  };
  return (
    <button
      {...props}
      title={label}
      aria-label={label}
      disabled={props.disabled || loading}
      className={`grid h-8 w-8 place-items-center rounded-lg border border-transparent ${tones[tone]} transition-colors duration-150 disabled:opacity-40 disabled:pointer-events-none`}
    >
      {loading ? <Spinner /> : <Icon size={16} strokeWidth={2} />}
    </button>
  );
}

/* ------------------------------ Modal ------------------------------ */
export function Modal({ open, onClose, title, subtitle, children, width = 'max-w-md' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-start justify-center overflow-y-auto bg-black/55 backdrop-blur-sm animate-fade-in p-4 pt-[12vh]"
      onMouseDown={onClose}
    >
      <div
        className={`w-full ${width} rounded-2xl border border-border bg-surface shadow-2xl animate-scale-in`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border-soft px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold leading-tight">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
          </div>
          <IconButton icon={X} label="Fechar" onClick={onClose} />
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------ Field ------------------------------ */
export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-[12.5px] font-medium text-muted">{label}</span>
        {hint && <span className="text-[11px] text-faint">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-faint focus:border-brand/60 focus:ring-2 focus:ring-brand/15';

/* ------------------------------ Toast ------------------------------ */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

let nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const push = (toast) => {
    const id = nextId++;
    setToasts((t) => [...t, { id, ...toast }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), toast.duration || 4200);
  };

  const toast = {
    success: (msg) => push({ kind: 'success', msg }),
    error: (msg) => push({ kind: 'error', msg, duration: 6500 }),
  };

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[340px] flex-col gap-2.5">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-border bg-elevated/95 px-3.5 py-3 shadow-xl backdrop-blur animate-scale-in"
          >
            <span
              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                t.kind === 'success' ? 'bg-brand-dim text-brand' : 'bg-[#2a1417] text-behind'
              }`}
            >
              {t.kind === 'success' ? <Check size={13} /> : <AlertTriangle size={13} />}
            </span>
            <p className="text-[13px] leading-snug text-text">{t.msg}</p>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
