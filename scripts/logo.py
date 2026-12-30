"""Dibuja el orangután de Mou Memory con geometría exacta y deja sus trazos en JSON.

Uso:  python3 scripts/logo.py > /tmp/logo.json   (necesita shapely: pip install shapely)
Construcción en una retícula de 32: pelo (cabeza, dos mejillas anchas y un mechón de tres puntas), cara recortada con dos
arcos arriba que forman la «m» de Mou, y ojos entornados con párpado plano. Copia "hair", "face" y "eyes" a MARK_HAIR,
MARK_FACE y MARK_EYES en src/components/logo.tsx, a src/app/icon.svg y a docs/marca/.
"""
import json
import math

from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union


def path(g):
    g = g.simplify(0.012, preserve_topology=True)
    out = ""
    for p in [g] if g.geom_type == "Polygon" else list(g.geoms):
        for ring in [p.exterior, *p.interiors]:
            out += "M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in list(ring.coords)[:-1]) + "Z"
    return out


def ellipse(cx, cy, rx, ry, angle=0):
    return affinity.rotate(affinity.scale(Point(cx, cy).buffer(1, 128), rx, ry), angle, origin=(cx, cy))


def soft(g, r):
    """Une y redondea los rincones hacia adentro."""
    return g.buffer(r, quad_segs=32).buffer(-r, quad_segs=32)


def leaf(x0, y0, x1, y1, w, n=40):
    """Un mechón: ancho en la raíz, con punta y un poco curvo."""
    dx, dy = x1 - x0, y1 - y0
    size = math.hypot(dx, dy)
    nx, ny = -dy / size, dx / size
    left, right = [], []
    for i in range(n + 1):
        t = i / n
        bend = 0.18 * size * math.sin(math.pi * t)
        x, y, k = x0 + dx * t + nx * bend, y0 + dy * t + ny * bend, w * (1 - t**1.6)
        left.append((x + nx * k, y + ny * k))
        right.append((x - nx * k, y - ny * k))
    return Polygon(left + right[::-1]).buffer(0)


crest = unary_union([leaf(15.2, 7, 18.6, 0.9, 2.3), leaf(13.6, 7, 13.4, 1.9, 1.9), leaf(17.4, 7.4, 21.8, 3.2, 1.8)]).buffer(0.22, quad_segs=24)
skull = soft(unary_union([ellipse(16, 15.4, 10.6, 10.3), ellipse(8.6, 19.4, 6.9, 8.2, 16), ellipse(23.4, 19.4, 6.9, 8.2, -16), ellipse(16, 23, 9, 6.2)]), 2.2)
face = soft(unary_union([ellipse(11.5, 14.4, 4.7, 4.9), ellipse(20.5, 14.4, 4.7, 4.9), ellipse(16, 21.9, 6.8, 5)]), 1.4)
LID = 6  # inclinación del párpado, en grados: atento sin verse enojado
eyes = [
    ellipse(12.2, 15.1, 1.55, 1.75).intersection(affinity.rotate(box(8, 14.5, 16, 20), LID, origin=(12.2, 14.5))),
    ellipse(19.8, 15.1, 1.55, 1.75).intersection(affinity.rotate(box(16, 14.5, 24, 20), -LID, origin=(19.8, 14.5))),
]
nose = [ellipse(14.5, 20.2, 0.62, 0.85, 24), ellipse(17.5, 20.2, 0.62, 0.85, -24)]
print(json.dumps({"hair": path(unary_union([skull, crest])), "face": path(face), "eyes": path(unary_union(eyes + nose))}))
