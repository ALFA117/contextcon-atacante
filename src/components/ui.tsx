"use client";

import { forwardRef, type ReactNode } from "react";
import { AnimatePresence, motion, type HTMLMotionProps } from "motion/react";
import { LoaderCircle, RefreshCw, TriangleAlert, X } from "lucide-react";

/* Componentes base del sistema de diseño (design-system/mou-memory/MASTER.md). */

export const press = { type: "spring", stiffness: 420, damping: 24 } as const;

type Variant = "primary" | "outline" | "ghost";
const VARIANT: Record<Variant, string> = {
  primary: "bg-accent text-on-accent font-semibold shadow-[var(--shadow-glow)] hover:bg-accent-strong",
  outline: "border border-line-strong text-ink hover:border-accent hover:text-accent",
  ghost: "text-ink-2 hover:text-ink hover:bg-surface-2",
};

export const Button = forwardRef<
  HTMLButtonElement,
  HTMLMotionProps<"button"> & { variant?: Variant; loading?: boolean; icon?: ReactNode; children?: ReactNode }
>(function Button({ variant = "outline", loading, icon, children, className = "", disabled, ...rest }, ref) {
  return (
    <motion.button
      ref={ref}
      whileHover={disabled || loading ? undefined : { scale: 1.03 }}
      whileTap={disabled || loading ? undefined : { scale: 0.97 }}
      transition={press}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {loading ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : icon}
      {children}
    </motion.button>
  );
});

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`skeleton ${className}`} />;
}

export function EmptyState({ icon, title, hint }: { icon: ReactNode; title: string; hint: string }) {
  return (
    <div className="m-auto flex max-w-xs flex-col items-center gap-2 py-10 text-center">
      <span className="grid size-11 place-items-center rounded-full border border-line text-ink-3">{icon}</span>
      <p className="font-medium text-ink-2">{title}</p>
      <p className="text-sm text-ink-3">{hint}</p>
    </div>
  );
}

export function ErrorState({ cause, fix, onRetry }: { cause: string; fix: string; onRetry: () => void }) {
  return (
    <div role="alert" className="card mx-auto flex max-w-md flex-col items-start gap-3 p-6">
      <span className="flex items-center gap-2 font-semibold text-danger">
        <TriangleAlert aria-hidden className="size-5" /> No se pudo cargar la corrida
      </span>
      <p className="text-sm text-ink-2">
        <b className="text-ink">Causa:</b> {cause}
      </p>
      <p className="text-sm text-ink-2">
        <b className="text-ink">Qué hacer:</b> {fix}
      </p>
      <Button variant="primary" icon={<RefreshCw aria-hidden className="size-4" />} onClick={onRetry}>
        Reintentar
      </Button>
    </div>
  );
}

export function Toast({ show, children, onClose }: { show: boolean; children: ReactNode; onClose: () => void }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 320, damping: 26 }}
          className="card fixed inset-x-4 z-50 mx-auto flex max-w-md items-center gap-3 p-4 text-sm sm:inset-x-auto sm:right-6"
          style={{ bottom: "calc(16px + env(safe-area-inset-bottom))" }}
        >
          <div className="flex-1">{children}</div>
          <button onClick={onClose} aria-label="Cerrar aviso" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink-3 hover:text-ink">
            <X aria-hidden className="size-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
