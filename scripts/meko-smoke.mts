// Prueba rápida: abre una conversación, guarda una memoria, la busca y registra tokens.
// Gasta 1 memory search del plan gratis.
import { Meko } from "../src/lib/meko";

const meko = new Meko();
const agent_id = "contextcon:smoke";

const conv = await meko.call<Record<string, unknown>>("conversation_create", {
  agent_id,
  title: "Prueba de conexión",
});
console.log("conversation_create →", conv);
const conversation_id = String(conv.conversation_id ?? conv.id ?? "");

const added = await meko.call("memory_add", {
  conversation_id,
  agent_id,
  text: "La IP 45.83.12.7 hizo 15 intentos fallidos de inicio de sesión en cuentas distintas en 4 minutos (relleno de credenciales).",
  metadata: JSON.stringify({ tipo: "senal", agente: "vigilante-login", ip: "45.83.12.7" }),
});
console.log("memory_add →", added);

const found = await meko.call("memory_search", {
  conversation_id,
  agent_id,
  query: "¿Qué sabemos de la IP 45.83.12.7?",
  limit: 3,
});
console.log("memory_search →", JSON.stringify(found, null, 2));

const tokens = await meko.call("track_token_usage", {
  conversation_id,
  name: "smoke-test",
  input_tokens: 10,
  output_tokens: 5,
  total_tokens: 15,
  model: "test",
});
console.log("track_token_usage →", tokens);

await meko.close();
