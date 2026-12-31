"use client";

import { useEffect, useState, type ComponentType } from "react";
import type { Lang } from "@/lib/i18n";
import { CENTRO } from "@/lib/centro-i18n";

/** La consola solo existe en el navegador: genera la semana y corre a los agentes ahí mismo. */
export function ConsoleLoader({ lang }: { lang: Lang }) {
  const t = CENTRO[lang];
  const [Console, setConsole] = useState<ComponentType<{ lang: Lang }> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    import("./console").then(
      (m) => alive && setConsole(() => m.default),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, []);
  if (Console) return <Console lang={lang} />;
  if (failed)
    return (
      <div role="alert" className="p-4">
        <p className="max-w-[60ch]">{t.failed}</p>
        <button type="button" className="cc-btn mt-3" data-main onClick={() => location.reload()}>{t.retry}</button>
      </div>
    );
  return (
    <>
      <div className="flex h-[61px] items-center border-b border-line-strong px-4">
        <span role="status" className="dim">{t.loading}</span>
      </div>
      <div className="cc-body" aria-hidden>
        <div className="cc-zone" />
        <div className="cc-zone max-xl:hidden"><div className="cc-loom h-full" /></div>
        <div className="cc-zone max-xl:hidden" />
      </div>
      <div />
    </>
  );
}
