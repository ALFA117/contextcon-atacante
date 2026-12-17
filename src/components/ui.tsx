"use client";

import type { ButtonHTMLAttributes, KeyboardEvent, ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { LoaderCircle, RefreshCw, TriangleAlert, X } from "lucide-react";

/* Componentes base del sistema bento + brutalista (tokens en globals.css). */

type Variant = "action" | "outline" | "danger";
const VARIANT: Record<Variant, string> = {
  action: "bg-action",
  outline: "bg-paper",
  danger: "bg-bad",
};

export function Button({
  variant = "outline",
  loading,
  icon,
  children,
  className = "",
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean; icon?: ReactNode }) {
  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`brut-sm press inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap px-5 font-bold text-ink ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {loading ? <LoaderCircle aria-hidden className="size-5 animate-spin" strokeWidth={2.5} /> : icon}
      {children}
    </button>
  );
}

type Tone = "ok" | "bad" | "warn" | "info" | "plain";
const TONE: Record<Tone, string> = {
  ok: "bg-ok",
  bad: "bg-bad",
  warn: "bg-warn",
  info: "bg-info",
  plain: "bg-paper",
};

export function Badge({ tone, icon, children }: { tone: Tone; icon?: ReactNode; children: ReactNode }) {
  return (
    <span className={`t-num inline-flex items-center gap-1.5 rounded-[4px] border-2 border-ink px-2 py-0.5 text-[13px] font-bold text-ink ${TONE[tone]}`}>
      {icon}
      {children}
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton ${className}`} />;
}

export function EmptyState({ icon, title, hint }: { icon: ReactNode; title: string; hint: string }) {
  return (
    <div className="m-auto flex max-w-xs flex-col items-center gap-2 py-8 text-center">
      <span className="brut-sm grid size-12 place-items-center bg-paper-2">{icon}</span>
      <p className="font-bold">{title}</p>
      <p>{hint}</p>
    </div>
  );
}

type ErrorLabels = { title: string; causeLabel: string; fixLabel: string; retry: string };
const ERROR_ES: ErrorLabels = { title: "No se pudo cargar la corrida", causeLabel: "Causa:", fixLabel: "Qué hacer:", retry: "Reintentar" };

export function ErrorState({ cause, fix, onRetry, labels = ERROR_ES }: { cause: string; fix: string; onRetry: () => void; labels?: ErrorLabels }) {
  return (
    <div role="alert" className="wrap my-12 flex flex-col items-start gap-3 border-y-[3px] border-ink bg-bad-soft py-8">
      <span className="t-title flex items-center gap-2 text-2xl">
        <TriangleAlert aria-hidden className="size-6" strokeWidth={2.5} /> {labels.title}
      </span>
      <p>
        <b>{labels.causeLabel}</b> {cause}
      </p>
      <p>
        <b>{labels.fixLabel}</b> {fix}
      </p>
      <Button variant="action" icon={<RefreshCw aria-hidden className="size-5" strokeWidth={2.5} />} onClick={onRetry}>
        {labels.retry}
      </Button>
    </div>
  );
}

export function Toast({ show, children, onClose, closeLabel = "Cerrar aviso" }: { show: boolean; children: ReactNode; onClose: () => void; closeLabel?: string }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="brut fixed inset-x-4 z-50 mx-auto flex max-w-md items-center gap-3 bg-action p-4 sm:inset-x-auto sm:right-6"
          style={{ bottom: "calc(16px + env(safe-area-inset-bottom))" }}
        >
          <div className="flex-1">{children}</div>
          <button onClick={onClose} aria-label={closeLabel} className="brut-sm press grid size-11 shrink-0 place-items-center bg-paper">
            <X aria-hidden className="size-5" strokeWidth={2.5} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Flechas en un grupo de opciones: pasan a la opción vecina y la activan, como un grupo de radio nativo. */
export function arrowRadio(e: KeyboardEvent<HTMLElement>) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")];
  const next = items[(items.indexOf(document.activeElement as HTMLElement) + step + items.length) % items.length];
  next.focus();
  next.click();
}
