# Notas de diseño

## DESIGN_NOTES (tercera versión, 16-dic-2026)
Las versiones anteriores (bento y brutalista) gritaban: bordes gruesos, colores en todas partes y todo en negritas. Nada se leía primero y la página no tenía logo. Esta versión busca lo contrario: **que se entienda en una pasada y que dé confianza.**

**Logo.** Un elefante de frente, porque nunca olvida: es la memoria compartida. El punto rojo junto a la trompa es el atacante atrapado. Funciona a 16 px y en el ícono va negro sobre lima. Vive en `src/components/logo.tsx`, y el SVG en `docs/marca/`.

**Jerarquía de letra.** Una sola familia, Schibsted Grotesk:

| Nivel | Tamaño en escritorio | Uso |
|---|---|---|
| Título de portada | 53 px | Uno por página |
| Título de sección | 40 px | Uno por sección |
| Cifra principal | 56 px | Dinero robado y resultados |
| Subtítulo | 20 px | Nombres de ataques y paneles |
| Texto | 17 px | Explicaciones |
| Detalle | 15 px | Notas y leyendas, en gris |

**Jerarquía de botones.** Tres niveles: negro sólido (la acción principal, uno por zona), contorno (la alternativa) y solo texto (lo secundario). Los interruptores son grises para no competir con los botones.

**Colores con un solo significado.** Negro `#15170F` = marca, botones y lo que la memoria detuvo; lima `#D6F25C` = resaltado de lo que logró la memoria ($0, «Recordado de Meko»); rojo `#C42A1A` = atacante y dinero robado; ámbar `#875000` = alerta. Lo demás es neutro: gris `#51554A`, superficie `#F4F5F1`, línea `#DCDFD5`. Todo el texto pasa 4.5:1 y cada estado lleva ícono y palabra, no solo color.

**Los hilos de la portada no hacen trampa:** salen de las señales guardadas en memoria y de los bloqueos de los agentes, no de la respuesta correcta. Solo el rojo usa la respuesta correcta.

## Movimiento y fondo 3D (25-dic-2026)

**La pieza de la portada.** Detrás de todo hay una figura de 50 vértices, uno por cada cuenta de la corrida. Con los agentes solos está rota en fragmentos; al prender la memoria se junta, y lo que guarda un agente recorre la pieza en lima. Los cuatro cuerpos que giran son los cuatro agentes y los puntos rojos, las cuentas que los agentes solos dejaron vaciar (la misma regla que suma los $84,500). Al bajar se atenúa.

- El dado sacó la receta 6 (malla *low-poly* con Three.js). Se conservó la figura y se cambió la herramienta: canvas 2D con proyección propia, sin dependencias nuevas.
- Debajo del texto la malla se borra por zonas ya dibujada. El contraste se midió píxel por píxel sobre el texto gris y no baja de 4.5:1, en claro y oscuro.
- Se detiene con la pestaña oculta, va a la mitad de cuadros en celular y fuera de la portada, y con «reducir movimiento» es una imagen fija.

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
- Con «reducir movimiento» el fondo no se mueve, pero lo atenuado sigue al texto al bajar.
- Los cuerpos y puntos del fondo se desvanecen cerca del texto y de las orillas, en vez de cortarse a la mitad.
- Las entradas funcionan también al llegar desde otra página del sitio.
- En alto contraste del sistema, lo elegido se marca con contornos.

**Reglas:** el contenido nunca espera escondido una animación; solo se mueven posición, escala, opacidad y recorte.

## Prueba de 2 minutos en el celular
1. Abre https://mou-memory.vercel.app: la portada empieza con $84,500 en rojo y a los 7 segundos cambia a $0 resaltado en lima.
2. Toca **Agentes solos**: la pieza del fondo se rompe. Arrastra el dedo sobre los puntos: la franja de 2 horas te sigue.
3. Toca **Ver el final**: los dos tableros muestran las cuentas robadas (rojo) y bloqueadas a tiempo (negro).
4. Toca **Repetir** y arrastra la línea de tiempo: las cuentas cambian y la etiqueta con la hora se inclina.
5. En «Cada bloqueo trae su explicación» elige otra decisión y abre «Ver la traza guardada en Meko».
6. Nada debe obligarte a deslizar la página a los lados (solo la fila de decisiones, dentro de su lugar).
