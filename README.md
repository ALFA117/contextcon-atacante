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

### En inglés
La demo también está en inglés en https://mou-memory.vercel.app/en (botón EN/ES arriba a la derecha), porque los jueces son internacionales. Los textos viven en `src/lib/i18n.ts`. Las explicaciones del Investigador se generaron en español; en `/en` se muestran traducidas, con un aviso en cada tarjeta.

### Links directos a un momento
`https://mou-memory.vercel.app/#evento-1653` abre la repetición en ese evento, con su decisión seleccionada y explicada. Al tocar un chip en «Decisiones» la dirección cambia sola, así que se puede copiar y mandar. Algunos útiles: `#evento-676` (granja), `#evento-1370` (phishing), `#evento-456` (campaña lenta), `#evento-1653` (el regreso por el proxy).

## Cómo funciona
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
`pnpm verify:meko` lee de Meko lo que publicamos y falla si algo no coincide. No escribe ni gasta búsquedas. Resultado del 14-dic-2026: 75 señales, 13 trazas con el mismo texto que la demo, 11 reportes (por huella SHA-256), 11,968 tokens, 3 patrones en memoria colectiva y 10 trazas de la semana 2. En la demo, cada decisión tiene **«Ver la traza guardada en Meko»** con sus identificadores.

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

En la corrida oficial: 13 decisiones explicadas con 11,968 tokens, 8 búsquedas en la base de conocimiento, 13 trazas y 11 reportes guardados en Meko.

## Ataques sembrados
| Ataque | Qué hace | Por qué cuesta detectarlo |
|---|---|---|
| Relleno de credenciales | 1 IP prueba 15 cuentas en 4 min y entra a una | Fácil si se cuenta por IP |
| Viaje imposible | México y Moscú en 5 minutos | Hay un viajero legítimo a Madrid como trampa |
| Granja de dispositivos | 1 aparato entra a 8 cuentas desde IPs distintas | Cada inicio de sesión se ve normal |
| Robo de cuenta (phishing) | Entra a la primera, cambia MFA, correo y contraseña, retira | Cada evento por separado es legítimo |
| Ataque lento | 1 intento cada ~2 h en 20 cuentas desde una subred extranjera; días después entra por un proxy mexicano con el aparato de la granja | Solo se conecta recordando señales de horas antes |

## DESIGN_NOTES (bento + brutalismo, 14-dic-2026)
La versión oscura con fondo 3D se veía genérica. Ahora es una sola página en retícula bento, con estilo brutalista (UI/UX Pro Max: `neubrutalism`).

**Paleta: cada color significa una sola cosa**
| Color | Hex | Significado |
|---|---|---|
| Crema | `#FFFDF5` | Fondo |
| Casi negro | `#111111` | Texto, bordes, sombras duras y el bloque del resultado |
| Amarillo | `#FFD23F` | Acción principal (Reproducir, aviso final) |
| Verde | `#06D6A0` | Memoria compartida y ataque frenado a tiempo (es el color de marca que se conservó) |
| Rosa | `#FF5DA2` | Atacante y dinero robado |
| Naranja | `#FF8A1F` | Alerta |
| Azul | `#3A86FF` | Información y navegación (enlace al código, etiquetas) |

Sobre cualquier acento el texto es negro: el contraste mínimo es 5.4:1 (azul) y el máximo 13:1 (amarillo), calculado con la fórmula WCAG. El gris secundario `#454545` solo va sobre crema y tonos suaves (≥ 7.3:1). Ningún estado depende solo del color: todos llevan ícono y texto, y el atacante se marca además con un rombo.

**Sistema:** bordes de 3 px, radio único de 6 px, sombras duras de 3, 5 y 8 px (sin desenfoque, más chicas en celular). Tipografías: Archivo 900 en mayúsculas para títulos, Inter para el cuerpo y JetBrains Mono para montos y eventos. Sin gradientes, sin fondo 3D y sin glassmorphism; el único patrón es el de puntos del bloque de la ilustración.

**Retícula bento (6 columnas en escritorio, 2 en tableta, 1 en celular)**
| Bloque | Tamaño | Qué cuenta |
|---|---|---|
| Título «Recuerda al atacante» | 4×1 | Qué es, en una frase |
| Resultado ($84,500 contra $0) | 2×1, negro | El dato más importante |
| Reproductor | 6×1 | La acción principal: Reproducir y Ver el final |
| Agentes solos / Memoria en Meko | 3×1 cada uno | Lo que pasa en cada lado |
| Ataque por ataque | 4×1 | Estado de los 5 ataques |
| Ilustración del ataque lento | 2×1 | Por qué cuesta detectarlo (SVG propio) |
| Decisiones | 3×1 | La explicación de cada bloqueo |
| Grafo de memoria | 3×1 | Qué conecta Meko |

**Recorrido para ver el resultado**
- Antes (6 pasos): leer el hero → clic en «Ver la repetición» → esperar unos 40 s → bajar a ataques → bajar a decisiones → clic en un chip.
- Ahora (1 paso): clic en **«Ver el final»**. El resultado ya se ve sin clics en el bloque negro de arriba, y la última decisión se abre sola. Reproducir sigue disponible para verlo en vivo.

## FIX_NOTES
- **Las trazas no se guardaban:** `conversation_add_message` iba sin `agent_id` y Meko la rechazaba dentro de una respuesta normal (`{ error }`), así que el contador decía 13 y había 0. Ahora el cliente lanza ante cualquier `{ error }`, y `pnpm run:explain` lee las trazas de vuelta y exige que coincidan con el panel.
- **La guía no llegaba al modelo:** la búsqueda devolvía el texto en `chunk_text` y se leía otro campo. Se corrigió y se volvieron a generar las 13 explicaciones; las decisiones y las cifras de dinero no cambian.
- **Se veía genérico:** se quitaron el fondo 3D, los gradientes y las sombras difusas; ahora la jerarquía la da el tamaño de cada bloque.
- **Flujo largo:** el botón «Ver el final» y la decisión seleccionada por defecto dejan ver todo en un clic.
- **Clases que pisaban colores:** los estilos propios (`.block`, `.brut`, `.press`) viven en `@layer components`, así que los fondos de Tailwind (`bg-ink`, `bg-ok-soft`) sí se aplican.
- **320 px:** el título bajó a 40 px en pantallas angostas, porque «ATACANTE.» se salía 2 px.
- **Celular:** los ataques son tarjetas con insignias de ícono y texto; el grafo se desliza dentro de su bloque; todo lo táctil mide 44 px o más y nada mide menos de 12 px.
- **Modo oscuro:** se quitó junto con el selector de tema; el estilo es claro por diseño.

### Prueba de 2 minutos en el celular
1. Abre https://mou-memory.vercel.app: arriba se lee «RECUERDA AL ATACANTE.» y debajo el bloque negro con $84,500 contra $0.
2. Toca **Ver el final**: «Robado» queda en $84,500 en «Agentes solos» y en $0 en «Memoria en Meko», y sale el aviso amarillo.
3. Toca **Reproducir**: el botón se hunde al presionarlo y la línea de tiempo avanza.
4. Arrastra el dedo sobre la línea de tiempo: el evento cambia.
5. Baja a «Ataque por ataque»: cada ataque dice con insignia rosa, verde o naranja qué pasó en cada lado.
6. En «Decisiones» toca otro chip: la explicación cambia.
7. Nada debe obligarte a deslizar la página a los lados (solo el grafo, dentro de su bloque).
