# Mou Memory · ContextCon

**🔴 Demo en vivo: https://mou-memory.vercel.app**

**Mou Memory** es un sistema multiagente que detecta robos de cuenta compartiendo señales en **Meko** (reto *Remember the Attacker* de ContextCon).

## Estado
- [x] Cliente de Meko por MCP (`src/lib/meko.ts`)
- [x] Generador de ~2,000 eventos sintéticos con 5 ataques sembrados y respuestas correctas (`src/lib/data/`)
- [x] 3 vigilantes (inicios de sesión, dispositivos, comportamiento) e Investigador (`src/lib/agents/`)
- [x] Comparación con Meko vs. sin memoria compartida (`pnpm run:compare 42 --meko`)
- [x] Explicación de cada alerta y bloqueo con `gpt-oss-20b` (Groq), apoyada en la guía de la base de conocimiento, con trazas en Meko
- [x] Panel en vivo: repetición lado a lado, ataques, grafo de señales y explicaciones (`pnpm dev` → http://localhost:3000)

## Correrlo
```bash
pnpm install
cp .env.example .env.local   # y pon tus llaves
pnpm test                    # pruebas
pnpm data:gen                # genera data/events-seed{42,7,1337}.json
pnpm meko:smoke              # prueba la conexión con Meko (gasta 1 memory search)
pnpm run:compare 42          # compara sin memoria vs. memoria compartida local (desarrollo)
pnpm run:compare 42 --meko   # lo mismo con Meko real (~105 memory searches)
pnpm run:compare 42 --meko --explain  # además explica cada decisión y guarda trazas en Meko
pnpm kb:upload               # sube knowledge/guia-fraude.md a la base de conocimiento
pnpm run:compare 42 --meko --explain --panel  # regenera public/panel-data.json para el panel
pnpm dev                     # abre el panel
```

## Resultado con Meko real (semilla 42, 1,998 eventos)
| Métrica | Sin memoria compartida | Memoria compartida (Meko) |
|---|---|---|
| Ataques detectados (de 5) | 3 | **5** |
| Frenados antes del primer retiro | 2 | **5** |
| Dinero robado | $84,500 | **$0** |
| Alertas falsas | 0 | 2 |
| Usuarios legítimos congelados | 0 | 0 |

### Las 3 corridas en Meko real
| Semilla | Detectados (silos → Meko) | Frenados a tiempo | Robado en silos | Robado con Meko | Falsos positivos con Meko |
|---|---|---|---|---|---|
| 42 | 3 → **5** | 2 → **5** | $84,500 | **$0** | 2 alertas, 0 bloqueos |
| 7 | 3 → **5** | 2 → **5** | $84,200 | **$0** | 0 alertas, 1 bloqueo de IP |
| 1337 | 3 → **5** | 2 → **4** | $82,300 | **$4,500** | 5 alertas, 0 bloqueos |
| **Total** | | | **$251,000** | **$4,500** (−98 %) | 0 usuarios legítimos congelados |

En la semilla 1337 la granja alcanza a sacar $4,500 antes de su tercer acceso, que es cuando la memoria ya la puede reconocer. Detalle en `results/seed{42,7,1337}-meko.md`.

El ataque lento se identifica **1,201 eventos antes** de que intente retirar. Detalle completo en [`results/seed42-meko.md`](results/seed42-meko.md).

## Cómo funciona
- Cada vigilante solo recuerda por su cuenta **2 horas**, como un agente con contexto limitado.
- Cada señal se guarda en Meko (`memory_add`, mismo `run_id` por corrida) y el Investigador la recupera con `memory_search` cuando un evento la necesita.
- Dos patrones solo existen juntando horas de historia de varios agentes: la **campaña lenta** (una subred que falla en 5+ cuentas) y la **granja** (un aparato nuevo en 3+ cuentas).
- Sin memoria compartida, el Investigador solo ve las señales del evento actual.

## Las cinco partes de Meko que usamos
| Parte de Meko | Para qué |
|---|---|
| **Memoria** (`memory_add`, `memory_search`) | Las señales de los 3 vigilantes, compartidas entre agentes y a lo largo de la corrida |
| **Base de conocimiento** (`knowledgebase_upload_document`, `knowledgebase_search`) | La [guía de patrones de fraude](knowledge/guia-fraude.md), que el Investigador cita al explicar |
| **Conversaciones** (`conversation_create`, `conversation_add_message`) | Una traza por decisión: entrada, explicación, razonamiento y plan |
| **Artefactos** (`artifact_put`) | Un reporte JSON por cada bloqueo |
| **Tokens** (`track_token_usage`) | El costo de cada explicación del modelo |

En la corrida oficial: 13 decisiones explicadas con 6,429 tokens, 8 búsquedas en la base de conocimiento, 13 trazas y 11 reportes guardados en Meko.

## Ataques sembrados
| Ataque | Qué hace | Por qué cuesta detectarlo |
|---|---|---|
| Relleno de credenciales | 1 IP prueba 15 cuentas en 4 min y entra a una | Fácil si se cuenta por IP |
| Viaje imposible | México y Moscú en 5 minutos | Hay un viajero legítimo a Madrid como trampa |
| Granja de dispositivos | 1 aparato entra a 8 cuentas desde IPs distintas | Cada inicio de sesión se ve normal |
| Robo de cuenta (phishing) | Entra a la primera, cambia MFA, correo y contraseña, retira | Cada evento por separado es legítimo |
| Ataque lento | 1 intento cada ~2 h en 20 cuentas desde una subred extranjera; días después entra por un proxy mexicano con el aparato de la granja | Solo se conecta recordando señales de horas antes |
