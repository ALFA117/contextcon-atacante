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

**Jerarquía de botones.** Tres niveles: negro sólido (la acción principal, uno por zona), contorno (la alternativa) y solo texto (lo secundario). Los interruptores son grises para no competir con los botones.

**Logo.** Un elefante de frente, porque nunca olvida: es la memoria compartida. El punto rojo junto a la trompa es el atacante atrapado. Funciona a 16 px y en el ícono va negro sobre lima.

**Colores con un solo significado.** Negro `#15170F` = marca, botones y lo que la memoria detuvo; lima `#D6F25C` = resaltado de lo que logró la memoria ($0, «Recordado de Meko»); rojo `#C42A1A` = atacante y dinero robado; ámbar `#875000` = alerta. Lo demás es neutro: gris `#51554A`, superficie `#F4F5F1`, línea `#DCDFD5`. Todo el texto pasa 4.5:1 y cada estado lleva ícono y palabra, no solo color.

**Los hilos de la portada no hacen trampa:** salen de las señales guardadas en memoria y de los bloqueos de los agentes, no de la respuesta correcta. Solo el rojo usa la respuesta correcta.

**Movimiento:** solo la portada se mueve sola, y se detiene. Con «reducir movimiento» aparece el resultado de inmediato.

## Prueba de 2 minutos en el celular
1. Abre https://mou-memory.vercel.app: la portada empieza con $84,500 en rojo y a los 7 segundos cambia a $0 resaltado en lima.
2. Toca **Agentes solos** y arrastra el dedo sobre los puntos: la franja de 2 horas te sigue.
3. Toca **Ver el final**: los dos tableros muestran las cuentas robadas (rojo) y bloqueadas a tiempo (negro).
4. Toca **Repetir** y arrastra la línea de tiempo: las cuentas cambian.
5. En «Cada bloqueo trae su explicación» elige otra decisión y abre «Ver la traza guardada en Meko».
6. Nada debe obligarte a deslizar la página a los lados (solo la fila de decisiones, dentro de su lugar).
