# Plan para seguir construyendo Mou Memory

Entrega en HackerEarth: **17 de enero de 2027, 11:30 a. m. (CDMX)**. Meta: enviar el **16 de enero**.
Ojo con el calendario: Stellar Hacks (Leash Orbit Mou) cierra el **29 de diciembre a las 14:00**, así que lo de abajo conviene hacerlo antes del 23 de diciembre o a partir del 30.

## 1. Para poder entregar (solo tú puedes hacerlo)
| Qué | Cómo | Tiempo |
|---|---|---|
| Subir el video a YouTube como «no listado» | El grabado con el diseño nuevo, con sus subtítulos en inglés (no `video/mou-memory-final-en.mp4`, que muestra el sitio anterior) | 10 min |
| Poner la vista previa del repositorio | GitHub → Settings → General → Social preview → sube `docs/marca/github-preview.png` | 2 min |
| Abrir sesión en HackerEarth | En el navegador del panel; yo lleno el formulario con `docs/entrega-hackerearth.md` y tú pulsas «Publish» | 20 min |
| (Opcional) Grabar tu voz | Encima de `video/maqueta-sin-voz-en.mp4`, leyendo los subtítulos | 30 min |

## 2. Limpieza del repositorio (necesito tu visto bueno, porque borra archivos)
- `w1920.png` en la raíz: captura vieja que nada usa.
- `docs/capturas/antes-*`, `bento-*` y `despues-*`: capturas de diseños descartados. Las actuales son `portada-es.png` y `portada-en.png`.
- `src/assets/archivo-expanded-black.ttf`: letra del diseño anterior; ya no se carga.

## 3. Mejoras del producto, en orden de impacto para el jurado
1. **(Hecho 17-dic) Elegir la corrida en la repetición.** Ahora solo se ve la semilla 42. Las semillas 7 y 1337 ya están grabadas en Meko (`results/`); con un selector, el jurado comprueba que el resultado no es de una sola corrida. *Medio día.*
2. **(Hecho 18-dic) Pruebas de punta a punta en CI.** Playwright que pulse «Reproducir», «Ver el final» y abra una decisión en escritorio y celular, más una revisión automática de accesibilidad (axe). Evita que un cambio rompa la demo justo antes de entregar. *Medio día.*
3. **(Hecho 18-dic: 100 en las cuatro, celular y escritorio) Medir rendimiento.** Lighthouse en la portada y en `/en` con meta de 90 o más en las cuatro categorías; anotar el resultado en el README. *2 horas.*
4. **(Hecho 18-dic: /como-funciona y /en/how-it-works) Página «Cómo funciona» para quien llega sin contexto.** Un recorrido de 4 pasos con el diagrama del README, para quien no ve el video. *Medio día.*
5. **(Hecho 18-dic) Modo oscuro opcional,** respetando la preferencia del sistema y con la misma paleta (lima sobre negro). Solo si sobra tiempo; no cambia la evaluación. *Medio día.*

## 4. Después del hackathon
- Conectar una fuente real de eventos (por ejemplo, registros de Supabase Auth) en lugar de los datos sintéticos.
- Medir el costo por decisión con más clientes y publicar la tabla.
- Pasar las reglas a un archivo de configuración para que otro equipo las ajuste sin tocar código.

## Reglas que siguen vigentes
- Solo la cuenta **ALFA117** en GitHub y **alfa117s-projects** en Vercel. Sin licencia.
- Quedan ≈295 de 1,000 búsquedas de Meko del plan gratis: no gastarlas en pruebas; la demo usa la corrida grabada.
- Antes de cada commit: buscar llaves de Meko, Groq y Vercel en lo que se va a guardar (ver «Seguridad» en el README).
