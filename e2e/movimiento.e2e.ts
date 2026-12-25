import { expect, test, type Page } from "@playwright/test";

/* Las animaciones no pueden estorbar: el fondo no tapa clics, nada queda escondido y con «reducir movimiento» todo está quieto. */
const frame = (page: Page) => page.locator("[data-ambient]").evaluate((c) => (c as HTMLCanvasElement).toDataURL());

test("el fondo se mueve, no recibe clics y es decorativo", async ({ page }) => {
  await page.goto("/");
  const bg = page.locator("[data-ambient]");
  await expect(bg).toHaveAttribute("aria-hidden", "true");
  await expect(bg).toHaveCSS("pointer-events", "none");
  const before = await frame(page);
  await expect.poll(async () => (await frame(page)) !== before).toBe(true);
});

test("con «reducir movimiento» el fondo es una imagen fija y el título ya está marcado", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("h1 [data-on]")).toHaveAttribute("data-on", "true");
  await page.waitForTimeout(300);
  const before = await frame(page);
  expect(before.length).toBeGreaterThan(5000); // no está en blanco
  await page.waitForTimeout(400);
  expect(await frame(page)).toBe(before);
});

test("el título se lee una sola vez y su marca sigue al interruptor", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Agentes antifraude que recuerdan al\satacante\.$/);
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
