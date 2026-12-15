/** Lo que queda guardado en Meko de cada decisión, para poder abrirla y comprobarla. */
export interface TraceMeta {
  messageId: string;
  guide: string; // patrón de la guía que mejor coincidió
  inputTokens: number;
  outputTokens: number;
  reportHash: string | null;
}

/** Título de la primera sección de la guía que devolvió la búsqueda. */
export const guideTitle = (knowledge: string) => knowledge.match(/^Section: .*? > (.+)$/m)?.[1].trim() ?? "";
