"use client";

import { useCentro } from "./context";
import { plain } from "./format";

/** Una cuenta, un aparato o una red. Al tocarlo se marca en toda la consola y se abre lo que la memoria sabe de él. */
export function Entity({ id, known }: { id: string; known?: boolean }) {
  const { pick, look } = useCentro();
  return (
    <button type="button" className="cc-id" data-on={pick === id || undefined} data-known={known || undefined} onClick={() => look(id)} title={plain(id)}>
      {plain(id)}
    </button>
  );
}
