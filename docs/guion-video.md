# Guion del video · Mou Memory (ContextCon)

> Actualizado al diseño bento (14-dic-2026): los nombres de botones y bloques coinciden con https://mou-memory.vercel.app y con la presentación nueva.

- **Duración meta:** 4:55 (con la voz neuronal queda en 4:10). El máximo es 5:00.
- **Idioma:** la narración va en **inglés** porque los jueces son internacionales, con **subtítulos en español**. Debajo de cada línea en inglés va la traducción para que sepas qué estás diciendo.
- **Qué se graba:** la pantalla con el panel (https://mou-memory.vercel.app), un poco del código y del datapack en Meko, y tu voz. Tu cara en una esquina es opcional, pero ayuda en el voto del público.

---

## 1. Gancho · 0:00 – 0:20

**En pantalla:** la portada a oscuras: la franja de 2 horas recorre los eventos y la cifra dice **$84,500** en rosa. Al decir «sharing one memory», clic en **«Memory in Meko»**: se prende la luz, aparecen los hilos y la cifra cambia a **$0**.

> **EN:** Same four AI agents. Same two thousand login events. Five hidden attacks. Working alone, they let the attackers walk away with eighty-four thousand pesos. Sharing one memory, they lose nothing. The only difference is memory.
>
> *ES: Los mismos cuatro agentes de IA. Los mismos dos mil eventos. Cinco ataques escondidos. Trabajando solos, dejan que los atacantes se lleven 84 mil pesos. Compartiendo una memoria, no pierden nada. La única diferencia es la memoria.*

**Texto en pantalla:** `$84,500 → $0`

---

## 2. El problema · 0:20 – 0:50

**En pantalla:** la diapositiva 2 de la presentación («Every detection agent lives in its own silo»), luego la 3 («They go slow on purpose») y, al final, la portada a oscuras con la luz de 2 horas pasando sobre los ataques.

> **EN:** Fraud teams already use several detection agents: one watches logins, one watches devices, one watches account behavior. But each agent lives in its own silo, with a short context window. A smart attacker knows this. They go slow. One failed attempt every two hours, from rotating IPs, across twenty accounts. No single agent ever sees enough to raise an alarm.
>
> *ES: Los equipos antifraude ya usan varios agentes: uno vigila inicios de sesión, otro dispositivos, otro el comportamiento de la cuenta. Pero cada agente vive en su silo, con una ventana de contexto corta. Un atacante listo lo sabe y va lento: un intento cada dos horas, con IPs que rotan, en veinte cuentas. Ningún agente ve lo suficiente para dar la alarma.*

---

## 3. Qué es Mou Memory · 0:50 – 1:25

**En pantalla:** la diapositiva 4 («Mou Memory: four agents, one memory»): 3 vigilantes → Meko → Investigador → BLOCK / ALERT / ALLOW.

> **EN:** Mou Memory gives those agents one shared memory, built on Meko. Three watchers write every suspicious signal to Meko. An Investigator agent recalls everything Meko knows about the IP, the device and the account before deciding: allow, alert, or block. Each watcher still only remembers two hours on its own. Anything older survives only because it's shared.
>
> *ES: Mou Memory les da a esos agentes una sola memoria compartida en Meko. Tres vigilantes escriben cada señal sospechosa en Meko. Un agente Investigador recupera todo lo que Meko sabe de la IP, el aparato y la cuenta antes de decidir: dejar pasar, alertar o bloquear. Cada vigilante solo recuerda dos horas por su cuenta; lo más viejo sobrevive solo porque se comparte.*

**En pantalla (rápido, 5 s):** el datapack `contextcon-atacante` en cloud.mekodata.ai con sus memorias, conversaciones y artefactos.

---

## 4. Demo · 1:25 – 3:20 (lo más importante)

**Preparación:** recarga la página, baja al bloque **«Paso único · Reproduce los 3 días»**, deja la velocidad en **4×** y pulsa el botón amarillo **Reproducir**. Para saltar a un momento, haz clic o arrastra sobre la línea de tiempo (con el teclado: flechas); el número de evento sale abajo a la izquierda («Evento #… / 1997»). Los dos bloques de abajo son **«Agentes solos»** (crema) y **«Memoria en Meko»** (verde), cada uno con su contador **Robado**.

### 4a. Los ataques fáciles los atrapan los dos · 1:25 – 1:50
**En pantalla:** deja correr hasta el evento **#313** (relleno de credenciales) y luego hasta el **#719** (viaje imposible). En **«Ataque por ataque»** señala que las dos insignias de esas filas son verdes: **«frenado #313»** y **«frenado #719»** tanto en SOLOS como en CON MEKO.

> **EN:** First, the easy ones. Fifteen failed logins from one IP in four minutes. A login from Moscow five minutes after one from Mexico. Both systems catch these. That's important: the comparison is fair. The difference shows up when the attack is spread across time.
>
> *ES: Primero los fáciles: quince intentos desde una IP en cuatro minutos, un acceso desde Moscú cinco minutos después de uno en México. Los dos sistemas los atrapan, y eso importa: la comparación es justa. La diferencia aparece cuando el ataque se reparte en el tiempo.*

### 4b. La granja de dispositivos · 1:50 – 2:15
**En pantalla:** salta al **#676**. En **«Ataque por ataque»**, fila «Granja de dispositivos»: SOLOS en rosa (**robó $12,500**, al terminar) y CON MEKO en verde (**frenado #676**). En el bloque **«Decisiones»** toca el chip **#676**.

> **EN:** Here, one phone logs into eight different accounts, each from a different home IP, hours apart. Each login looks normal. Without shared memory, nobody notices. With Meko, the Investigator remembers that this same device already appeared as new in two other accounts, and blocks the third.
>
> *ES: Aquí un solo celular entra a ocho cuentas distintas, cada una desde una IP residencial diferente y con horas de diferencia. Cada acceso se ve normal. Sin memoria compartida nadie lo nota. Con Meko, el Investigador recuerda que ese aparato ya apareció como nuevo en otras dos cuentas y bloquea la tercera.*

### 4c. El robo de cuenta por phishing · 2:15 – 2:35
**En pantalla:** salta al **#1370** y deja correr unos segundos: cuando pasa el retiro, el bloque **«Agentes solos»** destella en rosa y su **Robado** sube. En «Ataque por ataque», fila «Robo de cuenta (phishing)»: SOLOS **robó $45,000**, CON MEKO **frenado #1370**.

> **EN:** Phishing. The attacker has the right password, so there are no failed attempts. New device, then MFA change, email change, and a forty-five-thousand-peso withdrawal. The isolated system only raises an alert and the money is gone. With Meko, the new device and the account changes connect, and the account is frozen before the withdrawal.
>
> *ES: Phishing. El atacante tiene la contraseña correcta, así que no hay intentos fallidos. Aparato nuevo, cambio de MFA, cambio de correo y un retiro de 45 mil pesos. El sistema aislado solo alerta y el dinero se va. Con Meko, el aparato nuevo y los cambios se conectan y la cuenta se congela antes del retiro.*

### 4d. El ataque lento: el momento clave · 2:35 – 3:20
**En pantalla:**
1. Salta al **#456**: en el bloque **«Memoria en Meko»** aparece el primer evento tachado como **frenado**. En «Decisiones» toca el chip **#456**.
2. Pulsa **Ver el final** (o salta al **#1653**): el atacante vuelve por un proxy mexicano con el aparato de la granja. En «Decisiones» toca **#1653** (ya viene seleccionada al final) y lee en voz alta un pedazo de la explicación.
3. Cierra con el bloque verde **«Lo que Meko conecta»**, junto a la decisión: señala las **líneas punteadas** («conexión que solo existe recordando») justo cuando dices «Look at the dotted lines».

> **EN:** And this is the one that matters. A foreign subnet tries one account every two hours, for two days. At event four-fifty-six, Meko has seen it fail on five different accounts over hours, and the Investigator calls it what it is: a slow campaign. Twelve hundred events later, the attacker comes back through a Mexican residential proxy, from the victim's own city. On its own, that login looks perfectly normal. But it uses the same phone as the device farm. Meko remembers. Account frozen. Look at the green threads: those connections only exist because the agents share memory.
>
> *ES: Y este es el que importa. Una subred extranjera prueba una cuenta cada dos horas durante dos días. En el evento 456, Meko ya la vio fallar en cinco cuentas a lo largo de horas, y el Investigador la nombra: campaña lenta. Mil doscientos eventos después, el atacante vuelve por un proxy residencial mexicano, desde la ciudad de la víctima. Por sí solo, ese acceso se ve normal, pero usa el mismo celular de la granja. Meko lo recuerda. Cuenta congelada. Miren los hilos verdes: esas conexiones solo existen porque los agentes comparten memoria.*

---

## 5. Cada decisión se explica · 3:20 – 3:40

**En pantalla:** la tarjeta de la decisión #1653 en el bloque **«Decisiones · Cada bloqueo se explica»**: la insignia **BLOQUEO**, la explicación, la lista de señales con su agente y puntos, y la etiqueta **«recordado de Meko»**. Remata con la diapositiva 8 («Every block explains itself in 20 seconds»).

> **EN:** Every alert and block comes with an explanation a judge can read in twenty seconds: which agents saw what, in which event, and which pattern from our fraud guide in Meko's knowledge base applies. Every decision is also stored in Meko as a trace, with a full incident report.
>
> *ES: Cada alerta y bloqueo trae una explicación que un juez lee en veinte segundos: qué agentes vieron qué, en qué evento y qué patrón de nuestra guía de fraude, en la base de conocimiento de Meko, aplica. Cada decisión también queda en Meko como traza, con un reporte del incidente.*

---

## 6. Semana 2: la banda vuelve · 3:40 – 4:00

**En pantalla:** la franja rosa **«The gang returns. Meko knows it.»**: primero el número de la izquierda (sin recordar) y luego el verde (recordando).

> **EN:** A week later, the same gang comes back for different customers. But confirmed patterns now live in their own Meko datapack, as collective memory. Without them, the farm gets into two accounts. With them, zero. And a memory alone never blocks anyone: it always takes a signal from today.
>
> *ES: Una semana después, la misma banda vuelve contra otros clientes. Pero los patrones confirmados ya viven en su propio datapack de Meko, como memoria colectiva. Sin ellos, la granja entra a dos cuentas. Con ellos, a ninguna. Y un recuerdo solo nunca bloquea a nadie: siempre hace falta una señal de hoy.*

---

## 7. No es suerte: 200 semillas · 4:00 – 4:20

**En pantalla:** la sección **«Not one lucky run.»**: primero los puntos verdes de la memoria compartida y luego los de los agentes solos con 3 días de memoria.

> **EN:** And it is not one lucky run. On two hundred new seeds, in a local simulation, shared memory stops almost five of five attacks on average. Give the agents all three days of memory but keep them apart, and they still never stop the phishing attack. Remembering longer is not enough. They have to share.
>
> *ES: Y no es suerte de una corrida. En doscientas semillas nuevas, en una simulación local, la memoria compartida frena en promedio casi cinco de cinco ataques. Si a los agentes les das los tres días de memoria pero los dejas separados, siguen sin frenar nunca el phishing. Recordar más no basta. Tienen que compartir.*

---

## 8. Cómo usamos Meko y los números · 4:20 – 4:45

**En pantalla:** la diapositiva 7 («Every part of Meko has a job») y luego la 6 (la tabla de ataques en rosa y verde) o la 5 ($84,500 contra $0 sobre fondo verde).

> **EN:** We use all of Meko: shared memory for the signals, the knowledge base for the fraud guide, conversations for decision traces, artifacts for incident reports, and token tracking for every explanation. The result on a real Meko run: five out of five attacks stopped before any money left, versus two without shared memory. Nothing stolen, instead of eighty-four thousand. Zero legitimate users frozen, and only one false alert.
>
> *ES: Usamos todo Meko: memoria compartida para las señales, base de conocimiento para la guía de fraude, conversaciones para las trazas, artefactos para los reportes y conteo de tokens para cada explicación. El resultado en una corrida real con Meko: cinco de cinco ataques frenados antes de que saliera dinero, contra dos sin memoria compartida. Nada robado, en lugar de 84 mil. Ningún usuario legítimo bloqueado y solo una alerta falsa.*

---

## 9. Cierre · 4:45 – 4:55

**En pantalla:** la diapositiva 10 («Attackers are patient. Now our agents remember.»), con el link de la demo y el del repositorio.

> **EN:** Attackers are patient. Now our agents remember. This is Mou Memory.
>
> *ES: Los atacantes son pacientes. Ahora nuestros agentes recuerdan. Esto es Mou Memory.*

**Texto en pantalla:** `mou-memory.vercel.app` · `github.com/ALFA117/contextcon-atacante`

---

## Consejos para grabar

- **Graba en 1080p.** En macOS, `Cmd + Shift + 5` graba la pantalla; QuickTime sirve para el audio.
- **Navegador en pantalla completa,** sin pestañas ni barra de favoritos, con zoom al 110 % para que se lean los números. A 1920×1080 la retícula bento muestra el reproductor completo y, debajo, los dos lados uno junto al otro.
- **Graba por partes:** la narración por un lado y la pantalla por otro. Luego se juntan. Así puedes repetir solo lo que salga mal.
- **Antes de cada toma, pulsa el botón de reinicio** (la flecha circular junto a 1× / 4× / 15×) para empezar limpio.
- **Si se te acaba el tiempo** en la demo, pulsa **Ver el final**: llena todo de una vez y muestra el aviso amarillo «Repetición terminada».
- **Cierra el aviso amarillo** con la ✕ antes de hacer zoom a los bloques de abajo, para que no tape nada.
- **Ensaya la sección 4d** hasta que salga fluida: es la que gana el video.
- **No leas demasiado rápido.** El guion completo, leído con calma, dura unos 4 minutos.
- **Para la edición** (cortes, zoom, subtítulos y música) puedo ayudarte con la skill `/videoV2`.
