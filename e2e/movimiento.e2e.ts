import { expect, test, type Page } from "@playwright/test";

/* Las animaciones no pueden estorbar: la escena no tapa clics, nada queda escondido y con «reducir movimiento» todo está quieto. */
const lit = (page: Page) => page.locator("#inicio .scene-lit");

test("la escena sigue al interruptor y es decorativa", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator("#inicio");
  await expect(lit(page)).toHaveAttribute("aria-hidden", "true");
  for (const img of await hero.locator("img").all()) await expect(img).toHaveAttribute("alt", "");
  await hero.getByRole("radio", { name: "Con Meko" }).click();
  await expect(lit(page)).toHaveCSS("opacity", "1");
  await hero.getByRole("radio", { name: "Agentes solos" }).click();
  await expect(lit(page)).toHaveCSS("opacity", "0");
});

/* El tema se elige antes de abrir la página, como en un navegador real. Si algo se queda esperando, el error dice qué paso fue. */
const step = <T,>(what: string, work: Promise<T>) => {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error(`Se quedó esperando: ${what}`)), 12_000)));
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
};
for (const colorScheme of ["light", "dark"] as const) {
  for (const path of ["/", "/como-funciona"]) {
    test.describe(`${path} ${colorScheme}`, () => {
      test.use({ colorScheme });
      test("las fotos del sitio cargan", async ({ page }) => {
        await step("abrir la página", page.goto(path));
        const photos = page.locator("main picture img");
        const total = await step("contar las fotos", photos.count());
        expect(total).toBeGreaterThan(0);
        for (let i = 0; i < total; i++) {
          const img = photos.nth(i);
          // Nativo: scrollIntoViewIfNeeded espera a que el elemento esté quieto dos cuadros, y en la CI Firefox a veces deja de dar cuadros.
          await step(`bajar a la foto ${i + 1} de ${total}`, img.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })));
          await step(`cargar la foto ${i + 1} de ${total}`, expect.poll(() => img.evaluate((e) => (e as HTMLImageElement).naturalWidth)).toBeGreaterThan(400));
        }
        const file = await step("leer el archivo elegido", photos.first().evaluate((e) => (e as HTMLImageElement).currentSrc));
        if (path === "/") expect(file).toContain(colorScheme === "dark" ? "/noche-" : "/dia-");
      });
    });
  }
}

test("con «reducir movimiento» la escena cambia de golpe y el título ya está marcado", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("h1 [data-on]")).toHaveAttribute("data-on", "true");
  expect(await lit(page).evaluate((e) => parseFloat(getComputedStyle(e).transitionDuration))).toBeLessThan(0.02);
});

test("el título se lee una sola vez y su marca sigue al interruptor", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Agentes antifraude\sque recuerdan\sal\satacante\.$/);
  const hero = page.locator("#inicio");
  await hero.getByRole("radio", { name: "Con Meko" }).click();
  await expect(page.locator("h1 [data-on]")).toHaveAttribute("data-on", "true");
  await hero.getByRole("radio", { name: "Agentes solos" }).click();
  await expect(page.locator("h1 [data-on]")).toHaveAttribute("data-on", "false");
});

test("la pastilla termina justo debajo de la opción elegida", async ({ page }) => {
  await page.goto("/");
  const group = page.locator("#inicio").getByRole("radiogroup");
  for (const name of ["Con Meko", "Agentes solos"]) {
    await group.getByRole("radio", { name }).click();
    await expect
      .poll(() =>
        group.evaluate((el) => {
          const pill = el.querySelector<HTMLElement>("[data-pill]")!;
          const [, r, , l] = /inset\((\S+) (\S+) (\S+) (\S+)/.exec(pill.style.clipPath)!.slice(1).map(parseFloat);
          const box = pill.getBoundingClientRect();
          const on = el.querySelector("[aria-checked=true]")!.getBoundingClientRect();
          return Math.max(Math.abs(box.left + l - on.left), Math.abs(box.right - r - on.right));
        }),
      )
      .toBeLessThan(1.5);
  }
});

test("al bajar rápido todo termina visible", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("slider")).toBeVisible();
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
      scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 30));
    }
  });
  await expect
    .poll(() => page.evaluate(() => [...document.querySelectorAll("main h2, main .panel, main ol > li")].filter((e) => getComputedStyle(e).opacity !== "1").length))
    .toBe(0);
});

test("arrastrar la línea de tiempo muestra el momento sin salirse de la página", async ({ page }) => {
  await page.goto("/");
  const slider = page.getByRole("slider");
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (const k of [0.6, 0.8, 1]) {
    await page.mouse.move(box.x + box.width * k, box.y + box.height / 2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await expect(page.locator("[data-bubble]")).toContainText("11:50");
  await page.mouse.up();
});

test("el esqueleto se descubre sin mover la página y se quita", async ({ page }) => {
  await page.route("**/panel-data.json", async (r) => {
    await new Promise((ok) => setTimeout(ok, 700));
    await r.continue();
  });
  await page.goto("/#repeticion");
  await expect(page.locator("#repeticion[aria-busy=true]")).toBeAttached();
  await expect(page.getByRole("slider")).toBeVisible();
  await expect(page.locator("[data-sweep]")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Los mismos tres días, con y sin memoria" })).toHaveCount(1);
});

test("al angostar la ventana la página no queda más ancha que la pantalla", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("slider")).toBeVisible();
  for (const width of [700, 380, 900]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
});

test("las entradas también funcionan al llegar desde otra página del sitio", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { entradas: number };
    w.entradas = 0;
    const real = Element.prototype.animate;
    Element.prototype.animate = function (...a) {
      if (this.matches("h2, .panel, ol > li, dl > div")) w.entradas++;
      return real.apply(this, a);
    };
  });
  await page.goto("/");
  await page.locator("main").getByRole("link", { name: "Cómo funciona" }).first().click();
  await expect(page).toHaveURL(/como-funciona/);
  await expect(page.locator("#pasos-titulo")).toBeAttached();
  await page.evaluate(() => ((window as unknown as { entradas: number }).entradas = 0));
  await page.locator("#puntos-titulo").scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => (window as unknown as { entradas: number }).entradas)).toBeGreaterThan(0);
});

test("el clic derecho no deforma el interruptor", async ({ page }) => {
  await page.goto("/");
  const knob = page.locator("[data-knob]");
  await page.getByRole("switch").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const before = await knob.evaluate((e) => (e as HTMLElement).style.clipPath);
  await page.getByRole("switch").click({ button: "right" });
  await page.waitForTimeout(500);
  expect(await knob.evaluate((e) => (e as HTMLElement).style.clipPath)).toBe(before);
});

test("el panel que lleva el resumen fijo no se desplaza al entrar", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { mueven: number; entran: number };
    w.mueven = w.entran = 0;
    const real = Element.prototype.animate;
    Element.prototype.animate = function (...a) {
      if (this.querySelector("[data-summary]")) {
        w.entran++;
        if (JSON.stringify(a[0]).includes("transform")) w.mueven++;
      }
      return real.apply(this, a);
    };
  });
  await page.goto("/");
  await expect(page.getByRole("slider")).toBeVisible();
  await page.locator("[data-summary]").scrollIntoViewIfNeeded();
  const seen = () => page.evaluate(() => [(window as unknown as { entran: number }).entran, (window as unknown as { mueven: number }).mueven]);
  await expect.poll(async () => (await seen())[0]).toBeGreaterThan(0);
  expect((await seen())[1]).toBe(0);
});
