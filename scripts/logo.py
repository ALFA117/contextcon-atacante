"""Dibuja el mono de Mou Memory y escribe todos los archivos de la marca.

Uso:  python3 scripts/logo.py   (el nombre necesita fontTools: pip install fonttools)
Retícula de 128: se dibuja la mitad izquierda con curvas exactas y se refleja en x = 64; solo el copete va peinado a un lado.
Hay dos versiones: la completa, con mechones y chapas grabadas, y la chica, con ojos más grandes y sin grabado, para la
pestaña del navegador.
src/app/favicon.ico es icon.svg pasado a 16, 32 y 48 px.
Escribe src/components/logo-paths.ts, src/app/icon.svg y docs/marca/*.svg.
"""
import json
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

import math
import re
f=lambda v:(f"{v:.1f}").rstrip('0').rstrip('.')
def mir(d): # refleja un trazo absoluto (M, C, L, Z) en x=64
    out=[];
    for t in re.findall(r'[MCLZ]|-?[\d.]+',d): out.append(t)
    r=[];i=0
    for t in out:
        if t in 'MCLZ': r.append(t); i=0
        else: r.append(f(128-float(t)) if i%2==0 else t); i+=1
    return ' '.join(r)
def cierra(half): # mitad izquierda abierta que empieza y acaba en x=64 -> figura completa
    toks=re.findall(r'[MCL]|-?[\d.]+',half); segs=[];i=0;cur=None
    while i<len(toks):
        c=toks[i]; i+=1
        n={'M':2,'L':2,'C':6}[c]
        while i<len(toks) and toks[i] not in 'MCL':
            v=list(map(float,toks[i:i+n])); i+=n
            if c=='M': cur=v
            else: segs.append((c,cur,v)); cur=v[-2:]
    d=half.strip()
    for c,a,v in reversed(segs):
        if c=='L': d+=f" L{f(128-a[0])} {f(a[1])}"
        else: d+=f" C{f(128-v[2])} {f(v[3])} {f(128-v[0])} {f(v[1])} {f(128-a[0])} {f(a[1])}"
    return d+" Z"
def hoja(p0,c1,c2,p3,w,w2=None): # mechón: dos curvas que nacen y mueren en punta
    w2=w if w2 is None else w2; dx,dy=p3[0]-p0[0],p3[1]-p0[1]; L=math.hypot(dx,dy); nx,ny=-dy/L,dx/L; k=2/3
    P=lambda q,s:f"{f(q[0]+nx*s*k)} {f(q[1]+ny*s*k)}"
    return f"M{f(p0[0])} {f(p0[1])}C{P(c1,w)} {P(c2,w2)} {f(p3[0])} {f(p3[1])}C{P(c2,-w2)} {P(c1,-w)} {f(p0[0])} {f(p0[1])}Z"
par=lambda L:' '.join(d+' '+mir(d) for d in L)
c=lambda x,y,r,q=None:f"M{f(x-r)} {f(y)}a{f(r)} {f(q or r)} 0 1 0 {f(2*r)} 0a{f(r)} {f(q or r)} 0 1 0 {f(-2*r)} 0Z"
dos=lambda x,y,r,q=None:c(x,y,r,q)+c(128-x,y,r,q)
# pelo: la cabeza redonda, más ancha que alta, con el copete peinado a la derecha
CABEZA=cierra("M64 15 C38 15 15.5 33 15.5 63 C15.5 92 35 112.5 64 112.5")
COPETE="M54 19 C51 13.5 53 7.5 59.5 5 C57.8 8.4 58.4 10.8 60.4 12.2 C61 6 66 1.6 74.5 1.8 C70.6 4.4 69.6 7.6 70.8 10.6 C74 7.8 78.4 7.4 82.5 9.2 C78 10.8 76 14 75.5 19 Z"
OREJA=dos(15.8,66,14.6)
OIDO=dos(14.6,66.4,8.8)
PLIEGUE=par([hoja((8.2,62.5),(10.6,57.6),(16.6,57.2),(20.6,61),1.2,1.4)])
MECHAS=par([hoja((57,20),(43,20.5),(27,32),(22.6,52),1.3,2.7),hoja((59.5,23.5),(48,24),(36,31),(29.6,43.5),1.1,2.5),hoja((61.5,28),(55,27.5),(49,29.5),(43.5,33.6),.8,1.4),hoja((20.8,57),(19.4,68),(21.4,79),(27.4,88.5),1.1,1.9),hoja((27.4,64),(26.6,71.5),(26.4,77),(28.4,84),.7,1.3),hoja((33,96),(39,103.5),(48,107.6),(58,108.6),.9,1.7)])
MECHITA=hoja((61.5,17),(61.5,12),(64.5,7.5),(69,5.2),.7,1.0)
CARA=cierra("M64 49 C61.6 39.6 53.6 35 45 36.2 C35 37.7 29.6 46.6 30 57.4 C30.2 64.4 34 68 32.8 73 C31.2 77.4 29.4 80.6 30.2 86 C32.4 97.6 46.4 103.6 64 103.6")
SOMBRA=cierra("M64 97.4 C48 97.4 35 92.6 30.2 84.4 C30.1 85 30.1 85.5 30.2 86 C32.4 97.6 46.4 103.6 64 103.6")
OJOS=dos(46.6,66,7.4,9)
BRILLO=c(44.2,62,2.4)+c(79,62,2.4)+c(49.4,70,1.1)+c(84.2,70,1.1)
CEJA=par([hoja((40.6,51.6),(43,48.4),(48.4,47.8),(52,50.2),1.0,1.1)])
NARIZ="M64 80.6 C61.8 80.6 59 78.8 59 76.9 C59 75.4 61.2 74.8 64 74.8 C66.8 74.8 69 75.4 69 76.9 C69 78.8 66.2 80.6 64 80.6 Z"
BOCA="M51.6 85.4 C55 90.2 59.4 92 64 92 C68.6 92 73 90.2 76.4 85.4 C73.6 88.4 69 89.6 64 89.6 C59 89.6 54.4 88.4 51.6 85.4 Z"
CHAPA=par([hoja((34.8,79.4),(36.4,81),(37,83.2),(36.6,85.8),.7),hoja((38.6,78.8),(40.3,80.6),(41,83),(40.6,85.8),.7),hoja((42.4,79),(43.8,80.6),(44.3,82.6),(43.9,85),.7)])
FULL=[[OREJA,"hair"],[OIDO,"cheek"],[PLIEGUE,"line"],[CABEZA,"hair"],[COPETE,"hair"],[MECHAS,"strand"],[MECHITA,"strand"],[CARA,"face"],[SOMBRA,"cheek"],[CHAPA,"line"],[OJOS,"line"],[BRILLO,"face"],[CEJA,"line"],[NARIZ,"line"],[BOCA,"line"]]
OJOS_CH=dos(45.5,64.5,8.6,10.6); BOCA_CH="M49 84 C53 91.4 58.6 94.4 64 94.4 C69.4 94.4 75 91.4 79 84 C74.6 88.4 69.4 89.8 64 89.8 C58.6 89.8 53.4 88.4 49 84 Z"
SMALL=[[OREJA,"hair"],[OIDO,"cheek"],[CABEZA,"hair"],[COPETE,"hair"],[CARA,"face"],[OJOS_CH,"line"],[c(42.8,60,3)+c(79.8,60,3),"face"],[NARIZ,"line"],[BOCA_CH,"line"]]
LIGHT = {"hair": "#15170f", "strand": "#b3d334", "cheek": "#b3d334", "face": "#d6f25c", "line": "#15170f"}
DARK = {**LIGHT, "hair": "#7c961f", "strand": "#15170f"}
TILE = {**LIGHT, "face": "#f1f8c8"}  # sobre la placa lima, la cara se aclara para no perderse


def layers(shape, c):
    return "".join(f'<path d="{d}" fill="{c[k]}"/>' for d, k in shape)


# La red: los agentes son los nodos, los hilos son la memoria y el nodo rojo es el atacante que ya no se escapa.
NODES = [(64, -13), (38, -9), (90, -9), (15, 5), (113, 5), (-4, 28), (132, 28)]
LINKS = [(0, 1), (0, 2), (1, 3), (2, 4), (3, 5), (4, 6)]


def net(thread, node):
    s = "".join(f'<path d="M{NODES[a][0]} {NODES[a][1]}L{NODES[b][0]} {NODES[b][1]}" stroke="{thread}" stroke-width="2.4"/>' for a, b in LINKS)
    s += "".join(f'<path d="M{x} {y}L{f(64 + (x - 64) * 0.2)} {f(44 + (y - 44) * 0.2)}" stroke="{thread}" stroke-width="2.4"/>' for x, y in NODES)
    return s + "".join(f'<circle cx="{x}" cy="{y}" r="{6 if i == 4 else 4.6}" fill="{"#d8281a" if i == 4 else node}"/>' for i, (x, y) in enumerate(NODES))


ROOT = Path(__file__).resolve().parent.parent


def word():
    """Los trazos de «Mou Memory» y un punto dentro de cada «o»: los dos ojos que vigilan."""
    x, parts, dots = 0, [], []
    for text, weight in (("Mou", 700), ("Memory", 500)):
        font = TTFont(ROOT / f"src/assets/schibsted-grotesk-{weight}.ttf")
        glyphs, cmap, k, d = font.getGlyphSet(), font.getBestCmap(), 1000 / font["head"].unitsPerEm, ""
        for ch in text:
            name = cmap[ord(ch)]
            pen, box = SVGPathPen(glyphs, ntos=lambda v: f"{v:.0f}"), BoundsPen(glyphs)
            glyphs[name].draw(TransformPen(pen, (k, 0, 0, -k, x, 0)))
            glyphs[name].draw(box)
            d += pen.getCommands()
            if ch == "o":
                x0, y0, x1, y1 = (v * k for v in box.bounds)
                dots.append([round(x + (x0 + x1) / 2), round(-(y0 + y1) / 2), round((x1 - x0) * (0.13 if weight == 700 else 0.19))])
            x += glyphs[name].width * k - 32
        parts.append(d)
        x += 190 if weight == 700 else 0
    return {"mou": parts[0], "memory": parts[1], "dots": dots, "width": round(x + 32)}


if __name__ == "__main__":
    W = word()
    (ROOT / "src/components/logo-paths.ts").write_text(
        "/* Lo escribe scripts/logo.py: no se edita a mano. Cada capa es [trazo, color]. */\n"
        'export type Ink = "hair" | "strand" | "cheek" | "face" | "line";\n'
        "export type Layer = readonly [d: string, ink: Ink];\n"
        f"export const MARK_FULL: readonly Layer[] = {json.dumps(FULL)};\n"
        f"export const WORD = {json.dumps(W)};\n"
    )
    svg = lambda box, inner: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">{inner}</svg>\n'
    tile = lambda shape: f'<rect width="128" height="128" rx="30" fill="#d6f25c"/><g transform="translate(5.1 5.4) scale(.92)">{layers(shape, TILE)}</g>'
    (ROOT / "src/app/icon.svg").write_text(svg("0 0 128 128", tile(SMALL)))
    out = ROOT / "docs/marca"
    for name, c, thread, node in (("", LIGHT, "#8fae1f", "#15170f"), ("-claro", DARK, "#b3d334", "#f1f3e6")):
        (out / f"orangutan{name}.svg").write_text(svg("0 0 128 128", layers(FULL, c)))
        (out / f"orangutan-red{name}.svg").write_text(svg("-14 -24 156 156", net(thread, node) + layers(FULL, c)))
        dots = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{thread}"/>' for x, y, r in W["dots"])
        name_svg = f'<g transform="translate(150 90) scale(.075)"><path d="{W["mou"]}{W["memory"]}" fill="{node}"/>{dots}</g>'
        (out / f"logo{name}.svg").write_text(svg(f"0 0 {round(156 + W['width'] * 0.075)} 128", layers(FULL, c) + name_svg))
