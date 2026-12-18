"""Dibuja el elefante de Mou Memory con geometría exacta y deja sus trazos en JSON.

Uso:  python3 scripts/logo.py > /tmp/logo.json   (necesita shapely: pip install shapely)
Construcción en una retícula de 32: dos orejas elípticas iguales, cabeza circular, trompa de grosor fijo
que se curva a la derecha, ojos huecos y, aparte, el punto rojo del atacante. Separación de 1.5 entre
orejas y cabeza. Copia "ink" y "dot" a MARK_INK y MARK_DOT en src/components/logo.tsx y a src/app/icon.svg.
"""
import json
import math

from shapely import affinity
from shapely.geometry import LineString, Point
from shapely.ops import unary_union


def arc(cx, cy, r, a0, a1, n=30):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def path(g):
    g = g.simplify(0.012, preserve_topology=True)
    out = ""
    for p in [g] if g.geom_type == "Polygon" else list(g.geoms):
        for ring in [p.exterior, *p.interiors]:
            out += "M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in list(ring.coords)[:-1]) + "Z"
    return out


head = Point(16, 11).buffer(5.8, 256)
trunk = LineString([(16, 14), (16, 22.6)] + arc(19.2, 22.6, 3.2, 180, 90)[1:]).buffer(1.7, cap_style=1, join_style=1, quad_segs=32)
face = unary_union([head, trunk]).buffer(0.9, quad_segs=32).buffer(-0.9, quad_segs=32)
ears = unary_union([affinity.scale(Point(x, 12.8).buffer(6.6, 256), 1, 8.2 / 6.6) for x in (8.0, 24.0)])
ears = ears.difference(face.buffer(1.5, quad_segs=32))
for x in (13.75, 18.25):
    face = face.difference(Point(x, 10.8).buffer(0.95, 64))
print(json.dumps({"ink": path(unary_union([ears, face])), "dot": path(Point(24.8, 25.9).buffer(2.3, 128))}))
