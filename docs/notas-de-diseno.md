# Notas de diseño

## DESIGN_NOTES (cuarta versión, 29-dic-2026)
La versión anterior se entendía, pero se veía básica: fondo blanco, franjas planas y un dibujo de líneas detrás. Esta versión le da a la página una pieza central: **un mono de barro gris en un estudio de piedra**, que cuenta lo mismo que las cifras.

**La escena de la portada.** El mono es de la familia de Mongli: joven, de cabeza redonda, orejas grandes, cara clara en forma de corazón y ojos atentos. Las esferas blancas son cuentas y la roja es el atacante. Con «Agentes solos» están sueltas por el piso y la roja pasa rodando; con «Con Meko» los hilos lima las unen y la roja queda atrapada en la red: la que atrapa es la memoria, no una mano. El interruptor funde una foto con la otra. Hay versión de día y de noche, según el modo del aparato, y un recorte para celular.

**Cómo se hicieron las imágenes.** En local: la escultura con Z-Image Turbo y FLUX.2 Klein 4B, y las esferas y los hilos en 3D con Three.js, con la misma luz de la foto, para que la red sea idéntica de día y de noche. El mono es siempre un busto, sin manos. Son decorativas: todo lo que cuentan está también en texto.

**Logo.** La cara del mismo mono, trazada a mano en curvas exactas: copete peinado a un lado, mechones y chapas grabados y el pico de pelo en la frente, que dibuja la «m» de Mou. En el nombre, las dos «o» llevan un punto: son ojos que vigilan. En `docs/marca/` están el símbolo, el símbolo con la red (para portadas grandes) y el logo completo, cada uno para fondo claro y para fondo oscuro: de día el pelo es negro y de noche, oliva. El ícono, en `src/app/icon.svg`, va sobre una placa lima y quita el grabado para leerse a 16 px; los íconos grandes del celular lo conservan (`src/lib/app-icon.tsx`). Los trazos salen de `scripts/logo.py`.

**Superficies.** El fondo es el color del piso de las fotos y el contenido va en tarjetas que se levantan con luz, sin contornos. Radios: 28 px en escenas, 24 px en tarjetas, 12 px en botones y etiquetas.

**Jerarquía de letra.** Una sola familia, Schibsted Grotesk:

| Nivel | Tamaño en escritorio | Uso |
|---|---|---|
| Título de portada | 54 px a 1440, hasta 60 | Uno por página |
| Título de sección | 50 px | Uno por sección |
| Cifra de Meko | 80 px | Señales que no hubo que leer |
| Cifra principal | 56 px | Dinero robado y resultados |
| Subtítulo | 20 px | Nombres de ataques y paneles |
| Texto | 17 px | Explicaciones |
| Detalle | 15 px | Notas y leyendas, en gris |

**Jerarquía de botones.** Tres niveles: negro sólido (la acción principal, uno por zona), contorno (la alternativa) y solo texto (lo secundario). Los interruptores son grises para no competir con los botones.

**Colores con un solo significado.** Negro `#15170F` = botones y lo que la memoria detuvo; lima `#D6F25C` = la marca y el resaltado de lo que logró la memoria ($0, «Recordado de Meko»); rojo `#C42A1A` = atacante y dinero robado; ámbar `#875000` = alerta. Lo demás es neutro: gris `#51554A`, fondo `#E9E8E3`, tarjeta blanca, superficie `#F3F3EF`, línea `#DBDAD3`. Todo el texto pasa 4.5:1 y cada estado lleva ícono y palabra, no solo color.

**Los hilos de la gráfica de la portada no hacen trampa:** salen de las señales guardadas en memoria y de los bloqueos de los agentes, no de la respuesta correcta. Solo el rojo usa la respuesta correcta.

## Movimiento

**La portada.** Al prender la memoria, una escena se funde con la otra en menos de un segundo. Con «reducir movimiento» el cambio es inmediato.

**El título.** «recuerdan» se marca en lima cuando la memoria se prende: lima siempre es lo que hizo la memoria.

**Microinteracciones**, solo donde encajan (`src/components/motion/`):

| Dónde | Qué hace |
|---|---|
| Botón principal de la portada | Se acerca al cursor y su texto se mueve un poco más. Solo con mouse |
| Interruptores de opciones | La pastilla se estira hacia la opción elegida y se encoge al llegar |
| «Ver también las permitidas» | La bolita se estira hacia donde va y aterriza redonda |
| Línea de tiempo | Al arrastrar aparece el momento, y se inclina según la velocidad |
| Menú del celular | Crece desde el botón que lo abre y regresa a él |
| Carga de la repetición | El brillo hace una última pasada y descubre el contenido, sin saltos |
| Barra de arriba | Una raya marca la sección que se lee y se desliza entre enlaces |

No se pusieron «mantener para borrar», «botón a barra de progreso», «búsqueda» ni «corazón»: aquí no hay nada que borrar, subir, buscar ni marcar.

**Lo que se descartó del buscador de estilos:** propuso *cyberpunk* con neón, Inter y sin modo claro. Se conservaron la paleta, la letra y los dos modos.

**Lo que se corrigió al revisarlo:**

- La etiqueta de la línea de tiempo se vuelve a medir al cambiar el ancho: al girar el celular dejaba la página más ancha que la pantalla.
- Las entradas funcionan también al llegar desde otra página del sitio.
- En alto contraste del sistema, lo elegido se marca con contornos.

**Reglas:** el contenido nunca espera escondido una animación; solo se mueven posición, escala, opacidad y recorte.

## Prueba de 2 minutos en el celular
1. Abre https://mou-memory.vercel.app: la portada empieza con $84,500 en rojo y a los 7 segundos cambia a $0 resaltado en lima.
2. Toca **Agentes solos**: la esfera roja se le escapa al mono. Arrastra el dedo sobre los puntos: la franja de 2 horas te sigue.
3. Toca **Ver el final**: los dos tableros muestran las cuentas robadas (rojo) y bloqueadas a tiempo (negro).
4. Toca **Repetir** y arrastra la línea de tiempo: las cuentas cambian y la etiqueta con la hora se inclina.
5. En «Cada bloqueo trae su explicación» elige otra decisión y abre «Ver la traza guardada en Meko».
6. Nada debe obligarte a deslizar la página a los lados (solo la fila de decisiones, dentro de su lugar).
