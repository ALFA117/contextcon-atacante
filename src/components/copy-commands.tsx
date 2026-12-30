"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "./ui";

/* Los comandos para reproducir las cifras, con un botón que los copia todos juntos.
   Si el navegador no deja copiar, se seleccionan para copiarlos a mano y el botón lo dice. */
export function CopyCommands({ commands, copy, copied, failed }: { commands: string[]; copy: string; copied: string; failed: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const pre = useRef<HTMLPreElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (s: "done" | "failed") => {
    setState(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), s === "done" ? 2000 : 6000);
  };
  const fallback = () => {
    const sel = window.getSelection();
    if (pre.current && sel) sel.selectAllChildren(pre.current);
    show("failed");
  };
  const onCopy = () => {
    const text = commands.join("\n");
    if (!navigator.clipboard) return fallback();
    navigator.clipboard.writeText(text).then(() => show("done"), fallback);
  };
  return (
    <div className="mt-8 flex flex-col gap-4 rounded-[16px] bg-surface p-4 sm:p-6">
      <pre ref={pre} className="font-mono text-[14px] leading-7 whitespace-pre-wrap [overflow-wrap:anywhere]">
        <code>{commands.join("\n")}</code>
      </pre>
      <Button
        className="self-start max-sm:px-4"
        icon={state === "done" ? <Check className="size-5" strokeWidth={2} aria-hidden /> : <Copy className="size-5" strokeWidth={2} aria-hidden />}
        onClick={onCopy}
      >
        <span aria-live="polite">{state === "done" ? copied : state === "failed" ? failed : copy}</span>
      </Button>
    </div>
  );
}
