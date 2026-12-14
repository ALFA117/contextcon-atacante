"""Narración de respaldo en inglés (voz neuronal) sincronizada con el guion, y subtítulos con el tiempo real de la voz.

Uso:  python3 scripts/narracion.py [voz]      (por defecto en-US-AndrewNeural)
Lee:  docs/guion-video.md (líneas «EN:» y «ES:» de cada sección con su tiempo).
Deja: video/narracion-en.m4a, video/narracion-tiempos.json (largo de cada sección) y reescribe docs/subtitulos-en.srt y docs/subtitulos-es.srt.
Si grabas tu propia voz, no hace falta: usa tu audio con video/maqueta-sin-voz-en.mp4.
"""
import asyncio
import os
import re
import subprocess
import sys
import time

import edge_tts

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
VOZ = sys.argv[1] if len(sys.argv) > 1 else "en-US-AndrewNeural"
TMP = os.path.join(ROOT, "video", "_voz")
LEAD = 0.5  # respiro antes de que hable cada sección
TAIL = 1.1  # respiro después, antes del siguiente corte
FIN = 2.0  # cola extra al final del video


def secciones():
    s = open(os.path.join(ROOT, "docs", "guion-video.md"), encoding="utf-8").read()
    t = lambda x: int(x.split(":")[0]) * 60 + int(x.split(":")[1])
    heads = [(m.start(), t(m.group(1)), t(m.group(2))) for m in re.finditer(r"^#{2,3} [^\n]*?· (\d:\d\d) – (\d:\d\d)", s, re.M)]
    out = []
    for i, (pos, a, b) in enumerate(heads):
        body = s[pos : heads[i + 1][0] if i + 1 < len(heads) else len(s)]
        en = re.findall(r"^> \*\*EN:\*\* (.+)$", body, re.M)
        es = re.findall(r"^> \*ES: (.+)\*$", body, re.M)
        if en:
            out.append((a, b, en[0], es[0]))
    return out


async def sintetizar(texto, mp3):
    com = edge_tts.Communicate(texto, VOZ, boundary="WordBoundary")
    palabras = []
    with open(mp3, "wb") as f:
        async for ch in com.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                palabras.append((ch["offset"] / 1e7, (ch["offset"] + ch["duration"]) / 1e7, ch["text"]))
    return palabras


def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]))


def trozos(texto, maxc=70):
    """Parte un texto en subtítulos cortos, cortando en puntuación cuando se puede."""
    out = []
    for frase in re.split(r"(?<=[.!?:;])\s+", texto.strip()):
        cur = ""
        for w in frase.split():
            if cur and len(cur) + 1 + len(w) > maxc:
                out.append(cur)
                cur = w
            else:
                cur = f"{cur} {w}".strip()
        if cur:
            out.append(cur)
    # Evita colas de una o dos palabras uniéndolas al anterior si cabe.
    i = 1
    while i < len(out):
        if len(out[i].split()) <= 2 and len(out[i - 1]) + len(out[i]) < maxc + 14:
            out[i - 1] += " " + out.pop(i)
        else:
            i += 1
    return out


def fmt(x):
    ms = int(round(x * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def srt(items):
    return "\n".join(f"{i + 1}\n{fmt(a)} --> {fmt(b)}\n{t}\n" for i, (a, b, t) in enumerate(items))


def main():
    os.makedirs(TMP, exist_ok=True)
    subs_en, subs_es, pistas, largos = [], [], [], []
    cur = 0.0  # inicio de la sección en la línea de tiempo compacta
    secs = secciones()
    for n, (a0, b0, en, es) in enumerate(secs):
        mp3 = os.path.join(TMP, f"s{n:02}.mp3")
        for intento in range(6):  # el servicio de voz a veces no responde: se reintenta con espera
            try:
                pal = asyncio.run(sintetizar(en, mp3))
                break
            except edge_tts.exceptions.NoAudioReceived:
                time.sleep(2 + intento * 2)
        else:
            sys.exit(f"La voz no respondió en la sección {n + 1}; vuelve a correr el script.")
        d = dur(mp3)
        tempo = 1.0
        largo = LEAD + d + TAIL + (FIN if n == len(secs) - 1 else 0)
        a, b = cur, cur + largo
        largos.append(round(largo, 3))
        print(f"sección {n + 1}: guion {b0 - a0:>3}s → {largo:5.1f}s (voz {d:4.1f}s)")
        cur = b
        wav = os.path.join(TMP, f"s{n:02}.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp3, "-af", f"atempo={tempo:.4f}", "-ar", "48000", "-ac", "1", wav], check=True)
        t0 = a + LEAD
        pistas.append((wav, t0))
        # Subtítulos en inglés con los tiempos reales de las palabras.
        words = [(t0 + s / tempo, t0 + e / tempo, w) for s, e, w in pal]
        # Alineación por letras: la voz puede partir «eighty-four» en dos marcas, así que no se cuentan palabras.
        norm = lambda x: re.sub(r"[^a-z0-9]", "", x.lower())
        k = 0
        for trozo in trozos(en):
            meta, acc, grupo = len(norm(trozo)), 0, []
            while k < len(words) and acc < meta:
                acc += len(norm(words[k][2]))
                grupo.append(words[k])
                k += 1
            if grupo:
                subs_en.append((grupo[0][0], grupo[-1][1] + 0.25, trozo))
        # En español no hay tiempos por palabra: se reparten en el tramo que dura la voz, según su largo.
        ini, fin = (words[0][0], words[-1][1] + 0.25) if words else (t0, b - 0.3)
        tr = trozos(es)
        tot = sum(len(x) for x in tr)
        c = ini
        for x in tr:
            dd = (fin - ini) * len(x) / tot
            subs_es.append((c, c + dd - 0.05, x))
            c += dd
    # Evita que un subtítulo se encime con el siguiente.
    for subs in (subs_en, subs_es):
        for i in range(len(subs) - 1):
            a, b, t = subs[i]
            subs[i] = (a, min(b, subs[i + 1][0] - 0.04), t)
    open(os.path.join(ROOT, "docs", "subtitulos-en.srt"), "w", encoding="utf-8").write(srt(subs_en))
    open(os.path.join(ROOT, "docs", "subtitulos-es.srt"), "w", encoding="utf-8").write(srt(subs_es))
    TOTAL = cur
    import json
    json.dump({"voz": VOZ, "secciones": largos, "total": round(TOTAL, 3)}, open(os.path.join(ROOT, "video", "narracion-tiempos.json"), "w"), indent=1)
    # Mezcla: cada sección en su lugar, sobre silencio, con volumen normalizado.
    args = ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-t", str(TOTAL), "-i", "anullsrc=r=48000:cl=mono"]
    filt = []
    for i, (wav, t0) in enumerate(pistas):
        args += ["-i", wav]
        ms = int(t0 * 1000)
        filt.append(f"[{i + 1}:a]adelay={ms}|{ms}[a{i}]")
    mix = "".join(f"[a{i}]" for i in range(len(pistas)))
    filt.append(f"[0:a]{mix}amix=inputs={len(pistas) + 1}:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[out]")
    out = os.path.join(ROOT, "video", "narracion-en.m4a")
    args += ["-filter_complex", ";".join(filt), "-map", "[out]", "-t", str(TOTAL), "-ar", "48000", "-c:a", "aac", "-b:a", "192k", out]
    subprocess.run(args, check=True)
    print(f"✓ {out} ({dur(out):.1f} s) · {len(subs_en)} subtítulos EN · {len(subs_es)} ES · voz {VOZ}")


if __name__ == "__main__":
    main()
