# Notas de diseño

## DESIGN_NOTES (bento + brutalismo, 14-dic-2026)
La versión oscura con fondo 3D se veía genérica. Ahora es una sola página en retícula bento, con estilo brutalista (UI/UX Pro Max: `neubrutalism`).

**Paleta: cada color significa una sola cosa**
| Color | Hex | Significado |
|---|---|---|
| Crema | `#FFFDF5` | Fondo |
| Casi negro | `#111111` | Texto, bordes, sombras duras y el bloque del resultado |
| Amarillo | `#FFD23F` | Acción principal (Reproducir, aviso final) |
| Verde | `#06D6A0` | Memoria compartida y ataque frenado a tiempo (es el color de marca que se conservó) |
| Rosa | `#FF5DA2` | Atacante y dinero robado |
| Naranja | `#FF8A1F` | Alerta |
| Azul | `#3A86FF` | Información y navegación (enlace al código, etiquetas) |

Sobre cualquier acento el texto es negro: el contraste mínimo es 5.4:1 (azul) y el máximo 13:1 (amarillo), calculado con la fórmula WCAG. El gris secundario `#454545` solo va sobre crema y tonos suaves (≥ 7.3:1). Ningún estado depende solo del color: todos llevan ícono y texto, y el atacante se marca además con un rombo.

**Sistema:** bordes de 3 px, radio único de 6 px, sombras duras de 3, 5 y 8 px (sin desenfoque, más chicas en celular). Tipografías: Archivo 900 en mayúsculas para títulos, Inter para el cuerpo y JetBrains Mono para montos y eventos. Sin gradientes, sin fondo 3D y sin glassmorphism; el único patrón es el de puntos del bloque de la ilustración.

**Retícula bento (6 columnas en escritorio, 2 en tableta, 1 en celular)**
| Bloque | Tamaño | Qué cuenta |
|---|---|---|
| Título «Recuerda al atacante» | 4×1 | Qué es, en una frase |
| Resultado ($84,500 contra $0) | 2×1, negro | El dato más importante |
| Reproductor | 6×1 | La acción principal: Reproducir y Ver el final |
| Agentes solos / Memoria en Meko | 3×1 cada uno | Lo que pasa en cada lado |
| Ataque por ataque | 4×1 | Estado de los 5 ataques |
| Ilustración del ataque lento | 2×1 | Por qué cuesta detectarlo (SVG propio) |
| Decisiones | 3×1 | La explicación de cada bloqueo |
| Grafo de memoria | 3×1 | Qué conecta Meko |

**Recorrido para ver el resultado**
- Antes (6 pasos): leer el hero → clic en «Ver la repetición» → esperar unos 40 s → bajar a ataques → bajar a decisiones → clic en un chip.
- Ahora (1 paso): clic en **«Ver el final»**. El resultado ya se ve sin clics en el bloque negro de arriba, y la última decisión se abre sola. Reproducir sigue disponible para verlo en vivo.

## Prueba de 2 minutos en el celular
1. Abre https://mou-memory.vercel.app: arriba se lee «RECUERDA AL ATACANTE.» y debajo el bloque negro con $84,500 contra $0.
2. Toca **Ver el final**: «Robado» queda en $84,500 en «Agentes solos» y en $0 en «Memoria en Meko», y sale el aviso amarillo.
3. Toca **Reproducir**: el botón se hunde al presionarlo y la línea de tiempo avanza.
4. Arrastra el dedo sobre la línea de tiempo: el evento cambia.
5. Baja a «Ataque por ataque»: cada ataque dice con insignia rosa, verde o naranja qué pasó en cada lado.
6. En «Decisiones» toca otro chip: la explicación cambia.
7. Nada debe obligarte a deslizar la página a los lados (solo el grafo, dentro de su bloque).
