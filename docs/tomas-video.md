# Tomas y corte guía del video

> **Versión anterior (18-dic).** El video de la entrega ya es otro, grabado con el diseño nuevo; este corte y sus archivos no se suben.

Todo se genera solo desde el sitio en producción. Los archivos quedan en `video/`, que **no** se sube al repo ni a Vercel.

## Qué hay en `video/`
| Archivo | Qué es |
|---|---|
| `mou-memory-final-en.mp4` | Versión anterior del video (4:11): narración en inglés con voz neuronal (en-US-AndrewNeural), subtítulos sincronizados con la voz y el volumen a −16 LUFS, el estándar de YouTube. Es el respaldo si no alcanzas a grabar tu voz. |
| `narracion-en.m4a` | Solo la narración, por si quieres usarla en otro editor. |
| `maqueta-sin-voz-en.mp4` | El mismo corte sin audio, para que grabes tu voz encima leyendo los subtítulos. |
| `mp4/*.mp4` | Las 9 tomas de pantalla sueltas (1920×1080, 30 fps), para editarlas a tu gusto. |
| `diapositivas/*.png` | Las 11 diapositivas en 1920×1080. |

## Cómo grabar tu voz (la forma más rápida)
1. Abre `video/maqueta-sin-voz-en.mp4` en QuickTime o en tu editor, en pantalla completa.
2. Graba tu voz mientras lo ves y lees el subtítulo que aparece. Cada frase sale justo cuando debes decirla.
3. Junta la voz con el video:
   ```bash
   ffmpeg -i video/maqueta-sin-voz-en.mp4 -i mi-voz.m4a -c:v copy -c:a aac -b:a 192k -shortest video/mou-memory-final.mp4
   ```
4. Si te adelantas o te atrasas, mueve la voz en el editor; los cortes del video no cambian.

## Qué toma va en cada sección del guion
| Sección | Tiempo en el guion | Imagen |
|---|---|---|
| 1. Gancho | 0:00–0:20 | `01-gancho`: portada con $84,500; clic en «With Meko» y cambia a $0 con los hilos |
| 2. El problema | 0:20–0:50 | Diapositivas 2 y 3, luego `02-ataque-lento` (la portada con la franja de 2 horas) |
| 3. Qué es | 0:50–1:25 | Diapositiva 4 (arquitectura) |
| 4a. Ataques fáciles | 1:25–1:50 | `04a-faciles`: reproduce a 4× hasta el #735; las filas de #313 y #719 detenidas en los dos lados |
| 4b. Granja | 1:50–2:15 | `04b-granja`: fila de la granja y decisión #676 |
| 4c. Phishing | 2:15–2:35 | `04c-phishing`: a 1× por el retiro de $45,000; fila «Robo de cuenta» |
| 4d. Ataque lento | 2:35–3:20 | `04d-lento`: decisión #456, «Ver el final», decisión #1653 y su grafo |
| 5. Explicación | 3:20–3:40 | `05-explicacion`: decisión #1653 con «Recordado de Meko» y su traza |
| 6. Semana 2 | 3:40–4:00 | `06-semana2` |
| 7. 200 semillas | 4:00–4:20 | `07-semillas` |
| 8. Meko y números | 4:20–4:45 | Diapositivas de Meko y de $84,500 contra $0 |
| 9. Cierre | 4:45–4:55 | Diapositiva final |

> **Tu voz o la voz neuronal.** Con la narración neuronal el video ya se puede entregar. Si grabas la tuya, suena más auténtico y suele ayudar en el voto del público: graba encima de `maqueta-sin-voz-en.mp4`, que ya tiene el ritmo de la narración (cada sección dura lo que su voz más un respiro, sin silencios largos).

## Volver a generarlo (si cambia el sitio o el guion)
```bash
python3 scripts/grabar-tomas.py                 # graba las tomas desde mou-memory.vercel.app/en (≈3 min)
python3 scripts/narracion.py                    # voz neuronal + subtítulos con el tiempo real de cada palabra (≈1 min)
for f in video/tomas/*.webm; do ffmpeg -y -i "$f" -c:v libx264 -crf 18 -pix_fmt yuv420p -r 30 "video/mp4/$(basename "$f" .webm).mp4"; done
python3 scripts/maqueta.py en                   # arma el corte y, si hay narración, el video final con voz (≈5 min)
```
Para regrabar una sola escena: `python3 scripts/grabar-tomas.py granja`.
