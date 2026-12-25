import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// «Intenta robar»: el visitante arma su ataque y las reglas corren en su navegador.

const LANGS = [
  {
    path: "/",
    title: "Intenta robar",
    honest: "aquí no se llama a Meko",
    patient: /El paciente/,
    phone: /Un solo celular/,
    phishing: /El phishing/,
    own: /Arma el tuyo/,
    memory: "Solo la memoria compartida te frena a tiempo",
    both: "Te frenan con o sin memoria",
    won: "Ganaste: tampoco la memoria compartida te frenó",
    late: "La memoria te frena tarde: algo te llevaste",
    stopped: "Te frenaron en la jugada 5 de 8",
    remembered: "Recordado",
    empty: "Agrega tu primera jugada",
    login: "Entrar a otra cuenta",
    payout: "Retirar",
    remove: (n: number) => new RegExp(`^Quitar la jugada ${n}:`),
    abroad: "Extranjero",
    retry: "Reintentar",
    noJs: "Sin JavaScript no puedes cambiar las jugadas",
  },
  {
    path: "/en",
    title: "Try to rob the bank",
    honest: "Meko is not called here",
    patient: /The patient one/,
    phone: /A single phone/,
    phishing: /The phisher/,
    own: /Build your own/,
    memory: "Only shared memory stops you in time",
    both: "You get stopped with or without memory",
    won: "You won: shared memory did not stop you either",
    late: "Memory stops you late: you got away with some",
    stopped: "You were stopped at move 5 of 8",
    remembered: "Remembered",
    empty: "Add your first move",
    login: "Log in to another account",
    payout: "Withdraw",
    remove: (n: number) => new RegExp(`^Remove move ${n}:`),
    abroad: "Abroad",
    retry: "Try again",
    noJs: "Without JavaScript you cannot change the moves",
  },
] as const;

const section = (page: Page) => page.locator("#intenta");
const pick = (page: Page, name: string | RegExp) => section(page).getByRole("radio", { name, exact: true }).click();
/** Las dos cifras grandes: agentes solos y con memoria compartida. */
const amounts = (page: Page) => section(page).locator(".fig-1");
/** Espera a que la página responda: el panel ya cargó su corrida. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("slider")).toBeVisible();
  await section(page).scrollIntoViewIfNeeded();
}
async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), "la página no debe desbordar a lo ancho").toBe(false);
}
async function seriousAxe(page: Page) {
  const r = await new AxeBuilder({ page }).include("#intenta").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0]?.target.join(" ")})`);
}

for (const L of LANGS) {
  test.describe(`Intenta robar ${L.path}`, () => {
    test("abre con el resultado del paciente y dice que no llama a Meko", async ({ page }) => {
      await open(page, L.path);
      const s = section(page);
      await expect(s.locator("h2")).toHaveText(L.title);
      await expect(s).toContainText(L.honest);
      await expect(s.getByRole("heading", { name: L.memory })).toBeVisible();
      await expect(amounts(page)).toHaveText(["$14,000", "$0"]);
      await expect(s).toContainText(L.stopped);
      await expect(s.getByText(L.remembered, { exact: true })).toBeVisible();
      await noOverflow(page);
    });

    test("la espera cambia quién lo frena: rápido, los dos; despacio, solo la memoria", async ({ page }) => {
      await open(page, L.path);
      const s = section(page);
      await pick(page, L.phone);
      await expect(amounts(page)).toHaveText(["$19,500", "$0"]);
      await pick(page, "2 min");
      await expect(s.getByRole("heading", { name: L.both })).toBeVisible();
      await expect(amounts(page)).toHaveText(["$0", "$0"]);
      await pick(page, "1 h");
      await expect(amounts(page)).toHaveText(["$7,500", "$0"]);
      // El lector de pantalla recibe el resultado nuevo en una frase.
      await expect(s.getByRole("status")).toContainText("$7,500");
      await expect(s.getByRole("status")).toContainText(L.memory);
      await pick(page, "12 h");
      await expect(amounts(page)).toHaveText(["$19,500", "$0"]);
    });

    test("si el ladrón le gana también a la memoria, se dice", async ({ page }) => {
      await open(page, L.path);
      await pick(page, L.phishing);
      await expect(amounts(page)).toHaveText(["$9,000", "$0"]);
      await pick(page, "3 h");
      await expect(section(page).getByRole("heading", { name: L.won })).toBeVisible();
      await expect(amounts(page)).toHaveText(["$9,000", "$9,000"]);
    });

    test("arma un ataque propio con el teclado; quitar una jugada no pierde el foco", async ({ page }) => {
      await open(page, L.path);
      const s = section(page);
      // Con las flechas se llega al último plan, como en un grupo de radio nativo.
      await s.getByRole("radio", { name: L.patient }).focus();
      await page.keyboard.press("ArrowLeft");
      await expect(s.getByRole("radio", { name: L.own })).toBeFocused();
      await expect(s.getByRole("heading", { name: L.empty })).toBeVisible();
      const login = s.getByRole("button", { name: L.login, exact: true });
      const payout = s.getByRole("button", { name: L.payout, exact: true });
      await expect(payout).toBeDisabled();
      for (let i = 0; i < 3; i++) {
        await login.press("Enter");
        await expect(s.locator("ol > li")).toHaveCount(i * 2 + 1);
        await payout.press("Enter");
        await expect(s.locator("ol > li")).toHaveCount(i * 2 + 2);
      }
      await expect(s.getByRole("heading", { name: L.late })).toBeVisible();
      await expect(amounts(page)).toHaveText(["$27,500", "$15,500"]);
      await s.getByRole("button", { name: L.remove(6) }).press("Enter");
      await expect(s.locator("ol > li")).toHaveCount(5);
      await expect(s.getByRole("button", { name: L.remove(5) })).toBeFocused();
      // Volver al plan propio después de ver otro conserva las jugadas.
      await pick(page, L.patient);
      await expect(s.locator("ol > li")).toHaveCount(8);
      await pick(page, L.own);
      await expect(s.locator("ol > li")).toHaveCount(5);
      await noOverflow(page);
    });

    test("cambiar algo de un plan lo vuelve propio", async ({ page }) => {
      await open(page, L.path);
      const s = section(page);
      await pick(page, L.phishing);
      await expect(s.locator("ol > li")).toHaveCount(4);
      await pick(page, L.abroad);
      await expect(s.getByRole("radio", { name: L.own })).toBeChecked();
      await expect(s.locator("ol > li")).toHaveCount(4);
    });

    for (const colorScheme of ["light", "dark"] as const)
      test(`sin fallas graves de accesibilidad, en ${colorScheme === "light" ? "claro" : "oscuro"} (axe)`, async ({ page }) => {
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await open(page, L.path);
        expect(await seriousAxe(page)).toEqual([]);
        // Con alerta, bloqueo y robo a la vista; después, con el aviso de que ganó el ladrón; y sin jugadas.
        await pick(page, L.phishing);
        await expect(amounts(page)).toHaveText(["$9,000", "$0"]);
        expect(await seriousAxe(page)).toEqual([]);
        await pick(page, "12 h");
        await expect(section(page).getByRole("heading", { name: L.won })).toBeVisible();
        expect(await seriousAxe(page)).toEqual([]);
        await pick(page, L.own);
        await expect(section(page).getByRole("heading", { name: L.empty })).toBeVisible();
        expect(await seriousAxe(page)).toEqual([]);
      });

    test("a 320 px no desborda y todo se puede tocar (44 px)", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 720 });
      await open(page, L.path);
      for (const plan of [L.phone, L.phishing, L.patient]) {
        await pick(page, plan);
        await expect(section(page).getByRole("radio", { name: plan })).toBeChecked();
        await noOverflow(page);
      }
      const small = await section(page).locator("button").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length);
      expect(small).toBe(0);
    });
  });

  test.describe(`Intenta robar ${L.path} sin JavaScript`, () => {
    test.use({ javaScriptEnabled: false });
    test("muestra el resultado y los tres planes, sin controles que no harían nada", async ({ page }) => {
      await page.goto(L.path);
      const s = section(page);
      await expect(amounts(page)).toHaveText(["$14,000", "$0"]);
      // Playwright no lee el texto de un <noscript> con toContainText, aunque se vea: se pide al navegador.
      const note = s.locator("noscript p").first();
      await expect(note).toBeVisible();
      expect(await note.evaluate((el) => el.textContent)).toContain(L.noJs);
      await expect(s.locator("noscript tbody tr")).toHaveCount(12);
      await expect(s.locator("button").filter({ visible: true })).toHaveCount(0);
      await noOverflow(page);
    });
  });
}

/** Texto que solo está en los vigilantes: reconoce su trozo sin depender del nombre del archivo. (El Investigador ya venía con el panel, que rehace sus puntos.) */
const RULES = "vecina de una IP que hizo fuerza bruta";

test("los agentes se descargan al acercarse a la sección, sin el SDK de MCP ni zod, y todo sale de este sitio", async ({ page, baseURL }) => {
  const scripts: Promise<string>[] = [];
  const outside: string[] = [];
  page.on("request", (r) => !r.url().startsWith(baseURL!) && !/^(data|blob):/.test(r.url()) && outside.push(r.url()));
  page.on("response", (r) => r.request().resourceType() === "script" && scripts.push(r.text().catch(() => "")));
  await page.goto("/");
  await expect(page.getByRole("slider")).toBeVisible();
  expect((await Promise.all(scripts)).filter((s) => s.includes(RULES))).toHaveLength(0);
  await section(page).scrollIntoViewIfNeeded();
  await expect.poll(async () => (await Promise.all(scripts)).filter((s) => s.includes(RULES)).length).toBe(1);
  await pick(page, /El phishing/);
  await expect(amounts(page)).toHaveText(["$9,000", "$0"]);
  const all = (await Promise.all(scripts)).join("\n");
  for (const banned of ["ZodError", "StreamableHTTP", "jsonrpc", "MEKO_API_KEY"]) expect(all.includes(banned), banned).toBe(false);
  expect(outside).toEqual([]);
});

test("si los agentes no se descargan, avisa, conserva lo que se veía y deja reintentar", async ({ page }) => {
  let down = true;
  await page.route("**/_next/static/chunks/**", async (route) => {
    if (!down) return route.continue();
    const response = await route.fetch();
    return (await response.text()).includes(RULES) ? route.abort() : route.fulfill({ response });
  });
  await open(page, "/");
  await pick(page, /Un solo celular/);
  await expect(section(page).getByRole("alert")).toContainText("No se pudo cargar el simulador");
  await expect(section(page).getByRole("radio", { name: /El paciente/ })).toBeChecked();
  await expect(amounts(page)).toHaveText(["$14,000", "$0"]);
  down = false;
  await section(page).getByRole("button", { name: "Reintentar" }).click();
  await expect(section(page).getByRole("radio", { name: /Un solo celular/ })).toBeChecked();
  await expect(section(page).getByRole("alert")).toHaveCount(0);
  await expect(amounts(page)).toHaveText(["$19,500", "$0"]);
});

test("el enlace directo a la sección lleva a ella y se conserva al cambiar de idioma", async ({ page }) => {
  await page.goto("/#intenta");
  await expect(page.locator("#intenta h2")).toBeInViewport();
  await page.getByRole("navigation").getByRole("link", { name: /English/ }).click();
  await expect(page).toHaveURL(/\/en#intenta$/);
  await expect(page.locator("#intenta h2")).toBeInViewport();
});
