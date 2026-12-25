"use client";

import type { ButtonHTMLAttributes, KeyboardEvent, ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { LoaderCircle, RefreshCw, TriangleAlert, X } from "lucide-react";

import { buttonClass, type Variant } from "./button-class";

export { buttonClass };

export function Button({
  variant = "secondary",
  loading,
  icon,
  children,
  className = "",
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean; icon?: ReactNode }) {
  return (
    <button disabled={disabled || loading} aria-busy={loading || undefined} className={`${buttonClass(variant)} ${className}`} {...rest}>
      {loading ? <LoaderCircle aria-hidden className="size-5 animate-spin" strokeWidth={2} /> : icon}
      {children}
    </button>
  );
}

/** Interruptor de opciones: neutro a propósito, para no competir con el botón primario. */
export function Segmented<T extends string | number | boolean>({ label, value, options, onChange, className = "", describedBy }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; className?: string; describedBy?: string }) {
  return (
    <div role="radiogroup" aria-label={label} aria-describedby={describedBy} onKeyDown={arrowRadio} className={`inline-flex rounded-control bg-surface p-1 ${className}`}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={value === o.value}
          tabIndex={value === o.value ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={`min-h-11 min-w-11 grow cursor-pointer whitespace-nowrap rounded-[6px] px-3 text-[16px] transition-colors sm:px-4 ${value === o.value ? "bg-paper font-semibold text-ink shadow-[0_1px_2px_rgb(20_32_27/.16)]" : "font-medium text-ink-2 hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Interruptor de encendido y apagado, con el mismo peso visual que el de opciones. */
export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-control text-left font-medium text-ink">
      <span aria-hidden className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? "bg-brand" : "bg-line-strong"}`}>
        <span className={`absolute left-1 top-1 size-4 rounded-full bg-paper transition-transform ${checked ? "translate-x-4" : ""}`} />
      </span>
      {children}
    </button>
  );
}

type Tone = "ok" | "bad" | "warn" | "plain";
const TONE: Record<Tone, string> = { ok: "text-brand", bad: "text-bad", warn: "text-warn", plain: "text-ink-2" };

/** Estado: ícono y texto del mismo color, sin caja. */
/** Cifras de ancho fijo solo en los dígitos: en Schibsted Grotesk, tabular-nums también ensancha la coma, el punto y los dos puntos («$84 , 500», «11 : 50»). */
export function Digits({ children }: { children: string }) {
  return <>{children.split(/(\d+)/).map((part, i) => (i % 2 ? <span key={i} className="tabular-nums">{part}</span> : part))}</>;
}

export function Status({ tone, icon, children }: { tone: Tone; icon?: ReactNode; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold max-sm:text-[15px] sm:whitespace-nowrap ${TONE[tone]}`}>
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
      <span className="grid size-12 place-items-center rounded-full bg-surface">{icon}</span>
      <p className="h3">{title}</p>
      <p>{hint}</p>
    </div>
  );
}

type ErrorLabels = { title: string; causeLabel: string; fixLabel: string; retry: string };
const ERROR_ES: ErrorLabels = { title: "No se pudo cargar la corrida", causeLabel: "Causa:", fixLabel: "Qué hacer:", retry: "Reintentar" };

export function ErrorState({ cause, fix, onRetry, labels = ERROR_ES }: { cause: string; fix: string; onRetry: () => void; labels?: ErrorLabels }) {
  return (
    <div role="alert" className="wrap my-16 flex flex-col items-start gap-3">
      <span className="h3 flex items-center gap-2 text-bad">
        <TriangleAlert aria-hidden className="size-6" strokeWidth={2} /> {labels.title}
      </span>
      <p>
        <b>{labels.causeLabel}</b> {cause}
      </p>
      <p>
        <b>{labels.fixLabel}</b> {fix}
      </p>
      <Button variant="primary" icon={<RefreshCw aria-hidden className="size-5" strokeWidth={2} />} onClick={onRetry}>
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
          className="fixed inset-x-4 z-50 mx-auto flex max-w-md items-center gap-3 rounded-panel bg-ink p-4 pl-5 text-paper shadow-[0_12px_32px_rgb(20_32_27/.24)] sm:inset-x-auto sm:right-6"
          style={{ bottom: "calc(16px + env(safe-area-inset-bottom))" }}
        >
          <div className="flex-1">{children}</div>
          <button onClick={onClose} aria-label={closeLabel} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-control hover:bg-paper/15">
            <X aria-hidden className="size-5" strokeWidth={2} />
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
