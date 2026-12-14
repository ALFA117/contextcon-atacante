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

## FIX_NOTES (rediseño del panel, 13-dic-2026)
- **Tabla de ataques en celular:** a 380 px se cortaba la columna «Con Meko» y había que deslizar a los lados. Ahora en celular son tarjetas apiladas y la tabla queda para pantallas medianas en adelante.
- **Desborde a 320 px:** el grafo de señales tiene un ancho mínimo y estiraba toda la columna. Las tarjetas de la cuadrícula llevan `min-w-0` y el grafo se desliza dentro de su tarjeta.
- **Texto menor a 12 px:** etiquetas de 10 y 11 px (estadísticas, leyenda, eventos y grafo) subieron a 12 px o más. El texto de la ilustración del hero crece en pantallas angostas.
- **Áreas táctiles:** velocidades, chips de decisión, botones y enlaces miden 44 px o casi (las velocidades, 40 px de alto y 44 de ancho, dentro de su grupo).
- **Emojis como íconos:** ⛔ y ⚠️ cambiaron por íconos Lucide con texto. Ningún estado depende solo del color: también cambia la forma (rombo = atacante) y el texto.
- **Contraste:** el gris de los textos secundarios (zinc-600) no llegaba a 4.5:1. Los tokens nuevos sí, en oscuro y en claro.
- **Estados:** la carga ahora es un esqueleto con la forma real del panel, el error dice causa y solución y tiene botón de reintentar, y al terminar la repetición sale un aviso con el resultado.
- **Línea de tiempo accesible:** es un `slider` con teclado (flechas, Shift para saltos grandes) y se puede arrastrar con el dedo.

## DESIGN_NOTES
- **Sistema de diseño:** `design-system/mou-memory/MASTER.md`, generado con UI/UX Pro Max (`fraud detection security dashboard dark technical`). De ahí salieron el patrón «Trust & Authority», el estilo suizo minimalista y la idea de bóveda azul con verde seguro. Lo adapté así: se mantuvo el verde esmeralda y el rosa de la marca (los mismos de la presentación), el azul bóveda quedó como luz de fondo y se evitaron los indicadores que solo usan color.
- **Tokens:** `src/app/globals.css` define fondo, superficies, líneas, tres niveles de texto, acento, peligro, alerta e info para oscuro y claro, más radios, sombras y utilidades de texto (`t-display`, `t-title`, `t-eyebrow`, `t-label`, `t-num`). Componentes base en `src/components/ui.tsx`: botón con variantes y carga, esqueleto, estado vacío, estado de error con reintentar y aviso.
- **Tipografía:** Space Grotesk para títulos, Inter para el cuerpo y JetBrains Mono para montos, eventos e IDs (las mismas de la presentación).
- **Fondo 3D:** el dado dio la **receta 5, objetos del tema flotando**. La adapté a fraude con objetos en CSS 3D real: escudos (la memoria que protege), candados (cuentas bloqueadas a tiempo) y monedas con canto (el dinero que busca el atacante). Hay dos capas con parallax distinto: la aurora (scroll) y los objetos (puntero y scroll según su profundidad). Al bajar al panel la escena se atenúa sola. En celular se queda la mitad de los objetos; con `prefers-reduced-motion` todo queda quieto.
- **Hero:** el título es la frase del pitch, y el elemento propio es una ilustración del ataque lento: 20 intentos en 72 h, tres ventanas de 2 h de los vigilantes que solo ven un punto cada una, y la línea de memoria que los une hasta el bloqueo. Un pulso la recorre como único movimiento continuo. Las cifras del hero se leen al compilar del mismo `panel-data.json` que reproduce el panel.
- **Motion (v15):** entrada escalonada del hero tras hidratar (el HTML del servidor siempre es visible), botones con spring al pasar y al presionar, píldoras con `layoutId` en la navegación, las velocidades y las decisiones, `AnimatePresence` al cambiar de decisión, de estado del botón y de tema, y destello rojo cuando se roba dinero. Todo envuelto en `MotionConfig reducedMotion="user"`.
- **SEO:** metadatos con canonical, Open Graph y X, imagen OG generada, `robots.txt`, `sitemap.xml`, manifest, ícono SVG, apple-icon y página 404 con `noindex`.

### Prueba de 2 minutos en el celular
1. Abre https://mou-memory.vercel.app y revisa que el título y las cifras se lean sin hacer zoom.
2. Toca «Ver la repetición»: debe bajar al panel y empezar sola.
3. Arrastra el dedo sobre la línea de tiempo hasta el final: «Robado» en silo sube a $84,500 y en Meko se queda en $0, y aparece el aviso.
4. Baja a «Ataque por ataque»: son tarjetas, sin deslizar a los lados.
5. En «Alertas y bloqueos» toca un chip (#1653): la explicación cambia con una transición.
6. Toca el botón de sol/luna: todo pasa a modo claro y se sigue leyendo.
7. Gira el teléfono: nada se debe salir de la pantalla.
