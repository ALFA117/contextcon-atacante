"""Graba las tomas de pantalla del video (1920x1080, sin audio), una por escena del guion.

Uso:  python3 scripts/grabar-tomas.py [URL] [escena ...]
      URL por defecto: https://mou-memory.vercel.app
Salida: video/tomas/<escena>.webm. Para pasarlas a MP4: ver docs/tomas-video.md.
Necesita Python con playwright (pip install playwright && playwright install chromium).
"""
import os
import shutil
import sys

from playwright.sync_api import sync_playwright

URL = next((a for a in sys.argv[1:] if a.startswith("http")), "https://mou-memory.vercel.app").rstrip("/")
ONLY = [a for a in sys.argv[1:] if not a.startswith("http")]
OUT = os.path.join(os.path.dirname(__file__), "..", "video", "tomas")
W, H = 1440, 810           # ventana: la página se ve como en una laptop de 1440 px
ESCALA = 4 / 3             # densidad de pantalla real: 1440x810 × 4/3 = 1920x1080 nítidos, sin deformar la página

# Cursor visible (Playwright no graba el del sistema): aro oscuro que se hunde al hacer clic.
CURSOR = """
addEventListener('DOMContentLoaded', () => {
  const c = document.createElement('div');
  c.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;width:28px;height:28px;margin:-14px 0 0 -14px;border:3px solid #14201b;border-radius:50%;background:rgba(20,32,27,.14);pointer-events:none;transition:transform .12s;transform:translate(-100px,-100px)';
  document.body.appendChild(c);
  let x = -100, y = -100, s = 1;
  const draw = () => { c.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
  addEventListener('mousemove', e => { x = e.clientX; y = e.clientY; draw(); }, true);
  addEventListener('mousedown', () => { s = .7; draw(); }, true);
  addEventListener('mouseup', () => { s = 1; draw(); }, true);
});
"""

# Oculta el indicador de Next en desarrollo.
HIDE = "nextjs-portal{display:none!important}"


class Toma:
    def __init__(self, page):
        self.p = page
        self.mx, self.my = W / 2, H / 2

    def wait(self, s):
        self.p.wait_for_timeout(int(s * 1000))

    def move(self, x, y, steps=25):
        self.p.mouse.move(x, y, steps=steps)
        self.mx, self.my = x, y

    def click(self, locator, pause=0.35):
        loc = self.p.locator(locator).first
        loc.scroll_into_view_if_needed()
        b = loc.bounding_box()
        self.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
        self.wait(pause)
        self.p.mouse.down()
        self.wait(0.12)
        self.p.mouse.up()
        self.wait(0.3)

    def scroll_to(self, selector, offset=6, dur=1.1):
        """Desplazamiento suave y con aceleración, como lo haría una persona."""
        self.p.evaluate(
            """([sel, off, dur]) => new Promise(res => {
                const el = document.querySelector(sel); if (!el) return res();
                const y0 = scrollY, y1 = Math.max(0, el.getBoundingClientRect().top + scrollY - off), t0 = performance.now();
                const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
                const step = now => { const t = Math.min(1, (now - t0) / (dur*1000));
                  window.scrollTo({top: y0 + (y1 - y0) * ease(t), behavior: 'instant'});
                  t < 1 ? requestAnimationFrame(step) : res(); };
                requestAnimationFrame(step);
            })""",
            [selector, offset, dur],
        )

    def cursor(self):
        return int(self.p.locator("[role=slider]").get_attribute("aria-valuenow"))

    def play_until(self, seq, speed="4×"):
        self.click(f"#repeticion [role=radio]:has-text('{speed}')")
        self.click("#repeticion button:has-text('Play'), #repeticion button:text-is('Replay')")
        while self.cursor() < seq:
            self.wait(0.05)
        self.click("#repeticion button:has-text('Pause')", pause=0.1)

    def chip(self, seq):
        """Elige una decisión de la lista; si queda abajo del cuadro, baja por ella y regresa a la explicación."""
        sel = f"#decisiones button[data-seq='{seq}']"
        lejos = self.p.locator(sel).bounding_box()["y"] > H - 240
        if lejos:
            self.scroll_to(sel, offset=470, dur=0.8)
        self.click(sel)
        if lejos:
            self.wait(0.4)
            self.scroll_to("#decisiones article", offset=125, dur=0.9)

    def close_toast(self):
        btn = self.p.locator("button[aria-label*='lose']").first
        if btn.count():
            self.click("button[aria-label*='lose']")


def open_at(t, path="/en"):
    t.p.goto(URL + path, wait_until="networkidle")
    t.p.add_style_tag(content=HIDE)
    t.p.wait_for_selector("[role=slider]")
    t.wait(0.6)
    # Punto de partida fijo: arriba en la portada, o en el reproductor si es un link directo.
    t.p.evaluate("p => !p.includes('#') ? scrollTo({top: 0, behavior: 'instant'}) : scrollTo({top: document.querySelector('#repeticion .panel').getBoundingClientRect().top + scrollY - 84, behavior: 'instant'})", path)
    t.wait(0.6)


# ---- Escenas (los nombres siguen las secciones de docs/guion-video.md) ----

def barrer(t, x0, x1, seg):
    """Mueve la franja de 2 horas de la portada de un lado a otro."""
    b = t.p.locator("#inicio canvas").bounding_box()
    y = b["y"] + b["height"] * 0.55
    n = int(seg * 30)
    for k in range(n + 1):
        t.p.mouse.move(b["x"] + b["width"] * (x0 + (x1 - x0) * k / n), y)
        t.wait(1 / 30)


def apunta(t, selector, i=0, dx=0.5, steps=35):
    """Lleva el cursor a un elemento que ya se ve en pantalla."""
    b = t.p.locator(selector).nth(i).bounding_box()
    t.move(b["x"] + b["width"] * dx, b["y"] + b["height"] * 0.5, steps=steps)


def fila(t, i):
    """Señala el resultado «con Meko» del ataque i en la lista de ataques."""
    y = t.p.locator("#ataques li:has(h3)").nth(i).bounding_box()["y"]
    if y > H - 220:  # la fila queda abajo del cuadro o tapada por el subtítulo
        t.p.evaluate("i => document.querySelectorAll('#ataques li h3')[i].setAttribute('data-fila', '')", i)
        t.scroll_to("#ataques [data-fila]", offset=330, dur=0.9)
    apunta(t, f"#ataques li:has(h3) >> nth={i} >> xpath=./div[last()]", dx=0.97)


def s01_gancho(t):
    open_at(t)
    barrer(t, 0.07, 0.62, 8)
    t.click("#inicio [role=radio] >> nth=1")
    t.wait(7)


def s02_ataque_lento(t):
    open_at(t)
    barrer(t, 0.07, 0.5, 11)


def s04a_faciles(t):
    open_at(t)
    t.scroll_to("#repeticion .panel", offset=84, dur=1.2)
    t.play_until(735)
    t.wait(2)
    t.scroll_to("#ataques", dur=1.3)
    fila(t, 0)
    t.wait(3)
    fila(t, 1)
    t.wait(3)


def s04b_granja(t):
    open_at(t, "/en#evento-630")
    t.play_until(700)
    t.wait(3.5)
    t.scroll_to("#ataques", dur=1.2)
    fila(t, 2)
    t.wait(3)
    t.scroll_to("#decisiones", dur=1.2)
    t.chip(676)
    apunta(t, "#decisiones article", dx=0.6)
    t.wait(6)


def s04c_phishing(t):
    open_at(t, "/en#evento-1350")
    t.click("#repeticion [role=radio]:has-text('1×')")
    t.click("#repeticion button:has-text('Play')")
    while t.cursor() < 1380:
        t.wait(0.05)
    t.click("#repeticion button:has-text('Pause')", pause=0.1)
    t.wait(3)
    t.scroll_to("#ataques", dur=1.2)
    fila(t, 3)
    t.wait(4)


def s04d_lento(t):
    # Orden de la narración: campaña lenta (#456) → regreso por el proxy (#1653) → hilos de la memoria del grafo.
    open_at(t, "/en#evento-440")
    t.play_until(470)
    t.wait(1.5)
    t.scroll_to("#decisiones", dur=1.3)
    t.chip(456)
    apunta(t, "#decisiones article", dx=0.6)
    t.wait(6)
    t.scroll_to("#repeticion .panel", offset=84, dur=1.3)
    t.click("#repeticion button:has-text('Jump to the end')")
    t.wait(2)
    t.close_toast()
    t.scroll_to("#decisiones", dur=1.3)
    t.chip(1653)
    apunta(t, "#decisiones article", dx=0.6)
    t.wait(9)
    t.scroll_to("#grafo", offset=100, dur=1.0)
    apunta(t, "#grafo svg", dx=0.72, steps=50)  # señala los hilos de la memoria
    t.wait(8)


def s05_explicacion(t):
    open_at(t, "/en#evento-1653")
    t.scroll_to("#decisiones", dur=1.4)
    apunta(t, "#decisiones article > p", 1, dx=0.7)
    t.wait(3)
    apunta(t, "#decisiones article li", 1, dx=0.8)
    t.wait(3)
    t.click("#decisiones summary")
    t.scroll_to("#decisiones details", offset=330, dur=0.9)  # la traza abierta queda arriba del subtítulo
    apunta(t, "#decisiones details li", 1, dx=0.8)
    t.wait(8)


def s06_semana2(t):
    open_at(t)
    t.scroll_to("#semana-2", dur=1.6)
    apunta(t, "#semana-2 dd", 0, dx=0.12)
    t.wait(6)
    apunta(t, "#semana-2 dd", 0, dx=0.42)
    t.wait(3)
    apunta(t, "#semana-2 dd", 1, dx=0.42)
    t.wait(8)


def s07_semillas(t):
    open_at(t)
    t.scroll_to("#semillas", dur=1.6)
    apunta(t, "#semillas svg", 2, dx=0.1)
    t.wait(7)
    apunta(t, "#semillas svg", 1, dx=0.5)
    t.wait(10)


ESCENAS = [s01_gancho, s02_ataque_lento, s04a_faciles, s04b_granja, s04c_phishing, s04d_lento, s05_explicacion, s06_semana2, s07_semillas]


def main():
    os.makedirs(OUT, exist_ok=True)
    tmp = os.path.join(OUT, "_tmp")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=[f"--force-device-scale-factor={ESCALA:.8f}", f"--window-size={W},{H}"])
        for fn in ESCENAS:
            name = fn.__name__[1:].replace("_", "-")
            if ONLY and not any(o in name for o in ONLY):
                continue
            ctx = browser.new_context(no_viewport=True, record_video_dir=tmp, record_video_size={"width": 1920, "height": 1080})
            ctx.add_init_script(CURSOR)
            page = ctx.new_page()
            fn(Toma(page))
            video = page.video
            ctx.close()
            dst = os.path.join(OUT, f"{name}.webm")
            shutil.move(video.path(), dst)
            print("✓", dst)
        browser.close()
    shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
