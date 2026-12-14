// Sube knowledge/guia-fraude.md a la base de conocimiento del datapack y espera a que se indexe.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { Meko } from "../src/lib/meko";

const file = process.argv[2] ?? "knowledge/guia-fraude.md";
const bytes = readFileSync(file);
const filename = file.split("/").pop()!;
const meko = new Meko();
const conv = await meko.call<{ id: string }>("conversation_create", { agent_id: "contextcon:atacante", title: "Carga de conocimiento" });

const res = await meko.call<Record<string, unknown>>("knowledgebase_upload_document", {
  conversation_id: conv.id,
  agent_id: "contextcon:atacante",
  filename,
  size: bytes.length,
  content_hash: createHash("sha256").update(bytes).digest("hex"),
  content_head_base64: bytes.subarray(0, 4096).toString("base64"),
});
const url = String(res.url);
const fields = res.fields as Record<string, string>;
const key = String(res.key ?? fields.key);
const form = new FormData();
for (const [k, v] of Object.entries(fields)) form.append(k, v);
form.append("file", new Blob([bytes], { type: "text/markdown" }), filename);
const up = await fetch(url, { method: "POST", body: form });
console.log(`S3 → ${up.status}`);
if (!up.ok) throw new Error(await up.text());

for (let i = 0; i < 40; i++) {
  const st = await meko.call<Record<string, unknown>>("knowledgebase_document_status", { conversation_id: conv.id, document_key: key });
  const status = String(st.status ?? st.state ?? JSON.stringify(st));
  console.log(`estado: ${status}`);
  if (/index|ready|complete|done|success/i.test(status) && !/pending|processing|queued/i.test(status)) break;
  if (/fail|error/i.test(status)) throw new Error(JSON.stringify(st));
  await new Promise((r) => setTimeout(r, 5000));
}
await meko.close();
