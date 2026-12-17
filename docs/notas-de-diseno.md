# Notas de diseño

## DESIGN_NOTES («la memoria enciende la luz», 16-dic-2026)
La versión anterior (bento) se veía básica: todas las cajas pesaban igual y los datos eran tablas. Ahora una sola idea guía la página: **un agente solo trabaja a oscuras y solo ilumina sus últimas 2 horas; la memoria compartida prende la luz.** Por eso los agentes solos siempre van sobre negro y la memoria de Meko sobre verde.

| Sección | Qué se ve |
|---|---|
| Portada | Los 1,998 eventos reales de la corrida (x = 72 horas, y = 50 cuentas). A oscuras, una franja de 2 h que se mueve con el cursor; con Meko, todo encendido y los hilos que unen señales lejanas. Cambia sola a los 7 s, una vez |
| Míralo pasar | Las 50 cuentas de cada lado: tocada, alerta, frenada o vaciada |
| Ataques | Cada ataque sobre las mismas 72 horas, con el punto donde lo frena la memoria |
| Decisiones | La explicación junto al grafo de lo que se recordó |
| Semana 2 | Antes y después en números gigantes, sobre rosa (el color del atacante) |
| 200 semillas | Un punto por corrida: dinero robado en cada sistema |

**Los hilos no hacen trampa:** salen de las señales guardadas en memoria y de los bloqueos de los agentes, no de la respuesta correcta. Solo el color rosa usa la respuesta correcta.

**Paleta: cada color significa una sola cosa.** Negro `#111111` = a oscuras; verde `#06D6A0` = memoria y ataque frenado; rosa `#FF5DA2` = atacante y dinero robado; amarillo `#FFD23F` = acción o selección; naranja `#FF8A1F` = alerta; azul `#3A86FF` = enlace al código; crema `#FFFDF5` = fondo. El texto sobre los acentos es negro (≥ 5.4:1).

**Letra:** Archivo ancha y pesada en títulos y cifras, Inter en textos y JetBrains Mono en eventos e identificadores.

**Movimiento:** solo la portada se mueve sola, y se detiene. Con «reducir movimiento» activado la luz aparece prendida. El dibujo se pausa fuera de pantalla.

## Prueba de 2 minutos en el celular
1. Abre https://mou-memory.vercel.app: la portada empieza negra con $84,500 y a los 7 segundos se pone verde con $0.
2. Toca **Agentes solos** y arrastra el dedo sobre los puntos: la luz te sigue.
3. Toca **Ver el final**: los dos tableros muestran las cuentas vaciadas (rosa) y salvadas (verde).
4. Toca **Reproducir** y arrastra la línea de tiempo: las cuentas cambian.
5. En «Cada bloqueo se explica» elige otra decisión y abre «Ver la traza guardada en Meko».
6. Nada debe obligarte a deslizar la página a los lados (solo el grafo y la fila de decisiones, dentro de su lugar).
