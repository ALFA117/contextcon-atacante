<p align="center"><img src="docs/marca/elefante.svg" width="88" alt="Logo de Mou Memory: un elefante, porque nunca olvida"></p>
<h1 align="center">Mou Memory</h1>

**Agentes antifraude que comparten una memoria en Meko, para que un atacante paciente no se esconda entre sus ventanas de contexto.**
ContextCon · Reto 3, *Remember the Attacker* · [Read this in English](README.md)

### ▶ [Demo en vivo](https://mou-memory.vercel.app): pulsa «Ver el final» y abre cualquier decisión

[![Portada de Mou Memory: $84,500 robados con agentes solos contra $0 con memoria compartida en Meko](docs/capturas/portada-es.png)](https://mou-memory.vercel.app)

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
pnpm build && pnpm test:e2e  # la demo de punta a punta: escritorio y celular, los dos idiomas y revisión de accesibilidad (axe)
pnpm data:gen                # genera data/events-seed{42,7,1337}.json
pnpm meko:smoke              # prueba la conexión con Meko (gasta 1 memory search)
pnpm run:compare 42          # compara sin memoria vs. memoria compartida local (desarrollo)
pnpm run:compare 42 --meko   # lo mismo con Meko real (~105 memory searches)
pnpm run:compare 42 --meko --explain  # además explica cada decisión y guarda trazas en Meko
pnpm kb:upload               # sube knowledge/guia-fraude.md a la base de conocimiento
pnpm run:compare 42 --meko --explain --panel  # regenera public/panel-data.json para el panel
pnpm dev                     # abre el panel
```

**Lighthouse 12** (18 de diciembre de 2026, sitio en vivo): 100 en rendimiento, accesibilidad, buenas prácticas y SEO, en `/` y `/en`, en celular (4G lenta simulada) y en escritorio. Pintado principal de 1.4 a 1.6 s en celular y de 0.4 a 0.5 s en escritorio; sin saltos de diseño.

## Resultado con Meko real (semilla 42, 1,998 eventos)
| Métrica | Sin memoria compartida | Memoria compartida (Meko) |
|---|---|---|
| Ataques detectados (de 5) | 3 | **5** |
| Frenados antes del primer retiro | 2 | **5** |
| Dinero robado | $84,500 | **$0** |
| Alertas falsas | 0 | 1 |
| Usuarios legítimos congelados | 0 | 0 |

### Las 3 corridas en Meko real
| Semilla | Detectados (silos → Meko) | Frenados a tiempo | Robado en silos | Robado con Meko | Falsos positivos con Meko |
|---|---|---|---|---|---|
| 42 | 3 → **5** | 2 → **5** | $84,500 | **$0** | 1 alerta, 0 bloqueos |
| 7 | 3 → **5** | 2 → **5** | $84,200 | **$0** | 0 alertas, 1 bloqueo de IP |
| 1337 | 3 → **5** | 2 → **4** | $82,300 | **$4,500** | 5 alertas, 0 bloqueos |
| **Total** | | | **$251,000** | **$4,500** (−98 %) | 0 usuarios legítimos congelados |

En la semilla 1337 la granja alcanza a sacar $4,500 antes de su tercer acceso, que es cuando la memoria ya la puede reconocer. Detalle en `results/seed{42,7,1337}-meko.md`.

La corrida 42 usa las reglas actuales. Las corridas 7 y 1337 en Meko se grabaron con las reglas anteriores (ver FIX_NOTES); repetidas en local con las actuales dan los mismos ataques frenados y el mismo dinero, con 1 y 8 alertas falsas y 0 bloqueos falsos. No se repitieron en Meko por el límite de búsquedas del plan gratis.

En la demo en vivo puedes cambiar entre las semillas 42, 7 y 1337. La 42 es la corrida real en Meko, con explicaciones y trazas; la 7 y la 1337 son repeticiones locales con las reglas actuales, y la página lo dice.

### 200 semillas más
`pnpm run:robustness` repite el experimento en las semillas 301 a 500, que no se usaron para ajustar las reglas. Usa memoria compartida **local**, no Meko.

| Promedio por corrida | Solos, 2 h | Solos, los 3 días | Memoria compartida, 2 h |
|---|---|---|---|
| Ataques frenados a tiempo (de 5) | 2.0 | 4.0 | **4.9** |
| Dinero robado | $85,097 | $45,127 | **$470** |
| Alertas falsas | 0.1 | 0.1 | 2.2 |
| Corridas que congelan a un cliente honesto | 0 | 0 | 6 de 200 |

La columna de en medio es el control: recordar más no basta. Aun con los 3 días, los agentes solos nunca frenan el phishing, porque cada uno tiene una pista distinta.

El ataque lento se identifica **1,201 eventos antes** de que intente retirar. Detalle completo en [`results/seed42-meko.md`](results/seed42-meko.md).

### En inglés
La demo también está en inglés en https://mou-memory.vercel.app/en (botón EN/ES arriba a la derecha), porque los jueces son internacionales. Los textos viven en `src/lib/i18n.ts`. Las explicaciones del Investigador se generaron en español; en `/en` se muestran traducidas, con un aviso en cada tarjeta.

### Links directos a un momento
`https://mou-memory.vercel.app/#evento-1653` abre la repetición en ese evento, con su decisión seleccionada y explicada. Al tocar un chip en «Decisiones» la dirección cambia sola, así que se puede copiar y mandar. Algunos útiles: `#evento-676` (granja), `#evento-1370` (phishing), `#evento-456` (campaña lenta), `#evento-1653` (el regreso por el proxy).

## Cómo funciona
En el sitio, con un caso real de la corrida paso a paso: [mou-memory.vercel.app/como-funciona](https://mou-memory.vercel.app/como-funciona).

- Cada vigilante solo recuerda por su cuenta **2 horas**, como un agente con contexto limitado.
- Cada señal se guarda en Meko (`memory_add`, mismo `run_id` por corrida) y el Investigador la recupera con `memory_search` cuando un evento la necesita.
- Dos patrones solo existen juntando horas de historia de varios agentes: la **campaña lenta** (una subred que falla en 5+ cuentas) y la **granja** (un aparato nuevo en 3+ cuentas).
- Sin memoria compartida, el Investigador solo ve las señales del evento actual.

## Semana 2: recordar al atacante
La banda de la semana 1 vuelve contra otros clientes, con el mismo aparato y la misma subred. ¿Cuánto avanza?

| Corrida real en Meko (semilla 7) | Sin recordar la semana 1 | Recordándola |
|---|---|---|
| Cuentas a las que entró la granja | 2 | **0** |
| Contraseñas que probó la campaña lenta | 4 | **0** |
| Primera cuenta donde se frena la granja | 3.ª | **1.ª** |
| Búsquedas de señales | 112 | 99 (+2 de patrones) |
| Bloqueos falsos | 1 | 1 |

- **Dos datapacks.** Las señales crudas viven en uno. En el otro solo entran patrones **confirmados**, es decir, los que terminaron en un bloqueo. Salen de las decisiones del Investigador, nunca de la respuesta correcta.
- **Memoria colectiva.** La evidencia de cada patrón se promueve con `memory_promote`.
- **Un recuerdo solo no bloquea.** Suma 3 puntos y hace falta una señal de hoy para llegar a 4. En la semilla 1337 la primera víctima era una cuenta casi nueva sin señal propia: hubo alerta, no bloqueo, y la granja entró a 1 cuenta (contra 3 sin recordar).
- **Control.** Si la banda no vuelve, recordar no cambia ni una decisión (hay una prueba de eso). Con otras 3 semillas, en local: 1337, 2024 y 99 (`results/week2-*-local.json`).
- **Límite.** Si la banda cambia de aparato y de subred, estos patrones no la reconocen: se detecta como en la semana 1.

### Ciclo de aprendizaje
La primera versión guardaba cada patrón como un párrafo largo y `context_search` no lo devolvía. La pestaña Self-learning de Meko lo diagnosticó: «coincidencias, pero todas por debajo del piso de calidad». Agregamos un hecho corto por patrón y `selflearning_verify` repitió las mismas búsquedas: pasaron de **low a high (0.86 y 0.94)**.

```bash
pnpm run:week2 7          # local
pnpm run:week2 7 --meko   # real (≈210 búsquedas); necesita MEKO_PATTERNS_DATAPACK_ID
```

### Comprobar las cifras
`pnpm verify:meko` lee de Meko lo que publicamos y falla si algo no coincide. No escribe ni gasta búsquedas. Resultado del 14-dic-2026: 75 señales, 12 trazas con el mismo texto que la demo, 11 reportes (por huella SHA-256), 10,930 tokens, 3 patrones en memoria colectiva y 10 trazas de la semana 2. En la demo, cada decisión tiene **«Ver la traza guardada en Meko»** con sus identificadores.

Las trazas de la semana 2 se guardaron después de la corrida, a partir de sus decisiones registradas (`pnpm run:week2:traces`).

Tres decisiones explicadas paso a paso, con su traza en Meko: [docs/decision-walkthroughs.md](docs/decision-walkthroughs.md).

## Las partes de Meko que usamos
| Parte de Meko | Para qué |
|---|---|
| **Memoria** (`memory_add`, `memory_search`) | Las señales de los 3 vigilantes, compartidas entre agentes y a lo largo de la corrida |
| **Base de conocimiento** (`knowledgebase_upload_document`, `knowledgebase_search`) | La [guía de patrones de fraude](knowledge/guia-fraude.md), que el Investigador cita al explicar |
| **Conversaciones** (`conversation_create`, `conversation_add_message`) | Una traza por decisión: entrada, explicación, razonamiento y plan |
| **Artefactos** (`artifact_put`) | Un reporte JSON por cada bloqueo |
| **Tokens** (`track_token_usage`) | El costo de cada explicación del modelo |
| **Segundo datapack y memoria colectiva** (`datapack_create`, `memory_promote`, `context_search`) | Los patrones confirmados que sobreviven de una semana a otra |
| **Self-learning** (`selflearning_status`, `selflearning_verify`) | Encontrar las búsquedas débiles y comprobar que el arreglo sirvió |

En la corrida oficial: 12 decisiones explicadas con 10,930 tokens, 7 búsquedas en la base de conocimiento, 12 trazas y 11 reportes guardados en Meko.

## Ataques sembrados
| Ataque | Qué hace | Por qué cuesta detectarlo |
|---|---|---|
| Relleno de credenciales | 1 IP prueba 15 cuentas en 4 min y entra a una | Fácil si se cuenta por IP |
| Viaje imposible | México y Moscú en 5 minutos | Hay un viajero legítimo a Madrid como trampa |
| Granja de dispositivos | 1 aparato entra a 8 cuentas desde IPs distintas | Cada inicio de sesión se ve normal |
| Robo de cuenta (phishing) | Entra a la primera, cambia MFA, correo y contraseña, retira | Cada evento por separado es legítimo |
| Ataque lento | 1 intento cada ~2 h en 20 cuentas desde una subred extranjera; días después entra por un proxy mexicano con el aparato de la granja | Solo se conecta recordando señales de horas antes |

## FIX_NOTES
- **Las reglas culpaban a la víctima:** si un extraño fallaba la contraseña de una cuenta, el dueño quedaba como sospechoso. Ahora ese intento solo cuenta contra su origen, y lo que hizo una cuenta deja de pesar a las 24 h (la infraestructura del atacante no caduca). En las semillas 101 a 300, las alertas falsas bajaron de 5.2 a 2.6 por corrida y las corridas que congelan a un cliente honesto de 11 a 4; los ataques frenados y el dinero robado no cambiaron.
- **Un corte de red tiraba la corrida:** el cliente de Meko ahora se reconecta y reintenta hasta 3 veces, con límite de 30 s.
- **Sin pruebas de la parte de Meko:** hay un Meko simulado con las mismas formas de respuesta que el real, y pruebas de memoria, datapack de patrones y errores.
- **Las trazas no se guardaban:** `conversation_add_message` iba sin `agent_id` y Meko la rechazaba dentro de una respuesta normal (`{ error }`), así que el contador decía 13 y había 0. Ahora el cliente lanza ante cualquier `{ error }`, y `pnpm run:explain` lee las trazas de vuelta y exige que coincidan con el panel.
- **La guía no llegaba al modelo:** la búsqueda devolvía el texto en `chunk_text` y se leía otro campo. Se corrigió y se volvieron a generar las 13 explicaciones; las decisiones y las cifras de dinero no cambian.
- **Costaba leerlo:** se quitaron bordes gruesos, colores de fondo y negritas en todo; ahora hay un logo, una sola familia de letra con tamaños claros y tres niveles de botón.
- **Flujo largo:** el botón «Ver el final» y la decisión seleccionada por defecto dejan ver todo en un clic.
- **Celular:** el grafo se muestra como lista porque el dibujo no cabía legible; todo lo táctil mide 44 px o más y nada mide menos de 12 px.
- **Modo oscuro:** se quitó junto con el selector de tema; el estilo es claro por diseño.

Diseño, paleta y prueba en el celular: [docs/notas-de-diseno.md](docs/notas-de-diseno.md).
