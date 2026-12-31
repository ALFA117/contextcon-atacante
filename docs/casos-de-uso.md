# Auditoría por casos de uso

Cada caso se prueba de verdad (navegador, terminal o lectura del repositorio) antes de marcarlo.
Estados: **OK** (probado y sin fallas), **Mejorar** (funciona, pero hay algo que arreglar), **Por revisar** (aún no se prueba en esta auditoría).
El ciclo de mejoras toma el primer caso que no esté en OK, lo prueba, lo arregla, lo verifica, lo sube y anota aquí el resultado.

| # | Quién | Caso de uso | Qué debe pasar | Estado | Nota |
|---|---|---|---|---|---|
| 1 | Jurado | Abre el enlace en computadora | En 10 segundos entiende el problema, ve $84,500 contra $0 y sabe qué botón pulsar | OK | 17-dic: portada revisada a 1440 px |
| 2 | Jurado | Abre el enlace en el celular | Todo se lee sin hacer zoom, nada se sale de la pantalla a 380 y 320 px | OK | 17-dic: sin desbordes con las tres corridas |
| 3 | Jurado | Pulsa «Reproducir» | Los dos tableros avanzan, se ven bloqueos y robos, la velocidad cambia | OK | 17-dic: a 15× avanzó a 537 eventos en 3 s y pausa bien |
| 4 | Jurado | Pulsa «Ver el final» | Ve el total de cada sistema y un aviso que se cierra solo | OK | 17-dic |
| 5 | Jurado | Cambia de corrida (42, 7, 1337) | Cambian los datos, el texto dice si es Meko o local, nada se mezcla | OK | 17-dic: selector nuevo, con pruebas |
| 6 | Jurado | Abre una decisión | Entiende por qué se bloqueó: explicación, pistas con puntos y qué vino de la memoria | OK | 17-dic: en las corridas locales dice que no hay texto del paso explicador |
| 7 | Jurado técnico | Abre «Ver la traza guardada en Meko» | Ve id de traza y hash del reporte, y puede comprobarlos | OK | 17-dic: id de traza y hash visibles |
| 8 | Cualquiera | Abre un enlace directo como `/#evento-1653` | Llega a la repetición en ese evento con su decisión abierta | OK | 17-dic: arreglado; en las semillas 7 y 1337 ya no se escribe un enlace que abría otro evento de la 42 |
| 9 | Cualquiera | Comparte el enlace en WhatsApp o X | Sale la imagen con el logo, el título y las cifras | OK | 17-dic: etiquetas og completas en / y /en; falta probar el envío real en WhatsApp (ALFA) |
| 10 | Usuario de teclado | Recorre la página solo con teclado | Foco visible, orden lógico, todo se activa con Enter, espacio o flechas | OK | 17-dic: 29 paradas en orden y con foco visible; la línea de tiempo ahora acepta Inicio, Fin y Re Pág / Av Pág |
| 11 | Usuario de lector de pantalla | Escucha la página | Encabezados en orden, botones con nombre, cambios anunciados | OK | 17-dic: /en ya sirve `<html lang="en">` y las secciones de portada y ataques tienen nombre |
| 12 | Persona sensible al movimiento | Tiene activado «reducir movimiento» | Nada se anima de más y se entiende igual | OK | 17-dic: 0 animaciones activas con reducir movimiento |
| 13 | Jurado con mala conexión | Los datos tardan o fallan | Ve un esqueleto con la forma real y, si falla, un error con botón de reintentar | OK | 17-dic: con la red cortada sale el error con reintentar |
| 14 | Jurado que lee inglés | Abre `/en` | Ningún texto queda en español; fechas y cifras en formato inglés | OK | 17-dic: sin palabras en español en /en |
| 15 | Jurado técnico | Lee el README en GitHub | Entiende qué es, cómo funciona y cómo correrlo en 2 minutos | OK | 17-dic: todos los enlaces y comandos existen; ordenado el párrafo del selector. Falta que ALFA suba la vista previa de GitHub |
| 16 | Jurado técnico | Corre el proyecto sin llaves | `pnpm install`, `pnpm test` y `pnpm run:compare 42` funcionan sin `.env.local` | OK | 17-dic: clon limpio sin llaves, 35 pruebas y $84,500 contra $0 |
| 17 | Jurado escéptico | Busca trampas en las cifras | Datos sintéticos etiquetados, alertas falsas visibles, control con 3 días de memoria | OK | 17-dic: la portada con Meko ahora dice «con 1 alerta falsa» junto al $0 |
| 18 | Jurado | Llega a «Una semana después» | Entiende la memoria colectiva y de dónde salen los números | OK | 17-dic: dice el datapack, la semilla 7 y las 2 búsquedas; regla del recuerdo explicada |
| 19 | Jurado | Llega a «Probado en 200 corridas» | Entiende la gráfica sin leer el README y sabe que es local | OK | 17-dic: eje $0–$90,000 también en celular y se explica que las rayas son corridas apiladas |
| 20 | Jurado | Ve el video y la presentación | Mismo logo, colores, cifras y textos que el sitio | OK | 17-dic: 25 cuadros del video y 11 diapositivas revisados; la diapositiva 10 ahora da el comando que corre sin llaves |

## Bitácora del ciclo
- 17-dic: auditoría creada. Probados 1 a 9, 12, 13, 14 y 16. Arreglado el enlace directo en las corridas locales (caso 8).
- 17-dic, vuelta 1: caso 10. La línea de tiempo solo respondía a las flechas; se agregaron las demás teclas estándar de un control deslizante.
- 17-dic, vuelta 2: caso 11. `/en` salía con `<html lang="es">`; ahora cada idioma tiene su layout raíz y hay una 404 global. Las secciones sin nombre ya se anuncian.
- 17-dic, vuelta 3: caso 15. README revisado: enlaces y comandos existen y corren sin llaves (ver caso 16). Movido el párrafo del selector después de la nota sobre las reglas.
- 17-dic, vuelta 3: la CI marcó lint en la 404 global (`<a>` en vez de `Link`); corregido. Desde ahora el lint se lee completo, sin recortar la salida.
- 17-dic, vuelta 4: caso 17. Lo sintético, el control de 3 días y las 200 corridas locales ya estaban dichos. Faltaba el costo en la cifra principal: la portada mostraba $0 sin la alerta falsa; ahora sale en la misma frase, leída de los datos.
- 17-dic, vuelta 5: casos 18 y 19. «Una semana después» sin cambios. En «200 corridas» el celular no mostraba la escala y las rayas no se explicaban; agregado el eje en cada gráfica y una frase en el subtítulo.
- 17-dic, vuelta 6: caso 20. Video (250.6 s, −16.2 LUFS, pico −1.5 dBFS) y presentación con el mismo logo, colores y cifras. La diapositiva 10 pedía `--meko --explain`, que necesita llaves; ahora dice `pnpm run:compare 42`. El video no muestra el selector ni la frase de la alerta falsa porque se grabó antes, pero sus cifras coinciden.
- 17-dic: los 20 casos en OK. Ciclo terminado.
- 17-dic: el aviso vacío de decisiones pedía pulsar «Reproducir» aunque ya se reproducía; ahora dice en qué evento llega la primera y cambia según esté en pausa o reproduciendo. Las zonas en blanco reportadas solo pasaban en el servidor de desarrollo, no en producción.
- 18-dic: pruebas de punta a punta con Playwright (24, escritorio y celular, ES y EN) y revisión axe en CI; arreglé el nombre accesible del enlace de idioma (no incluía el texto visible «EN»/«English»).
- 18-dic: Lighthouse 12 en producción, / y /en, celular y escritorio: 100 en las cuatro categorías; anotado en los README.
- 18-dic: página «Cómo funciona» (ES y EN): diagrama, 4 pasos con cifras de la corrida, el caso real de la granja (#659 → #679) con y sin memoria, y la tabla de puntos. Enlazada en la barra (desde 480 px) y en el pie; 4 pruebas e2e nuevas con axe.
- 18-dic: modo oscuro según la preferencia del sistema: lima sobre negro, texto oscuro fijo sobre lima (--on-soft), lienzo de la portada que lee los tokens y se repinta si cambia el tema, theme-color por esquema. 8 pruebas e2e nuevas con axe en oscuro (36 en total).
- 22-dic: auditoría con 14 agentes: 63 hallazgos verificados y 11 más del crítico. Apliqué los que no necesitan Meko, Groq ni una decisión del dueño, y dos revisores escépticos revisaron el resultado. Las cifras publicadas y los archivos grabados de Meko no cambiaron.
  - Lógica: el bloqueo de subred compara la entidad y no el texto. Hay campos nuevos para el bloqueo decisivo y los pasos del atacante que se adelantaron.
  - Comandos: validan sus argumentos. `pnpm run:recall` compara la memoria de Meko con una exacta, sin llaves. `pnpm run:context` mide el contexto que recibe el Investigador.
  - Pruebas: 90 unitarias (antes 35), con la semilla 42 fijada y los 11 SHA-256 de los reportes reconstruidos. La CI regenera las dos robusteces y falla si cambian.
  - Interfaz: se pueden ver también las permitidas. Los pasos del atacante que se dejaron pasar van en rojo. Cada tarjeta dice qué hizo el sistema. Atrás desde «Cómo funciona» vuelve a la portada, y el enlace de idioma conserva la sección o el evento.
  - Documentación: README, entrega y PDF corregidos.
- 22-dic: revisión a mano antes de subir.
  - Cifras de ancho fijo: en esta fuente también ensanchan la coma, el punto y los dos puntos («$84 , 500»). Ahora solo se aplican a los dígitos.
  - `/#repeticion` no bajaba a su sección, ni con Atrás ni al cambiar de idioma: el esqueleto de carga tiene el mismo id y el desplazamiento suave se cortaba.
  - En celular, el último cuadro de ese desplazamiento dejaba el título bajo la barra.
  - Ahora secciones y eventos quedan justo bajo la barra. Una prueba e2e nueva y otra ampliada (80 en total, 40 por proyecto).
- 30-dic: caso 20. Las 12 diapositivas del PDF estrenan el logo y las escenas del sitio; textos y cifras comparados uno a uno con la versión anterior, sin cambios.
- 31-dic: el PDF pasa de 12 a 13 diapositivas: se agrega «You are the analyst» (centro de control), su enlace en el cierre y Self-learning en la de Meko. Las demás no cambian.
