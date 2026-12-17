# Notas de diseño

## DESIGN_NOTES (tercera versión, 16-dic-2026)
Las versiones anteriores (bento y brutalista) gritaban: bordes gruesos, colores en todas partes y todo en negritas. Nada se leía primero y la página no tenía logo. Esta versión busca lo contrario: **que se entienda en una pasada y que dé confianza.**

**Logo.** Una «m» de dos arcos que comparten la pierna de en medio: dos agentes, una memoria. El punto rojo que cierra la letra es el atacante identificado. Vive en `src/components/logo.tsx` y se lee desde 16 px.

**Jerarquía de letra.** Una sola familia, Schibsted Grotesk:

| Nivel | Tamaño en escritorio | Uso |
|---|---|---|
| Título de portada | 53 px | Uno por página |
| Título de sección | 40 px | Uno por sección |
| Cifra principal | 56 px | Dinero robado y resultados |
| Subtítulo | 20 px | Nombres de ataques y paneles |
| Texto | 17 px | Explicaciones |
| Detalle | 15 px | Notas y leyendas, en gris |

**Jerarquía de botones.** Tres niveles: verde sólido (la acción principal, uno por zona), contorno (la alternativa) y solo texto (lo secundario). Los interruptores son grises para no competir con los botones.

**Colores con un solo significado.** Verde `#0A6B4F` = memoria compartida y ataque detenido; rojo `#B92B27` = atacante y dinero robado; ámbar `#875000` = alerta. Lo demás es neutro: tinta `#14201B`, gris `#4B5A53`, superficie `#F3F6F4`, línea `#D9E0DC`. Todo el texto pasa 4.5:1 y cada estado lleva ícono y palabra, no solo color.

**Los hilos de la portada no hacen trampa:** salen de las señales guardadas en memoria y de los bloqueos de los agentes, no de la respuesta correcta. Solo el rojo usa la respuesta correcta.

**Movimiento:** solo la portada se mueve sola, y se detiene. Con «reducir movimiento» aparece el resultado de inmediato.

## Prueba de 2 minutos en el celular
1. Abre https://mou-memory.vercel.app: la portada empieza con $84,500 en rojo y a los 7 segundos cambia a $0 en verde.
2. Toca **Agentes solos** y arrastra el dedo sobre los puntos: la franja de 2 horas te sigue.
3. Toca **Ver el final**: los dos tableros muestran las cuentas robadas (rojo) y bloqueadas a tiempo (verde).
4. Toca **Repetir** y arrastra la línea de tiempo: las cuentas cambian.
5. En «Cada bloqueo trae su explicación» elige otra decisión y abre «Ver la traza guardada en Meko».
6. Nada debe obligarte a deslizar la página a los lados (solo la fila de decisiones, dentro de su lugar).
