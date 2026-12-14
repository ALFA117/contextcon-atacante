# Tomas y corte guía del video

Todo se genera solo desde el sitio en producción. Los archivos quedan en `video/`, que **no** se sube al repo ni a Vercel.

## Qué hay en `video/`
| Archivo | Qué es |
|---|---|
| `maqueta-sin-voz-en.mp4` | **Corte guía de 4:15**: tomas y diapositivas en los tiempos exactos del guion, con los subtítulos en inglés quemados. Sin audio. |
| `mp4/*.mp4` | Las 7 tomas de pantalla sueltas (1920×1080, 30 fps), para editarlas a tu gusto. |
| `diapositivas/*.png` | Las 10 diapositivas en 1920×1080. |

## Cómo grabar tu voz (la forma más rápida)
1. Abre `video/maqueta-sin-voz-en.mp4` en QuickTime o en tu editor, en pantalla completa.
2. Graba tu voz mientras lo ves y lees el subtítulo que aparece. Cada frase sale justo cuando debes decirla.
3. Junta la voz con el video:
   ```bash
   ffmpeg -i video/maqueta-sin-voz-en.mp4 -i mi-voz.m4a -c:v copy -c:a aac -b:a 192k -shortest video/mou-memory-final.mp4
   ```
4. Si te adelantas o te atrasas, mueve la voz en el editor; los cortes del video no cambian.

## Qué toma va en cada sección del guion
| Sección | Tiempo | Imagen |
|---|---|---|
| 1. Gancho | 0:00–0:20 | `01-gancho`: portada con $84,500 contra $0 |
| 2. El problema | 0:20–0:50 | Diapositivas 2 y 3, luego `02-ataque-lento` (la ilustración) |
| 3. Qué es | 0:50–1:25 | Diapositiva 4 (arquitectura) |
| 4a. Ataques fáciles | 1:25–1:50 | `04a-faciles`: reproduce a 4× hasta el #735; las dos insignias de #313 y #719 en verde |
| 4b. Granja | 1:50–2:15 | `04b-granja`: destello rosa en los solos, fila de la granja, chip #676 |
| 4c. Phishing | 2:15–2:35 | `04c-phishing`: a 1× por el retiro de $45,000; fila «Robo de cuenta» |
| 4d. Ataque lento | 2:35–3:20 | `04d-lento`: chip #456, grafo, «Ver el final», chip #1653, fila «Ataque lento» |
| 5. Explicación | 3:20–3:40 | `05-explicacion`: tarjeta de #1653 con «recordado de Meko» |
| 6. Meko y números | 3:40–4:05 | Diapositivas 7 y 5 |
| 7. Cierre | 4:05–4:15 | Diapositiva 10 |

## Volver a generarlo (si cambia el sitio o el guion)
```bash
python3 scripts/grabar-tomas.py                 # graba las tomas desde mou-memory.vercel.app (≈3 min)
for f in video/tomas/*.webm; do ffmpeg -y -i "$f" -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 "video/mp4/$(basename "$f" .webm).mp4"; done
python3 scripts/maqueta.py en                   # arma el corte guía (≈5 min); «es» para subtítulos en español
```
Para regrabar una sola escena: `python3 scripts/grabar-tomas.py granja`.
