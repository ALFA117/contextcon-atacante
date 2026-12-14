# Guion del video · Mou Memory (ContextCon)

- **Duración meta:** 4:15. El máximo es 5:00, así que quedan 45 segundos de margen.
- **Idioma:** la narración va en **inglés** porque los jueces son internacionales, con **subtítulos en español**. Debajo de cada línea en inglés va la traducción para que sepas qué estás diciendo.
- **Qué se graba:** la pantalla con el panel (https://mou-memory.vercel.app), un poco del código y del datapack en Meko, y tu voz. Tu cara en una esquina es opcional, pero ayuda en el voto del público.

---

## 1. Gancho · 0:00 – 0:20

**En pantalla:** el panel completo, ya terminado (clic al final de la barra de tiempo). Zoom lento a los dos contadores de dinero robado: **$84,500** contra **$0**.

> **EN:** Same four AI agents. Same two thousand login events. Five hidden attacks. On the left, the attackers walk away with eighty-four thousand pesos. On the right, they get nothing. The only difference is memory.
>
> *ES: Los mismos cuatro agentes. Los mismos dos mil eventos. Cinco ataques escondidos. A la izquierda los atacantes se llevan 84 mil pesos. A la derecha, nada. La única diferencia es la memoria.*

**Texto en pantalla:** `$84,500 → $0`

---

## 2. El problema · 0:20 – 0:50

**En pantalla:** un diagrama simple de tres agentes en cajas separadas, cada uno con una "nube" de memoria que se borra. Puede ser una diapositiva.

> **EN:** Fraud teams already use several detection agents: one watches logins, one watches devices, one watches account behavior. But each agent lives in its own silo, with a short context window. A smart attacker knows this. They go slow. One failed attempt every two hours, from rotating IPs, across twenty accounts. No single agent ever sees enough to raise an alarm.
>
> *ES: Los equipos antifraude ya usan varios agentes: uno vigila inicios de sesión, otro dispositivos, otro el comportamiento de la cuenta. Pero cada agente vive en su silo, con una ventana de contexto corta. Un atacante listo lo sabe y va lento: un intento cada dos horas, con IPs que rotan, en veinte cuentas. Ningún agente ve lo suficiente para dar la alarma.*

---

## 3. Qué es Mou Memory · 0:50 – 1:25

**En pantalla:** el diagrama de arquitectura del README: 3 vigilantes → Meko → Investigador → decisión.

> **EN:** Mou Memory gives those agents one shared memory, built on Meko. Three watchers write every suspicious signal to Meko. An Investigator agent recalls everything Meko knows about the IP, the device and the account before deciding: allow, alert, or block. Each watcher still only remembers two hours on its own. Anything older survives only because it's shared.
>
> *ES: Mou Memory les da a esos agentes una sola memoria compartida en Meko. Tres vigilantes escriben cada señal sospechosa en Meko. Un agente Investigador recupera todo lo que Meko sabe de la IP, el aparato y la cuenta antes de decidir: dejar pasar, alertar o bloquear. Cada vigilante solo recuerda dos horas por su cuenta; lo más viejo sobrevive solo porque se comparte.*

**En pantalla (rápido, 5 s):** el datapack `contextcon-atacante` en cloud.mekodata.ai con sus memorias, conversaciones y artefactos.

---

## 4. Demo · 1:25 – 3:20 (lo más importante)

**Preparación:** recarga el panel, velocidad **4×** y dale **▶ Reproducir**. Para saltar a un momento, haz clic en la barra de tiempo; los números de evento salen arriba de las columnas.

### 4a. Los ataques fáciles los atrapan los dos · 1:25 – 1:50
**En pantalla:** deja correr hasta el evento **#313** (relleno de credenciales) y luego hasta el **#719** (viaje imposible). Señala que **ambas** columnas dicen "frenado".

> **EN:** First, the easy ones. Fifteen failed logins from one IP in four minutes. A login from Moscow five minutes after one from Mexico. Both systems catch these. That's important: the comparison is fair. The difference shows up when the attack is spread across time.
>
> *ES: Primero los fáciles: quince intentos desde una IP en cuatro minutos, un acceso desde Moscú cinco minutos después de uno en México. Los dos sistemas los atrapan, y eso importa: la comparación es justa. La diferencia aparece cuando el ataque se reparte en el tiempo.*

### 4b. La granja de dispositivos · 1:50 – 2:15
**En pantalla:** salta al **#676**. A la izquierda, la tabla dice "robó $…"; a la derecha, "frenado en #676". Dale clic a la decisión **#676** en el panel de decisiones.

> **EN:** Here, one phone logs into eight different accounts, each from a different home IP, hours apart. Each login looks normal. Without shared memory, nobody notices. With Meko, the Investigator remembers that this same device already appeared as new in two other accounts, and blocks the third.
>
> *ES: Aquí un solo celular entra a ocho cuentas distintas, cada una desde una IP residencial diferente y con horas de diferencia. Cada acceso se ve normal. Sin memoria compartida nadie lo nota. Con Meko, el Investigador recuerda que ese aparato ya apareció como nuevo en otras dos cuentas y bloquea la tercera.*

### 4c. El robo de cuenta por phishing · 2:15 – 2:35
**En pantalla:** salta al **#1370**. Izquierda: "solo alerta… robó $45,000" (debe parpadear en rojo cuando pase el retiro). Derecha: "frenado".

> **EN:** Phishing. The attacker has the right password, so there are no failed attempts. New device, then MFA change, email change, and a forty-five-thousand-peso withdrawal. The isolated system only raises an alert and the money is gone. With Meko, the new device and the account changes connect, and the account is frozen before the withdrawal.
>
> *ES: Phishing. El atacante tiene la contraseña correcta, así que no hay intentos fallidos. Aparato nuevo, cambio de MFA, cambio de correo y un retiro de 45 mil pesos. El sistema aislado solo alerta y el dinero se va. Con Meko, el aparato nuevo y los cambios se conectan y la cuenta se congela antes del retiro.*

### 4d. El ataque lento: el momento clave · 2:35 – 3:20
**En pantalla:**
1. Salta al **#456**: la columna de Meko muestra el primer bloqueo de la subred. Abre la decisión **#456**.
2. Baja al **grafo**: señala las **líneas punteadas** de la subred a muchas cuentas.
3. Salta al **#1653**: el atacante vuelve por un proxy mexicano con el aparato de la granja. Abre la decisión **#1653** y lee en voz alta un pedazo de la explicación.
4. Regresa arriba: izquierda "robó $27,000", derecha "frenado".

> **EN:** And this is the one that matters. A foreign subnet tries one account every two hours, for two days. At event four-fifty-six, Meko has seen it fail on five different accounts over hours, and the Investigator calls it what it is: a slow campaign. Twelve hundred events later, the attacker comes back through a Mexican residential proxy, from the victim's own city. On its own, that login looks perfectly normal. But it uses the same phone as the device farm. Meko remembers. Account frozen. Look at the dotted lines: those connections only exist because the agents share memory.
>
> *ES: Y este es el que importa. Una subred extranjera prueba una cuenta cada dos horas durante dos días. En el evento 456, Meko ya la vio fallar en cinco cuentas a lo largo de horas, y el Investigador la nombra: campaña lenta. Mil doscientos eventos después, el atacante vuelve por un proxy residencial mexicano, desde la ciudad de la víctima. Por sí solo, ese acceso se ve normal, pero usa el mismo celular de la granja. Meko lo recuerda. Cuenta congelada. Miren las líneas punteadas: esas conexiones solo existen porque los agentes comparten memoria.*

---

## 5. Cada decisión se explica · 3:20 – 3:40

**En pantalla:** la tarjeta de la decisión #1653: explicación, señales con su agente y la etiqueta **"recordado de Meko"**.

> **EN:** Every alert and block comes with an explanation a judge can read in twenty seconds: which agents saw what, in which event, and which pattern from our fraud guide in Meko's knowledge base applies. Every decision is also stored in Meko as a trace, with a full incident report.
>
> *ES: Cada alerta y bloqueo trae una explicación que un juez lee en veinte segundos: qué agentes vieron qué, en qué evento y qué patrón de nuestra guía de fraude, en la base de conocimiento de Meko, aplica. Cada decisión también queda en Meko como traza, con un reporte del incidente.*

---

## 6. Cómo usamos Meko y los números · 3:40 – 4:05

**En pantalla:** la tabla de "Las cinco partes de Meko" del README y luego la tabla de resultados.

> **EN:** We use all of Meko: shared memory for the signals, the knowledge base for the fraud guide, conversations for decision traces, artifacts for incident reports, and token tracking for every explanation. The result on a real Meko run: five out of five attacks stopped before any money left, versus two without shared memory. Zero pesos stolen instead of eighty-four thousand. Zero legitimate users frozen, and only two false alerts.
>
> *ES: Usamos todo Meko: memoria compartida para las señales, base de conocimiento para la guía de fraude, conversaciones para las trazas, artefactos para los reportes y conteo de tokens para cada explicación. El resultado en una corrida real con Meko: cinco de cinco ataques frenados antes de que saliera dinero, contra dos sin memoria compartida. Cero pesos robados en lugar de 84 mil. Ningún usuario legítimo bloqueado y solo dos alertas falsas.*

---

## 7. Cierre · 4:05 – 4:15

**En pantalla:** el logo o título **Mou Memory**, el link de la demo y el del repositorio.

> **EN:** Attackers are patient. Now our agents remember. This is Mou Memory.
>
> *ES: Los atacantes son pacientes. Ahora nuestros agentes recuerdan. Esto es Mou Memory.*

**Texto en pantalla:** `mou-memory.vercel.app` · `github.com/ALFA117/contextcon-atacante`

---

## Consejos para grabar

- **Graba en 1080p.** En macOS, `Cmd + Shift + 5` graba la pantalla; QuickTime sirve para el audio.
- **Navegador en pantalla completa,** sin pestañas ni barra de favoritos, con zoom al 110 % para que se lean los números.
- **Graba por partes:** la narración por un lado y la pantalla por otro. Luego se juntan. Así puedes repetir solo lo que salga mal.
- **Antes de cada toma, haz clic en "Reiniciar"** en el panel para empezar limpio.
- **Ensaya la sección 4d** hasta que salga fluida: es la que gana el video.
- **No leas demasiado rápido.** El guion completo, leído con calma, dura unos 4 minutos.
- **Para la edición** (cortes, zoom, subtítulos y música) puedo ayudarte con la skill `/videoV2`.
