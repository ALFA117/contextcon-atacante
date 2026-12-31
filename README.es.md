<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/marca/orangutan-claro.svg"><img src="docs/marca/orangutan.svg" width="88" alt="Logo de Mou Memory: la cara de un mono que vigila"></picture></p>
<h1 align="center">Mou Memory</h1>

**Agentes antifraude que comparten una memoria en Meko, para que un atacante paciente no se esconda entre sus ventanas de contexto.**
ContextCon · Reto 3, *Remember the Attacker* · [Read this in English](README.md)

### ▶ [Demo en vivo](https://mou-memory.vercel.app): la repetición abre con el resultado final; abre cualquier decisión
### ▶ [Centro de control](https://mou-memory.vercel.app/centro): corre los cuatro agentes evento por evento y decide tú cada caso

[![Portada de Mou Memory: $84,500 MXN robados con agentes solos contra $0 con memoria compartida en Meko](docs/capturas/portada-es.jpg)](https://mou-memory.vercel.app)

| Corrida real en Meko, semilla 42 (1,998 eventos, 5 ataques ocultos) | Agentes solos | Compartiendo memoria en Meko |
|---|---|---|
| Ataques detectados (de 5) | 3 | **5** |
| Frenados antes del primer retiro | 2 | **5** |
| Dinero robado | $84,500 | **$0** |
| Alertas falsas | 0 | 1 |
| Clientes honestos congelados | 0 | 0 |

Mismos agentes, mismas reglas, misma ventana de 2 horas. Solo cambia la memoria. Los montos son sintéticos, en pesos mexicanos (MXN).

[![Centro de control de Mou Memory: los eventos de la corrida, las cuentas, aparatos y redes que une la memoria, y los casos que esperan la decisión del analista](docs/capturas/centro-es.jpg)](https://mou-memory.vercel.app/centro)

En el centro de control el analista eres tú: los mismos agentes y las mismas reglas corren en tu navegador con los mismos 1,998 eventos y una memoria local. No llama a Meko; las cifras de arriba son de la corrida grabada en Meko.

**Por qué importa:** en 2025, el IC3 del FBI recibió unas 4,700 denuncias por robo de cuentas, con US$359.7 millones en pérdidas reportadas ([FBI IC3, informe anual 2025, p. 12](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf)).

## Cómo funciona
En el sitio, con un caso de la corrida paso a paso: [mou-memory.vercel.app/como-funciona](https://mou-memory.vercel.app/como-funciona).

```mermaid
flowchart LR
  E[Eventos de acceso] --> L[Vigilante de inicios de sesión]
  E --> D[Vigilante de dispositivos]
  E --> B[Vigilante de comportamiento]
  L & D & B -- memory_add --> M[(Meko: datapack de señales)]
  M -- memory_search --> I[Investigador]
  I --> X{ALLOW · ALERT · BLOCK}
  X -- alertas y bloqueos --> XP[Explicador: gpt-oss-20b en Groq]
  K[(Meko: guía de fraude)] -- knowledgebase_search --> XP
  XP -- explicación, traza y reporte --> M
  X -- patrones confirmados por un bloqueo --> P[(Meko: datapack de patrones, memoria colectiva)]
  P -- context_search, la semana siguiente --> I
```

- La fuerza bruta (una IP que falla en 5 o más cuentas en 10 minutos) cuenta contra esa IP, no contra sus vecinos ni contra las cuentas que probó.
- Cada vigilante, por su cuenta, solo conecta lo que pasó en sus últimas **2 horas**, como un agente con contexto limitado. Los mismos vigilantes corren con y sin memoria compartida.
- Solo lo que parece riesgo se vuelve señal en Meko: 75 señales de 71 de los 1,998 eventos. Los eventos normales nunca se guardan, y al segundo datapack solo llegan los patrones confirmados por un bloqueo.
- Los vigilantes escriben y el Investigador lee por todos. Es una decisión de diseño: la memoria se junta en un solo lugar y la corrida completa cuesta 105 búsquedas.
- Cada señal tiene puntos y cuenta una vez por tipo. Con 3 puntos hay alerta y con 4, bloqueo.
- Dos patrones solo aparecen juntando horas de historia de muchas cuentas, más de lo que cabe en la ventana de 2 horas de un vigilante: la **campaña lenta** (una subred que falla en 5+ cuentas, durante al menos una hora) y la **granja** (un aparato nuevo en 3+ cuentas).
- El Investigador olvida a la víctima, no al atacante: una señal deja de contar a las 24 horas, salvo la evidencia del atacante, que no caduca.
- Un retiro hecho menos de una hora después de un cambio sensible suma puntos solo en ese retiro, no en los eventos siguientes de la cuenta.
- Un cliente congelado cuenta como honesto salvo que el atacante ya estuviera dentro de su cuenta.
- Los 4 agentes (3 vigilantes y el Investigador) deciden con reglas. Después, un paso explicador, un modelo de lenguaje (gpt-oss-20b en Groq), redacta el texto de cada alerta y bloqueo; nunca cambia una decisión.

Los detalles finos están en [Las reglas a detalle](#las-reglas-a-detalle) y lo que cambió cada arreglo, semilla por semilla, en [Lo que corregimos](#lo-que-corregimos). Cinco decisiones paso a paso (tres bloqueos, una alerta y un evento permitido), con su traza en Meko cuando la tienen, en inglés: [docs/decision-walkthroughs.md](docs/decision-walkthroughs.md).

## Quién lo usa
- **Analistas de fraude:** revisan la lista de decisiones. Cada alerta y cada bloqueo trae sus señales, sus puntos, el agente y el evento detrás de cada una, y una explicación en lenguaje claro, para que el analista confirme el caso o lo descarte y descongele al cliente. En el [centro de control](https://mou-memory.vercel.app/centro) esa decisión cuenta: confirmar un caso les enseña su patrón a los agentes, si deja uno; liberarlo quita el bloqueo, si ningún otro caso lo sostiene, y aparta sus señales. Una semana después la banda vuelve: si confirmaste el aparato de la granja, entra a 0 cuentas en vez de 2. Usa una memoria local en tu navegador; no llama a Meko ni guarda nada. En la portada, los mismos botones solo marcan el caso.
- **Reguladores y auditores:** pueden revisar cualquier bloqueo después: cada uno deja en Meko un reporte del incidente, identificado por su huella SHA-256, y una traza con la entrada, la explicación y los ids de Meko. En la demo, cada alerta y cada bloqueo de la semilla 42 abre su traza guardada.

## Flujo sintético
Semilla 42: 1,998 eventos de 50 clientes en 3 días, con 5 ataques sembrados. Tipos de evento: `login_ok` 1,697 · `payout` 156 · `login_fail` 121 · `password_change` 21 · `email_change` 2 · `mfa_change` 1.

| Ataque | Qué hace | Por qué cuesta detectarlo |
|---|---|---|
| Relleno de credenciales | 1 IP prueba 15 cuentas en 4 min y entra a una | Fácil si se cuenta por IP |
| Viaje imposible | México y Moscú en 5 minutos | Hay un viajero legítimo a Madrid como trampa |
| Granja de dispositivos | 1 aparato entra a 8 cuentas desde IPs distintas | Cada inicio de sesión se ve normal |
| Robo de cuenta (phishing) | Entra a la primera, cambia MFA, correo y contraseña, y retira | Cada evento por separado es legítimo |
| Campaña lenta | 1 intento cada ~2 h en 20 cuentas desde una subred extranjera; más de dos días después del primero, entra por un proxy mexicano con el aparato de la granja | Solo se conecta recordando señales de horas antes |

Cada evento trae una etiqueta oculta, `attackId` (a qué ataque pertenece, si a alguno), que solo sirve para medir, nunca para decidir: una prueba corre todo el flujo con todas las etiquetas en null y salen las mismas decisiones. Los 11 reportes de incidente guardados en Meko sí la traen: cada uno guarda el evento tal como se generó y una copia de la etiqueta que la decisión llevaba para medir. Ninguna regla la lee y el prompt del modelo nunca la tuvo; dejamos esos reportes como están para que sus huellas sigan coincidiendo.

## Resultados
### Las 3 corridas en Meko real
| Semilla | Detectados (silos → Meko) | Frenados a tiempo | Robado en silos | Robado con Meko | Falsos positivos con Meko |
|---|---|---|---|---|---|
| 42 | 3 → **5** | 2 → **5** | $84,500 | **$0** | 1 alerta, 0 bloqueos |
| 7 | 3 → **5** | 2 → **5** | $84,200 | **$0** | 0 alertas, 1 bloqueo falso: congeló la cuenta honesta u020 en un retiro (reglas anteriores) |
| 1337 | 3 → **5** | 2 → **4** | $82,300 | **$4,500** | 5 alertas, 0 bloqueos |
| **Total** | | | **$251,000** | **$4,500** (−98 %) | 1 cliente honesto congelado (u020, semilla 7, reglas anteriores) |

En la semilla 1337 la granja alcanza a sacar $4,500 (#720) justo después de su tercer acceso. Su primera cuenta (u012) seguía en su periodo de aprendizaje de 6 accesos, así que el aparato solo cuenta como nuevo en 3 cuentas en su cuarto acceso (#763), que es cuando la memoria ya la puede reconocer. Detalle de cada corrida en [`results/seed42-meko.md`](results/seed42-meko.md), [`seed7-meko.md`](results/seed7-meko.md) y [`seed1337-meko.md`](results/seed1337-meko.md); qué es cada archivo y cómo comprobarlo, en inglés, en [results/README.md](results/README.md).

La corrida 42 se grabó el 14-dic con las reglas que olvidan a la víctima y no al atacante (commit `7e4b87e`); con el arreglo posterior de la regla de una hora da las mismas 12 alertas y bloqueos. Las corridas 7 y 1337 se grabaron en Meko el día anterior, con las reglas de antes de ese commit (ver [Lo que corregimos](#lo-que-corregimos)); repetidas en local con las actuales frenan los mismos ataques y pierden el mismo dinero, con 1 y 3 alertas falsas y 0 bloqueos falsos. No se repitieron en Meko por el límite de búsquedas del plan gratis. El archivo de resultados de la semilla 7 en Meko se midió con la definición anterior de víctima: cuenta 0 clientes honestos congelados porque la campaña lenta probó una vez la contraseña de u020 (#54). Con la actual, u020 es un cliente honesto congelado, como dice la tabla de arriba.

En la demo en vivo puedes cambiar entre los escenarios 1, 2 y 3, que son las semillas 42, 7 y 1337. La 42 es la corrida real en Meko, con explicaciones y trazas; la 7 y la 1337 son repeticiones locales con las reglas actuales, y la página lo dice.

En [**Intenta robar**](https://mou-memory.vercel.app/#intenta) el ladrón eres tú: arma un ataque, elige cuánto esperar entre jugadas y mira qué hacen los agentes solos y los que comparten memoria, con las mismas reglas y una memoria local que corre en tu navegador (no se llama a Meko).

La demo también está en inglés en [mou-memory.vercel.app/en](https://mou-memory.vercel.app/en), porque los jueces son internacionales. Los textos viven en `src/lib/i18n.ts` y en `home-`, `how-`, `try-` y `centro-i18n.ts`, en la misma carpeta. Las explicaciones del modelo se generaron en español; en `/en` se muestran traducidas, con un aviso en cada tarjeta.

**Enlaces directos a un momento.** En la semilla 42, `https://mou-memory.vercel.app/#evento-1653` abre la repetición en ese evento, con su decisión seleccionada y explicada. Al tocar un chip en «Decisiones» la dirección cambia sola, así que se puede copiar y mandar. Algunos útiles: `#evento-676` (granja), `#evento-1370` (phishing), `#evento-456` (campaña lenta), `#evento-1653` (el regreso por el proxy).

### Qué tan antes se frenó cada ataque
Semilla 42, corrida en Meko. *Pasos del atacante* cuenta solo los eventos del propio atacante, desde el bloqueo (incluido) hasta el primer retiro; *eventos del flujo* cuenta los de todos los clientes en ese tramo.

| Ataque | Primer paso | Bloqueo | Primer retiro | Pasos del atacante | Eventos del flujo | Tiempo | Agentes solos |
|---|---|---|---|---|---|---|---|
| Relleno de credenciales | #308 | #313 | #343 | 12 | 30 | 19 min | El mismo bloqueo |
| Viaje imposible | #719 | #719 | #726 | 2 | 7 | 10 min | El mismo bloqueo |
| Granja de dispositivos | #659 | #676 | #679 | 1 | 3 | 7 min | No la vieron: robó $12,500 |
| Robo de cuenta (phishing) | #1368 | #1370 | #1372 | 2 | 2 | 6 min | Solo alerta: robó $45,000 |
| Campaña lenta | #47 | #456 y luego #1653 | #1657 | 1 (17 desde #456) | 4 (1,201 desde #456) | 10 min (45.6 h desde #456) | No la vieron: robó $27,000 |

La campaña lenta se identifica en #456, **1,201 eventos antes** de que intente retirar, y ahí se bloquea su subred. Casi dos días después vuelve desde una IP mexicana fuera de esa subred, pero con el aparato de la granja: es una sola red de fraude. Ese aparato es lo que la frena: la memoria de la granja bloquea el acceso en #1653, 1 paso del atacante y 4 eventos antes del retiro.

### Presupuesto de contexto
Cuánto tendría que leer un agente en la semilla 42, medido en local con `pnpm run:context` ([results/context-budget.json](results/context-budget.json)). Tokens ≈ caracteres ÷ 4, salvo la explicación, que usa los conteos de Groq.

| Qué | Tamaño | ≈ Tokens |
|---|---|---|
| Todo el flujo, 3 días (CSV, todos los campos menos la etiqueta) | 1,998 eventos | 47,925 (98,751 en JSON) |
| La ventana propia de un vigilante, 2 horas | hasta 136 eventos | 3,241 |
| Todas las señales que compartieron los agentes | 75 señales | 1,409 |
| Lo que recuerda el Investigador para una alerta o un bloqueo | 4.25 señales de promedio, 9 como máximo | 94 de promedio, 199 como máximo |
| La explicación de una alerta o un bloqueo (gpt-oss-20b) | 12 explicaciones | 911 de promedio, 10,930 en total |

El Investigador nunca lee eventos pasados: decide con las pocas señales que comparten la cuenta, la IP, la subred o el aparato del evento. La fila de lo recordado usa la memoria local exacta; para las mismas 12 alertas y bloqueos, Meko devolvió 4.17 señales de promedio y 8 como máximo. En el conjunto de las 105 búsquedas, el promedio es de 3.1 señales (≈ 54 tokens); la más grande, 20 señales (≈ 299 tokens), es la del viajero a Madrid en #1856, que sigue permitido.

Sin el índice de [Las reglas a detalle](#las-reglas-a-detalle), la semilla 42 hace 210 búsquedas en vez de 105: 84 de las búsquedas de más no encuentran nada y 21 solo traen el intento fallido desde el extranjero en esa cuenta, que nunca cuenta contra su dueño (ALLOW, 0 puntos). Repetidas en local, las semillas 7 y 1337 pasan de 112 a 211 búsquedas y de 103 a 238. En las tres no cambian las alertas, los bloqueos, los eventos impedidos ni el dinero.

### Meko contra una memoria local exacta
`pnpm run:compare 42` repite la semilla 42 sin llaves, con una memoria local que devuelve todas las señales guardadas. Da las mismas 12 alertas y bloqueos que la corrida en Meko, con el mismo evento, acción, puntos y pistas (una prueba lo comprueba), y sigue su mismo flujo: las mismas 75 señales, 11 bloqueos, 1 alerta falsa y 218 eventos impedidos ([de quién eran](#límites)).

`pnpm run:recall` mide cuánto recuperó Meko a partir de la corrida grabada, sin llaves ([results/recall-seed42.json](results/recall-seed42.json)):
- En 11 de las 12 alertas y bloqueos de la corrida en Meko, Meko devolvió tantas señales como la memoria exacta (50 contra 51). En #1653 faltó #347, un cambio de cuenta de u003 de 47.7 h antes que no sumaba puntos.
- Los dos lados hicieron 105 búsquedas, pero Meko tomó 103 decisiones contra 105: de las 34 búsquedas que dependían solo de la memoria, 2 volvieron sin una señal útil.
- Nuestra búsqueda pide hasta 40 memorias, y Meko descarta las coincidencias con similitud coseno cruda menor a 0.2. Cualquiera de los dos límites explica lo que faltó en Meko; con lo grabado no se puede saber cuál.

Las 200 semillas de abajo usan la memoria local exacta, así que suponen una recuperación perfecta.

### 200 semillas más, con un control
`pnpm run:robustness` repite el experimento en las semillas 301 a 500, que no se usaron para ajustar las reglas (el arreglo de la regla de una hora salió de leer el código, no de estos resultados, y también se comprobó en las semillas 101 a 300 y 501 a 700). Usa memoria compartida **local** con las mismas reglas, no Meko.

| Promedio por corrida | Solos, 2 h | Solos, los 3 días | Memoria compartida, 2 h |
|---|---|---|---|
| Ataques frenados a tiempo (de 5) | 2.0 | 4.0 | **4.9** |
| Dinero robado | $85,097 | $45,127 | **$470** |
| Alertas falsas | 0.1 | 0.1 | 1.4 |
| Bloqueos falsos | 0 | 0 | 0.085 (17 en 200 corridas) |
| Corridas que congelan a un cliente honesto | 0 | 0 | 12 de 200 |

La columna de en medio es el control: **recordar más no basta.** Aun con los 3 días, los agentes solos nunca frenan el phishing, porque cada uno tiene una pista distinta. Compartir cuesta más alertas que revisar. Un cliente congelado cuenta como honesto salvo que el atacante ya estuviera dentro de su cuenta; que un extraño falle su contraseña no lo vuelve víctima.

### Semana 2: la banda vuelve
La banda de la semana 1 vuelve contra otros clientes y con otro tráfico, pero con el mismo aparato y la misma subred. Corrida real en Meko, semilla 7:

| | Sin recordar la semana 1 | Recordándola |
|---|---|---|
| Cuentas a las que entró la granja | 2 | **0** |
| Contraseñas que probó la campaña lenta | 4 | **0** |
| Cuenta en la que se frena la granja | 3.ª | **1.ª** |
| Búsquedas de señales | 112 | 99 (+2 de patrones) |
| Bloqueos falsos | 1 | 1 |

- **Dos datapacks.** Las señales crudas viven en uno. En el otro solo entran patrones **confirmados**, es decir, los que terminaron en un bloqueo. Salen de las decisiones del Investigador, nunca de la respuesta correcta.
- **Memoria colectiva.** La evidencia de cada patrón se promueve con `memory_promote`.
- **Un patrón de la semana pasada nunca bloquea solo.** Suma 3 puntos y hace falta una señal de hoy para llegar a 4. Si la banda no vuelve, recordar no cambia ni una decisión (hay una prueba de eso).
- **Otras semillas, en local** (`pnpm run:week2 <semilla>`): en la [1337](results/week2-seed1337-local.json) la granja entra a 1 cuenta en vez de 3, porque su primera víctima seguía en su periodo de aprendizaje y no tenía señal propia: hubo alerta, no bloqueo. En la [2024](results/week2-seed2024-local.json) y la [99](results/week2-seed99-local.json), a 0 en vez de 2.
- **Límite.** Si la banda cambia de aparato y de subred, estos patrones no la reconocen: se detecta como en la semana 1.
- **Reglas.** La semilla 7 se grabó con las reglas anteriores; con las actuales, las decisiones que usaron un patrón recordado son idénticas.

### Ciclo de aprendizaje
La primera versión guardaba cada patrón como un párrafo largo y `context_search` no lo devolvía. La pestaña Self-learning de Meko lo diagnosticó: «coincidencias, pero todas por debajo del piso de calidad». Agregamos un hecho corto por patrón y `selflearning_verify` repitió las mismas búsquedas: pasaron de **low a high (0.86 y 0.94)**. Lo que devolvió Meko está en [results/meko-evidence-2026-12-29.json](results/meko-evidence-2026-12-29.json): las 5 búsquedas de antes del arreglo salen «low» y las 2 de después, «high».

**Cómo leer ese archivo.** Self-learning solo cuenta `context_search`. El datapack de señales se consulta con `memory_search`, así que ahí aparece con 0 búsquedas, aunque la corrida oficial hizo 105. El datapack de patrones marca 29 % porque 2 de sus 7 búsquedas en esa ventana de 30 días salen altas; las otras 5 son las de antes del arreglo.

## Las reglas a detalle
- **Fuerza bruta.** Un vecino de la misma /24 solo hereda la marca de fuerza bruta de una IP si entra con un aparato nuevo para la cuenta. Equivocarse de contraseña con el aparato y la red de siempre no cuenta.
- **Perfil de los vigilantes.** Los vigilantes de inicios de sesión y de aparatos también guardan un perfil pequeño por cuenta (último acceso; aparatos conocidos y conexión de casa).
- **Menos búsquedas.** Un índice dentro del proceso con las cuentas, IPs, subredes y aparatos que ya tienen señales (solo las llaves; las señales se leen de Meko) se salta las búsquedas que no pueden sumar ni un punto. Sin él, la misma corrida repetida en local hace 210, con las mismas alertas, bloqueos y dinero ([presupuesto de contexto](#presupuesto-de-contexto)).
- La **ALERT** es el nivel intermedio, donde iría una verificación adicional (*step-up*): hoy marca el evento para que lo revise un analista y lo deja pasar; todavía no le pide nada al usuario.
- **Qué caduca.** Una señal deja de contar a las 24 horas, salvo la evidencia del atacante, que no caduca: el intento fallido desde el extranjero (solo cuenta contra la IP y la subred de donde vino) y la historia que forma los patrones de campaña lenta y de granja. La señal de retiro poco después de un cambio solo cuenta en ese mismo retiro. Meko conserva todas las señales; la regla solo se aplica al puntuar.
- **Tableta familiar o granja.** Si el aparato de una posible granja siempre llega desde una misma IP que es la conexión de casa de cada cuenta, parece una tableta familiar: suma 2 puntos en vez de 3, igual que el aviso del vigilante de aparatos (un aparato en 3 cuentas en menos de 2 horas). Con el aparato nuevo da una alerta para un analista, no una cuenta congelada. Una IP cuenta como casa solo si la cuenta tiene más de 6 accesos y ya entró desde ahí en 3 o más días distintos (contados en UTC) con uno de sus aparatos habituales que no comparte con otras cuentas. Un aparato en más de 5 cuentas nunca es de una familia. Por eso una banda detrás de un solo proxy sigue sumando 3, aunque ya hubiera hecho una visita por ese proxy, y también la propia tableta si después aparece desde otra IP.

## Las partes de Meko que usamos
| Parte de Meko | Para qué |
|---|---|
| **Memoria** (`memory_add`, `memory_search`) | Las señales de los 3 vigilantes, compartidas entre agentes y a lo largo de la corrida |
| **Base de conocimiento** (`knowledgebase_upload_document`, `knowledgebase_search`) | La [guía de patrones de fraude](knowledge/guia-fraude.md), que cita cada explicación. La corrida oficial usó su [versión del 13 de diciembre](https://github.com/ALFA117/contextcon-atacante/blob/d0eba03/knowledge/guia-fraude.md); el caso de la tableta familiar se agregó después |
| **Recuperación híbrida** | `memory_search` combina vectores, palabras clave y un refuerzo por entidad: nuestra consulta nombra la cuenta, la IP, la subred y el aparato exactos, y solo conservamos los resultados que comparten alguno. `knowledgebase_search` también es híbrida: nuestra consulta junta los nombres de las señales, que en su mayoría aparecen tal cual en la guía (como `new_device`), con una frase en lenguaje natural |
| **Conversaciones** (`conversation_create`, `conversation_add_message`) | Una traza por cada alerta y cada bloqueo: entrada, explicación, razonamiento y plan |
| **Artefactos** (`artifact_put`) | Un reporte JSON por cada bloqueo |
| **Tokens** (`track_token_usage`) | El costo de cada explicación del modelo |
| **Segundo datapack y memoria colectiva** (`memory_promote`, `context_search`; los dos datapacks se crearon en la consola de Meko) | Los patrones confirmados que sobreviven de una semana a otra. Se reconocen por el mismo aparato, subred o IP, no por un comportamiento parecido |
| **Self-learning** (`selflearning_status`, `selflearning_verify`) | Encontró dos búsquedas débiles; después de agregar un hecho corto por patrón pasaron de low a high (0.86 y 0.94) |

En la corrida oficial: 12 decisiones explicadas con 10,930 tokens, 7 búsquedas en la base de conocimiento, 12 trazas y 11 reportes guardados en Meko.

**Comprobar las cifras.** Sin llaves, `pnpm test` reconstruye los 11 reportes de incidente a partir de lo publicado y comprueba que dan la misma huella SHA-256 que Meko devolvió al guardarlos. Con llaves, `pnpm verify:meko` lee de Meko la corrida grabada, sin escribir ni gastar búsquedas, y falla si algo no coincide: 75 señales, 12 trazas con el mismo texto que la demo, 11 reportes descargados por su huella, 3 patrones en memoria colectiva y 10 trazas de la semana 2 (guardadas después de esa corrida, a partir de sus decisiones registradas, con `pnpm run:week2:traces`). Los 10,930 tokens solo se suman contra nuestro registro, porque Meko registra el uso de tokens pero no tiene herramienta para leerlo de vuelta. La corrida vive en los datapacks del dueño, así que `verify:meko` necesita su llave (última vez, el 14-dic-2026: todo coincidió); con tu propia llave funciona después de [el procedimiento completo](#en-tu-propia-cuenta-de-meko).

### Dónde vive cada cosa en Meko
Según las descripciones de las herramientas de Meko ([docs/meko-tools.json](docs/meko-tools.json)):
- **Señales:** memorias de mem0 en una colección pgvector, enlazadas a las entidades que nombran. `memory_search` descarta los resultados con similitud coseno cruda menor a 0.2 ([lo que eso nos costó](#meko-contra-una-memoria-local-exacta)).
- **Guía de fraude:** trozos en la tabla `datapacks.knowledge_bases`, con búsqueda vectorial y de texto completo.
- **Patrones:** promovidos de mem0 a la base de conocimiento del datapack de patrones, la memoria colectiva.
- **Reportes:** guardados en la base de datos (los archivos de menos de 1 MB van dentro de ella) y recuperados por su huella SHA-256.
- **Trazas:** cada explicación es un *span* dentro de la traza de su conversación. Tal como se grabó, el span se llama `investigador.explicar` y los mensajes llevan `agent_id: contextcon:atacante` (el agente que creó la conversación) y los reportes, `contextcon:investigador`, pero el texto lo redacta el paso explicador después de que deciden las reglas del Investigador.
- **Uso de tokens:** una fila de generación por explicación bajo la misma traza (Langfuse); ninguna herramienta del MCP lo devuelve.
- **Dos datapacks:** uno para las señales crudas y otro para los patrones confirmados, aislados de forma lógica entre sí.

En Meko Cloud, los datapacks viven en un universo compartido de YugabyteDB (una base de datos distribuida compatible con Postgres), aislados de forma lógica entre sí. Meko también ofrece AMP, una base Postgres dentro de un datapack para las aplicaciones que necesitan conectarse con SQL; según su documentación, las memorias, los archivos y el conocimiento se quedan en las herramientas del datapack, no en AMP. Esta corrida no usa AMP: las reglas solo necesitan la búsqueda en la memoria (y en la semana 2, `context_search` para los patrones confirmados) y el paso explicador solo necesita la guía, así que todo pasa por las herramientas MCP del datapack.

## Correrlo
Necesitas Node 22.13 o más nuevo en una línea LTS (22, 24 o 26; la CI usa 24, ver `.nvmrc`) y pnpm 10 o más nuevo: el repo fija pnpm 12.23.0 en `packageManager` y pnpm cambia solo a esa versión. ¿No tienes pnpm? Corre `corepack enable` (Node 22 o 24) o `npm i -g pnpm`. **No hacen falta llaves** para la demo, las pruebas ni los experimentos locales:
```bash
git clone https://github.com/ALFA117/contextcon-atacante && cd contextcon-atacante
pnpm install
pnpm dev                    # la demo en http://localhost:3000
pnpm test                   # reglas, agentes, las 11 huellas de los reportes y un Meko simulado
pnpm exec playwright install chromium   # una sola vez: el navegador de las pruebas e2e (en Linux: pnpm exec playwright install --with-deps chromium)
pnpm build && pnpm test:e2e   # la demo de punta a punta: escritorio y celular, los dos idiomas, modo claro y oscuro, y revisión de accesibilidad (axe)
pnpm run:compare 42 --es    # silos contra memoria compartida, en local
pnpm run:recall --es        # cuánto recuperó la búsqueda de Meko en la corrida oficial
pnpm run:context --es       # cuánto contexto lee cada agente, en tokens
pnpm run:robustness --es    # 200 semillas (301 a 500); «pnpm run:robustness 101 300 --es» para las semillas 101 a 300
pnpm run:week2 7 --es       # la banda vuelve, en local
pnpm data:gen --es          # opcional, para mirar los eventos: escribe data/events-seed{42,7,1337}.json, el formato de --events
```
Los comandos `run:` y `data:gen` de arriba imprimen en inglés; con `--es`, en español. Lo que los `run:` escriben en `results/` va siempre en español. Lo que imprime `pnpm run:compare 42 --es`: frenados a tiempo 2 → 5, robado $84,500 → $0, alertas falsas 0 → 1, igual que la corrida en Meko ([detalle](#meko-contra-una-memoria-local-exacta)).

**Lighthouse 12** (sitio en vivo el 29 de diciembre de 2026, antes del centro de control; 3 corridas de `/` y 3 de `/en`): 100 en accesibilidad, buenas prácticas y SEO en todas las corridas; rendimiento de 96 a 100 en celular (4G lenta simulada) y de 100 en escritorio.

### Con tus propios eventos
En el navegador: abre la pestaña Archivo del [centro de control](https://mou-memory.vercel.app/centro) y suelta ahí tu archivo (hasta 8 MB y 20,000 eventos). Se lee en tu navegador y nunca se sube.

En la terminal: `pnpm run:compare --events archivo.json --es` corre las mismas reglas con tus propios eventos de acceso, en local y sin llaves: una vez con los agentes solos y otra con memoria compartida local. Pruébalo con [examples/eventos-ejemplo.json](examples/eventos-ejemplo.json), 20 eventos sin etiquetas con una campaña lenta, un robo de cuenta y un viaje imposible. Con memoria compartida bloquea la campaña (#10), el retiro de $45,000 (#15) y el viaje (#17); con los agentes solos solo bloquea el viaje y los $45,000 salen. [examples/familia-tableta.json](examples/familia-tableta.json) es el caso contrario: dos familias que comparten una tableta en casa (una en menos de 2 horas y otra entre la tarde y la noche), y ninguna queda congelada: con memoria compartida el tercer acceso de cada una y su retiro reciben una alerta; con los agentes solos, solo el tercer acceso de la primera.

El archivo es un arreglo JSON de eventos, o el objeto `{ "events": [...] }` que escribe `pnpm data:gen`. Cada evento lleva:
- `ts`: fecha ISO 8601 con zona horaria, como `2027-01-11T08:02:00-06:00`. Los eventos se ordenan por hora y se numeran desde #0.
- `userId`, `ip`, `city` y `deviceId`: texto. La regla de subred agrupa las IPv4 por /24; con otras direcciones sale un aviso, y una IPv4 mal escrita es un error.
- `type`: `login_ok`, `login_fail`, `password_change`, `email_change`, `mfa_change` o `payout`, que además lleva `amount`.
- `country`: un código como `MX`. Lo que no sea del país de casa cuenta como extranjero; el país de casa es `MX` y se cambia con `--home ES`.
- `lat` y `lon`: números, para el viaje imposible.
- Opcionales: `id` (una repetición exacta con el mismo id cuenta una vez) y `attackId`, la respuesta correcta (texto o null). Los agentes nunca la leen. Con etiquetas sale la tabla por ataque, como con una semilla; sin ellas, una tabla resumen y los bloqueos y las alertas de cada modo.

Si el archivo tiene errores, el comando lista hasta 10 por evento y campo, dice cuántos más hay y no corre nada. `--limit N` lee solo los primeros N eventos y solo mide esos. Los resultados van a `results/events-<nombre>-local.md` y `.json`, que git ignora; nunca se escribe en `public/`.

### En tu propia cuenta de Meko
Crea dos datapacks en la consola de Meko (señales y patrones) y luego:
```bash
cp .env.example .env.local     # llave de Meko, los ids de los dos datapacks y una llave de Groq
pnpm meko:smoke                # prueba la conexión (1 búsqueda)
pnpm kb:upload                 # sube la guía de fraude
pnpm run:compare 42 --meko --panel   # unas 105 búsquedas; escribe public/panel-data.json
pnpm run:explain               # explicaciones, trazas y reportes
pnpm run:week2 7 --meko        # unas 210 búsquedas
pnpm run:week2:traces 7        # una traza por cada decisión de la semana 2 que usó un patrón recordado; verify:meko las necesita
pnpm verify:meko               # lo lee todo de vuelta desde Meko
```
`--panel` exige `--out <archivo>`, salvo en `42 --meko`. Por ejemplo, `pnpm run:compare 7 --panel --out public/runs/seed-7.json` rehace una de las repeticiones locales de la demo, sin llaves.

## El código
| Ruta | Qué tiene |
|---|---|
| `src/lib/agents/` | Vigilantes, Investigador, memorias, playbook (semana 2) y métricas |
| `src/lib/data/` | Eventos sintéticos con 5 ataques sembrados; los agentes nunca ven las etiquetas |
| `src/lib/live/` | El motor del centro de control: los mismos agentes, evento por evento, con las decisiones del analista, los ataques del visitante y la búsqueda en la memoria |
| `src/components/centro/` | La pantalla del centro de control |
| `src/lib/meko.ts` | Cliente MCP tipado: reintenta y falla ante los errores que Meko devuelve dentro de una respuesta normal |
| `scripts/` | Cada experimento y el verificador |
| `results/` | Las corridas grabadas |

## Límites
- Todos los eventos son sintéticos. No lo hemos probado con accesos reales; un equipo antifraude puede correr las mismas reglas con los suyos usando [`--events`](#con-tus-propios-eventos).
- El flujo todavía no trae solicitudes de restablecimiento de contraseña ni transacciones de prueba pequeñas; `password_change` es un cambio hecho con la sesión iniciada, no un restablecimiento.
- Los patrones de las reglas corresponden a los tipos de ataque que sembramos; otro tipo de ataque puede pasar inadvertido.
- La campaña lenta solo cuenta intentos fallidos desde fuera del país de casa; una campaña con proxies nacionales necesitaría otra señal, y también una de menos de una hora repartida entre muchas IP. Tampoco se compara el aparato de esos intentos fallidos: el vigilante de dispositivos solo mira los accesos que sí entran, así que un mismo teléfono que falla en varias cuentas desde dentro del país, con pausas, no deja ninguna señal.
- El aparato, el país y el viaje solo se revisan al iniciar sesión: un retiro con una sesión robada, sin acceso nuevo, no genera señal propia (salvo que su IP ya estuviera marcada). Ninguna regla mira el monto, y muchos intentos contra una sola cuenta no cuentan como fuerza bruta (suponemos que el inicio de sesión ya los limita).
- Los umbrales son fijos y públicos; quien los conoce puede quedarse justo debajo. En [Intenta robar](https://mou-memory.vercel.app/#intenta), un phisher que ya tiene la contraseña y espera 3 horas o más entre pasos se lleva el dinero también con memoria compartida. Una vez confirmado el aparato de una granja, su historia sola da alerta, no bloqueo, a un retiro hecho más de 24 horas después de las señales propias de la cuenta.
- Algunos clientes honestos se parecen a un atacante: teléfono nuevo, cambio de contraseña y retiro en la misma hora, una VPN con salida en otro país, o una computadora pública por la que pasan 3 o más cuentas. Una IP o subred bloqueada no caduca y deja fuera a todos los que la comparten; hoy solo una persona puede liberarla.
- Cuando se congela una cuenta, su dueño también se queda fuera hasta que una persona la libere. En la semilla 42, de los 218 eventos impedidos, 45 eran del atacante y 173 de los dueños de las 9 cuentas congeladas, a las que el atacante entró con la contraseña correcta. Esos 173 incluyen 10 retiros por $31,600. En el centro de control, lo que intentó hacer una cuenta congelada se ve como «En pausa».
- Las reglas confían en el `deviceId` que reciben: en producción debe venir de una huella o llave firmada por el servidor, no de un texto que manda el cliente.
- La campaña lenta siempre vuelve con el aparato de la granja, y ese vínculo es lo que frena su retiro; el bloqueo de la subred no cubre la IP mexicana desde la que vuelve.
- La excepción de la tableta familiar solo aplica si cada quien tiene además su propio aparato y toda la familia entra desde la misma IP de casa: con datos móviles, con una IP dinámica que cambió entre días o con un cambio sensible el mismo día, la cuenta se sigue congelando. Al revés, hasta 5 cuentas que de verdad comparten una conexión de casa se ven igual si son una familia o una banda pequeña, y también un atacante que está dentro de la cuenta desde sus primeros accesos: esos casos dan alerta, no bloqueo.
- Las explicaciones del modelo se publican sin editar y a veces se equivocan, por eso cada tarjeta también muestra las señales y los puntos.

## Qué sigue
- Escribir en Meko la decisión del analista. En el centro de control una persona ya confirma o libera cada caso, y solo los confirmados se recuerdan la semana siguiente, con una memoria local. En las corridas grabadas en Meko, un patrón del segundo datapack queda confirmado con el propio bloqueo del Investigador.
- Convertir la ALERT en una verificación adicional de verdad, como un reto de MFA, en lugar de solo marcar el evento.
- Accesos reales en lugar de eventos sintéticos.

## Lo que corregimos
- **Las reglas culpaban a la víctima:** si un extraño fallaba la contraseña de una cuenta, el dueño quedaba como sospechoso. Ahora ese intento solo cuenta contra su origen, y las demás señales dejan de pesar a las 24 h; la historia que forma los patrones de campaña lenta y de granja no caduca. En las semillas 101 a 300, las alertas falsas bajaron de 5.2 a 2.6 por corrida y las corridas que congelan a un cliente honesto, de 66 a 23; los ataques frenados y el dinero robado no cambiaron. El «antes» (5.2 y 66) se reproduce con el `investigator.ts` del commit `7e4b87e~1` y el «después» (2.6 y 23), con el de justo antes del arreglo de la regla de una hora; [`results/robustness-101-300.json`](results/robustness-101-300.json) (`pnpm run:robustness 101 300`) ya trae los dos arreglos (1.8 y 12). Todas las cifras de congelados usan la definición de cliente honesto de «La medición escondía…», abajo.
- **La regla de una hora duraba un día:** el vigilante de comportamiento marca un retiro hecho menos de una hora después de un cambio sensible, pero el Investigador volvía a sumar esa señal durante 24 h en los eventos siguientes de la misma cuenta, como otros retiros. Ahora solo cuenta en su propio retiro; un retiro posterior dentro de esa hora recibe su propia señal. No es un ajuste de umbrales: es lo que la regla ya decía, y salió de leer el código. La corrida oficial 42 se grabó antes de este arreglo y no cambia, porque ninguna de sus decisiones usaba la señal de otro retiro: ahora `pnpm run:compare 42` da sus mismas 12 alertas y bloqueos (antes daba una alerta falsa de más, la #1771). En las semillas 301 a 500 las alertas falsas bajan de 2.2 a 1.4 por corrida, los bloqueos falsos de 0.13 a 0.085 y las corridas que congelan a un cliente honesto, de 21 a 12, con el mismo dinero robado ($470) y un phishing más frenado a tiempo (4.92 → 4.925): en la semilla 429 ya no se congela por error a su víctima antes de que llegue el atacante. En semillas que nunca se usaron (501 a 700, `pnpm run:robustness 501 700`), las alertas falsas bajan de 3.09 a 1.99, los bloqueos falsos de 0.15 a 0.09 y las corridas que congelan a un cliente honesto, de 24 a 13; los ataques frenados a tiempo (4.915) y el dinero robado ($548) no cambian. Las corridas 7 y 1337 en Meko se grabaron antes de este arreglo.
- **La medición escondía a los clientes que más protegemos:** contaba como víctima a toda cuenta que el atacante tocó alguna vez, aunque solo hubiera fallado su contraseña. Así, congelar al dueño de esa cuenta no contaba como congelar a un cliente honesto, justo el caso que corrige el primer arreglo. Ahora una cuenta es víctima desde el primer momento en que el atacante hace algo más que fallar su contraseña (entra, cambia datos o retira); congelarla antes, o congelar a alguien a quien un extraño solo le falló la contraseña, cuenta como congelar a un cliente honesto. Todas las cifras de congelados de arriba usan la definición nueva; con la anterior, las semillas 101 a 300 daban 11 → 4 → 3, las 301 a 500, 6 → 4, y las 501 a 700, 7 → 5. Las demás métricas (ataques frenados, dinero robado, alertas y bloqueos falsos) son iguales con las dos.
- **Un corte de red tiraba la corrida:** el cliente de Meko ahora se reconecta y reintenta hasta 3 veces, con límite de 30 s.
- **Sin pruebas de la parte de Meko:** hay un Meko simulado con las mismas formas de respuesta que el real, y pruebas de memoria, datapack de patrones y errores.
- **Las trazas no se guardaban:** `conversation_add_message` iba sin `agent_id` y Meko la rechazaba dentro de una respuesta normal (`{ error }`), así que el contador decía 13 y había 0. Ahora el cliente lanza ante cualquier `{ error }`, y `pnpm run:explain` lee las trazas de vuelta y exige que coincidan con el panel.
- **La guía no llegaba al modelo:** la búsqueda devolvía el texto en `chunk_text` y se leía otro campo. Se corrigió y se volvieron a generar las 13 explicaciones de esa corrida; las decisiones y las cifras de dinero no cambiaron. Después, con las reglas nuevas, la corrida oficial se repitió en Meko y tiene 12 decisiones explicadas.
- **Costaba leerlo:** se quitaron bordes gruesos, colores de fondo y negritas en todo; ahora hay un logo, una sola familia de letra con tamaños claros y tres niveles de botón.
- **Flujo largo:** la repetición abre ya en su final y con una decisión seleccionada, así que todo se ve sin pulsar nada; «Reproducir desde el inicio» la cuenta paso a paso.
- **Celular:** el grafo se muestra como lista porque el dibujo no cabía legible; todo lo táctil mide 44 px o más y nada mide menos de 12 px.
- **Modo oscuro:** sigue la preferencia del sistema (lima sobre negro), con pruebas de contraste en CI.

Diseño, paleta y prueba en el celular: [docs/notas-de-diseno.md](docs/notas-de-diseno.md). Hecho por ALFA, Mongli DAO ([ALFA117](https://github.com/ALFA117)).
