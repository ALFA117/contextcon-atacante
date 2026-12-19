import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const LANGS = [
  { path: "/", lang: "es", play: "Reproducir", end: "Ver el final", seed: "Semilla", mekoSide: "Con memoria en Meko", localSide: "Con memoria compartida" },
  { path: "/en", lang: "en", play: "Play", end: "Jump to the end", seed: "Seed", mekoSide: "With memory in Meko", localSide: "With shared memory" },
] as const;

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), "la página no debe desbordar a lo ancho").toBe(false);
}

for (const L of LANGS) {
  test.describe(`${L.path}`, () => {
    test("carga con el idioma correcto y sin errores", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await page.goto(L.path);
      await expect(page.locator("html")).toHaveAttribute("lang", L.lang);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator("#inicio")).toContainText("$84,500");
      await expect(page.getByRole("button", { name: L.play })).toBeVisible();
      await noOverflow(page);
      expect(errors).toEqual([]);
    });

    test("la repetición avanza y el final da $84,500 contra $0", async ({ page }) => {
      await page.goto(L.path);
      const slider = page.getByRole("slider");
      await page.getByRole("radio", { name: "15×" }).click();
      await page.getByRole("button", { name: L.play }).click();
      await expect.poll(async () => Number(await slider.getAttribute("aria-valuenow")), { timeout: 5000 }).toBeGreaterThan(100);
      await page.getByRole("button", { name: L.end }).click();
      await expect(slider).toHaveAttribute("aria-valuenow", "1997");
      const rep = page.locator("#repeticion");
      await expect(rep).toContainText("$84,500");
      await expect(rep).toContainText(`$0`);
      await noOverflow(page);
    });

    test("abrir una decisión muestra pistas, memoria y traza", async ({ page }) => {
      await page.goto(L.path);
      const dec = page.locator("#decisiones");
      await dec.locator('button[data-seq="1653"]').click();
      await expect(dec.locator('button[data-seq="1653"]')).toHaveAttribute("aria-pressed", "true");
      await expect(dec.locator("h3").first()).toContainText("1653");
      await expect(dec.locator("summary")).toBeVisible();
      await expect(page).toHaveURL(/#evento-1653$/);
    });

    test("cambiar de semilla cambia los datos y avisa que es local", async ({ page }) => {
      await page.goto(L.path);
      const group = page.getByRole("radiogroup", { name: L.seed });
      await group.getByRole("radio", { name: "1337", exact: true }).click();
      await page.getByRole("button", { name: L.end }).click();
      const rep = page.locator("#repeticion");
      await expect(rep).toContainText("$4,500");
      await expect(rep.getByRole("heading", { name: L.localSide })).toBeVisible();
      await expect(rep.getByRole("heading", { name: L.mekoSide })).toHaveCount(0);
      await group.getByRole("radio", { name: "42", exact: true }).click();
      await page.getByRole("button", { name: L.end }).click();
      await expect(rep).toContainText("$84,500");
      await noOverflow(page);
    });

    test("sin fallas graves de accesibilidad (axe)", async ({ page }) => {
      // Con «reducir movimiento» axe mide el estado final y no un texto a medio aparecer.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(L.path);
      await expect(page.getByRole("button", { name: L.play })).toBeVisible();
      // La tarjeta de la decisión aparece con un fundido de 0.2 s: se mide cuando ya es opaca.
      await expect(page.locator("#decisiones article").locator("xpath=..")).toHaveCSS("opacity", "1");
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0]?.target.join(" ")})`)).toEqual([]);
    });
  });
}

test("enlace directo a un evento abre su decisión", async ({ page }) => {
  await page.goto("/#evento-1416");
  await expect(page.locator('button[data-seq="1416"]')).toHaveAttribute("aria-pressed", "true");
});

test("la 404 tiene marca y salida", async ({ page }) => {
  const r = await page.goto("/no-existe");
  expect(r?.status()).toBe(404);
  await expect(page.getByRole("link", { name: "Volver al inicio" })).toBeVisible();
});

for (const P of [
  { path: "/como-funciona", lang: "es", h1: "Cómo funciona Mou Memory", cta: "Ver la repetición", home: "/" },
  { path: "/en/how-it-works", lang: "en", h1: "How Mou Memory works", cta: "Watch the replay", home: "/en" },
] as const) {
  test(`${P.path}: caso real, enlaces y accesibilidad`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(P.path);
    await expect(page.locator("html")).toHaveAttribute("lang", P.lang);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(P.h1);
    const caso = page.locator("#caso-titulo").locator("xpath=..");
    await expect(caso).toContainText("$6,400");
    await expect(caso).toContainText("$12,500");
    await noOverflow(page);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    await page.getByRole("link", { name: P.cta }).click();
    await expect(page).toHaveURL(new RegExp(`${P.home === "/" ? "/" : "/en"}#repeticion$`));
  });
}

for (const path of ["/", "/en", "/como-funciona", "/en/how-it-works"]) {
  test(`${path} en modo oscuro: contraste y sin fallas graves (axe)`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await page.goto(path);
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(17, 19, 16)");
    if (path === "/" || path === "/en") await expect(page.locator("#decisiones article").locator("xpath=..")).toHaveCSS("opacity", "1");
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0]?.target.join(" ")})`)).toEqual([]);
  });
}
