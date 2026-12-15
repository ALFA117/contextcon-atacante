"""Arma el corte guía del video: tomas y diapositivas en los tiempos del guion, con subtítulos quemados.

Uso:  python3 scripts/maqueta.py [en|es]      (por defecto en)
Necesita: video/mp4/*.mp4 (scripts/grabar-tomas.py), video/diapositivas/*.png y docs/subtitulos-<lang>.srt.
Salida: video/maqueta-sin-voz-<lang>.mp4 (1920x1080, 30 fps, sin audio).
"""
import os
import re
import shutil
import subprocess
import sys

from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
V = os.path.join(ROOT, "video")
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"
TMP = os.path.join(V, "_maqueta")
FPS = 30

# (tipo, archivo, inicio dentro del clip, duración final). Suma: 275 s = 4:35, igual que el guion.
# (sección, tipo, archivo, inicio dentro del clip, duración con los tiempos del guion: 275 s = 4:35).
LINEA = [
    (1, "toma", "01-gancho", 0, 20),          # Gancho
    (2, "diap", "02-silos", 0, 15),           # El problema
    (2, "diap", "03-slow", 0, 9),
    (2, "toma", "02-ataque-lento", 4, 6),
    (3, "diap", "04-how", 0, 35),             # Qué es
    (4, "toma", "04a-faciles", 5, 25),        # 4a ataques fáciles
    (5, "toma", "04b-granja", 0, 25),         # 4b granja
    (6, "toma", "04c-phishing", 0, 20),       # 4c phishing
    (7, "toma", "04d-lento", 0, 45),          # 4d ataque lento
    (8, "toma", "05-explicacion", 0, 20),     # 5. Explicación
    (9, "toma", "06-semana2", 1, 20),         # 6. Semana 2
    (10, "diap", "07-meko", 0, 13),           # 7. Meko y números
    (10, "diap", "05-money", 0, 12),
    (11, "diap", "10-close", 0, 10),          # 8. Cierre
]
# Si hay narración (scripts/narracion.py), cada sección dura lo que su voz y sus clips se reparten en proporción.
TIEMPOS = os.path.join(V, "narracion-tiempos.json")
if os.path.exists(TIEMPOS):
    import json

    largos = json.load(open(TIEMPOS))["secciones"]
    guion = {}
    for sec, *_, d in LINEA:
        guion[sec] = guion.get(sec, 0) + d
    LINEA = [(sec, t, n, ini, round(d * largos[sec - 1] / guion[sec], 3)) for sec, t, n, ini, d in LINEA]
LINEA = [x[1:] for x in LINEA]


def run(*a):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)


def dur(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]))


def segmento(i, tipo, nombre, ini, objetivo):
    out = os.path.join(TMP, f"seg{i:02}.mp4")
    enc = ["-an", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS)]
    if tipo == "diap":
        n = round(objetivo * FPS)
        # Acercamiento lento (2 % a 5 %), escalado al doble para que no tiemble.
        zoom = f"scale=3840:2160,zoompan=z='1+0.05*on/{n}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s=1920x1080:fps={FPS}"
        run("-loop", "1", "-t", str(objetivo), "-i", os.path.join(V, "diapositivas", f"{nombre}.png"), "-vf", zoom, "-t", str(objetivo), *enc, out)
        return out
    src = os.path.join(V, "mp4", f"{nombre}.mp4")
    disp = dur(src) - ini
    if disp > objetivo:  # más largo: se acelera un poco (máximo 1.35x) y lo que sobre se corta
        f = min(disp / objetivo, 1.45)
        vf = f"setpts=PTS/{f:.4f}"
    else:  # más corto: se congela el último cuadro
        vf = f"tpad=stop_mode=clone:stop_duration={objetivo - disp + 0.5:.2f}"
    run("-ss", str(ini), "-i", src, "-vf", f"{vf},fps={FPS}", "-t", str(objetivo), *enc, out)
    return out


def leer_srt(path):
    def ts(x):
        h, m, s = x.replace(",", ".").split(":")
        return int(h) * 3600 + int(m) * 60 + float(s)

    subs = []
    for b in open(path, encoding="utf-8").read().strip().split("\n\n"):
        lines = b.strip().splitlines()
        a, z = lines[1].split(" --> ")
        subs.append((ts(a), ts(z), " ".join(lines[2:])))  # el ajuste de línea lo hace el CSS
    return subs


CSS = """
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@600&display=swap');
html,body{margin:0;background:transparent;width:1920px;height:1080px}
.c{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);max-width:1560px;width:max-content;text-align:center;
   font:600 38px/1.25 Inter,Arial,sans-serif;color:#111;background:#FFFDF5;border:4px solid #111;border-radius:6px;
   box-shadow:8px 8px 0 0 #111;padding:10px 26px;text-wrap:balance}
"""


def subtitulos(total):
    subs = leer_srt(os.path.join(ROOT, "docs", f"subtitulos-{LANG}.srt"))
    d = os.path.join(TMP, "subs")
    os.makedirs(d, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1920, "height": 1080})
        pg.set_content(f"<style>{CSS}</style><div class=c></div>", wait_until="networkidle")
        pg.evaluate("document.fonts.ready")
        pg.evaluate("document.querySelector('.c').style.display='none'")
        pg.screenshot(path=os.path.join(d, "vacio.png"), omit_background=True)
        pg.evaluate("document.querySelector('.c').style.display='block'")
        for i, (_, _, txt) in enumerate(subs):
            pg.evaluate("t => document.querySelector('.c').textContent = t", txt)
            pg.screenshot(path=os.path.join(d, f"s{i:03}.png"), omit_background=True)
        b.close()
    # Lista para el demuxer concat: cada imagen dura lo que su subtítulo; los huecos, imagen vacía.
    lst, t = [], 0.0
    for i, (a, z, _) in enumerate(subs):
        if a > t:
            lst += [f"file '{d}/vacio.png'", f"duration {a - t:.3f}"]
        lst += [f"file '{d}/s{i:03}.png'", f"duration {z - a:.3f}"]
        t = z
    lst += [f"file '{d}/vacio.png'", f"duration {max(total - t, 0.1):.3f}", f"file '{d}/vacio.png'"]
    lp = os.path.join(TMP, "subs.txt")
    open(lp, "w").write("\n".join(lst))
    out = os.path.join(TMP, "subs.mov")
    run("-f", "concat", "-safe", "0", "-i", lp, "-vf", f"fps={FPS},format=rgba", "-c:v", "png", out)
    return out


def main():
    shutil.rmtree(TMP, ignore_errors=True)
    os.makedirs(TMP)
    segs = [segmento(i, *x) for i, x in enumerate(LINEA)]
    total = sum(x[3] for x in LINEA)
    lp = os.path.join(TMP, "segs.txt")
    open(lp, "w").write("\n".join(f"file '{s}'" for s in segs))
    base = os.path.join(TMP, "base.mp4")
    run("-f", "concat", "-safe", "0", "-i", lp, "-c", "copy", base)
    subs = subtitulos(total)
    out = os.path.join(V, f"maqueta-sin-voz-{LANG}.mp4")
    run("-i", base, "-i", subs, "-filter_complex", "[0:v][1:v]overlay=0:0:shortest=1[v]", "-map", "[v]",
        "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-t", str(total), out)
    voz = os.path.join(V, f"narracion-{LANG}.m4a")
    if os.path.exists(voz) and os.path.exists(TIEMPOS):
        final = os.path.join(V, f"mou-memory-final-{LANG}.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-i", voz, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                        "-shortest", "-movflags", "+faststart", final], check=True)
        print(f"✓ {final}  ({dur(final):.1f} s, con voz)")
    shutil.rmtree(TMP, ignore_errors=True)
    print(f"✓ {out}  ({dur(out):.1f} s)")


if __name__ == "__main__":
    main()
