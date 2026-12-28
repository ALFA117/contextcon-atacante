import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

// «Intenta robar»: el visitante arma su ataque y las reglas corren en su navegador.

const LANGS = [
  {
    path: "/",
    title: "Intenta robar",
    nav: "Intenta robar",
    honest: "aquí no se llama a Meko",
    patient: /El ladrón paciente/,
    phone: /El de un solo celular/,
    phishing: /El de la contraseña robada/,
    own: /Arma el tuyo/,
    memory: "Solo la memoria compartida te frena a tiempo",
    both: "Te frenan con o sin memoria",
    won: "Ganaste: tampoco la memoria compartida te frenó",
    late: "La memoria te frena tarde: algo te llevaste",
    other: "La memoria congeló una cuenta, pero robaste en otra",
    noLogin: "Aún no entras a ninguna cuenta: agrega una entrada",
    single: "Con una sola cuenta hay poco que relacionar",
    currency: "en pesos mexicanos (MXN)",
    connections: ["La misma conexión para todas las cuentas", "Una conexión distinta en cada cuenta"],
    guess: "Probar contraseña en otra cuenta",
    email: "Cambiar el correo",
    password: "Cambiar la contraseña",
    added: (n: number) => `Jugada ${n} de 12 agregada`,
    removed: "Quitaste la jugada 1: Entra a la cuenta de Ana. También se quitó 1 más de esa cuenta. Quedan 3.",
    luis: /Entra a la cuenta de Luis/,
    stopped: "Te frenaron en la jugada 5 de 8",
    remembered: "Recordado",
    empty: "Agrega tu primera jugada",
    login: "Entrar a otra cuenta",
    payout: "Retirar",
    remove: (n: number) => new RegExp(`^Quitar la jugada ${n}:`),
    abroad: "Extranjero",
    mexico: "México",
    retry: "Reintentar",
    noJs: "Sin JavaScript no puedes cambiar las jugadas",
  },
  {
    path: "/en",
    title: "Try to rob the bank",
    nav: "Rob the bank",
    honest: "Meko is not called here",
    patient: /The patient thief/,
    phone: /The one-phone thief/,
    phishing: /The phisher/,
    own: /Build your own/,
    memory: "Only shared memory stops you in time",
    both: "You get stopped with or without memory",
    won: "You won: shared memory did not stop you either",
    late: "Memory stops you late: you got away with some",
    other: "Memory froze one account, but you robbed another",
    noLogin: "You are not in any account yet: add a login",
    single: "With a single account there is little to connect",
    currency: "in Mexican pesos (MXN)",
    connections: ["The same connection for every account", "A different connection for each account"],
    guess: "Try a password on another account",
    email: "Change the email",
    password: "Change the password",
    added: (n: number) => `Move ${n} of 12 added`,
    removed: "You removed move 1: Log in to Ana's account. 1 more in that account went with it. 3 left.",
    luis: /Log in to Luis's account/,
    stopped: "You were stopped at move 5 of 8",
    remembered: "Remembered",
    empty: "Add your first move",
    login: "Log in to another account",
    payout: "Withdraw",
    remove: (n: number) => new RegExp(`^Remove move ${n}:`),
    abroad: "Abroad",
    mexico: "Mexico",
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
      await expect(s).toContainText(L.currency);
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

    test("desde la primera pantalla se llega a la sección", async ({ page }, info) => {
      await page.goto(L.path);
      const bar = page.getByRole("navigation").getByRole("link", { name: L.nav, exact: true });
      if (info.project.name === "escritorio") await expect(bar).toBeVisible();
      const link = page.locator("#inicio").getByRole("link", { name: L.nav, exact: true });
      await expect(link).toBeInViewport({ ratio: 0.99 }); // completo, salvo el redondeo de fracciones de píxel de Safari
      await link.click();
      await expect(section(page).locator("h2")).toBeInViewport();
    });

    test("dice cuántas conexiones se usan desde cada origen", async ({ page }) => {
      await open(page, L.path);
      const origin = section(page).getByRole("radiogroup").filter({ has: page.getByRole("radio", { name: L.abroad, exact: true }) });
      await expect(origin).toHaveAccessibleDescription(L.connections[0]);
      await pick(page, L.mexico);
      await expect(origin).toHaveAccessibleDescription(L.connections[1]);
    });

    test("al tocar un plan o una espera, el titular y las cifras quedan a la vista", async ({ page }, info) => {
      if (info.project.name === "celular") await page.setViewportSize({ width: 390, height: 780 });
      await open(page, L.path);
      const s = section(page);
      const seen = async () => {
        await expect(s.locator("[data-headline]")).toBeInViewport({ ratio: 1 });
        for (const i of [0, 1]) await expect(amounts(page).nth(i)).toBeInViewport({ ratio: 1 });
      };
      for (const plan of [L.phone, L.phishing, L.own, L.patient]) {
        const radio = s.getByRole("radio", { name: plan });
        // El peor caso: el botón pegado al borde de abajo.
        await radio.evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
        await radio.click();
        await expect(radio).toBeChecked();
        await seen();
      }
      await s.getByRole("radio", { name: "1 h", exact: true }).evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
      await pick(page, "1 h");
      await seen();
    });

    test("al agregar, el botón se queda bajo el dedo, y al quitar, la lista; el resumen no se corta", async ({ page }) => {
      await open(page, L.path);
      const s = section(page);
      await pick(page, L.own);
      const button = s.getByRole("button", { name: L.login, exact: true });
      const title = s.locator("#intenta-agregar").locator("xpath=../preceding-sibling::div[1]");
      const top = (l: Locator) => l.evaluate((e) => e.getBoundingClientRect().top);
      const height = page.viewportSize()!.height;
      // Elegir el plan acerca el resultado con un desplazamiento suave: se espera a que la página esté quieta.
      await expect(s.getByText(L.empty).first()).toBeVisible();
      await expect
        .poll(async () => {
          const y = await page.evaluate(() => scrollY);
          await page.waitForTimeout(250);
          return y === (await page.evaluate(() => scrollY));
        })
        .toBe(true);
      // En Safari dependía de dónde estuviera el botón: de la mitad para abajo, el resumen se salía de la pantalla.
      for (const at of [0.2, 0.45, 0.6, 0.75, 0.9]) {
        await button.evaluate((e, y) => window.scrollBy({ top: e.getBoundingClientRect().top - y, behavior: "instant" }), height * at);
        const before = await top(button);
        await button.dispatchEvent("click", { detail: 1 }); // sin que Playwright acomode la página antes
        await expect(s.locator("ol > li")).toHaveCount(1);
        expect(Math.abs((await top(button)) - before), `el botón, al ${at * 100} % de la pantalla`).toBeLessThan(2);
        await expect(s.locator("[data-summary]")).toBeInViewport({ ratio: 0.99 });
        const list = await top(title);
        await s.getByRole("button", { name: L.remove(1) }).dispatchEvent("click", { detail: 1 });
        await expect(s.locator("ol > li")).toHaveCount(0);
        // Más arriba, el foco pasa a «Agregar» y la página baja lo justo para que la barra no lo tape; más abajo, el botón de quitar queda fuera.
        if (at > 0.4 && at < 0.7) expect(Math.abs((await top(title)) - list), `la lista, al ${at * 100} % de la pantalla`).toBeLessThan(2);
      }
    });

    test("al armar las jugadas, el resultado acompaña a la lista y cada cambio se anuncia", async ({ page }) => {
      await open(page, L.path);
      const s = section(page);
      await pick(page, L.own);
      const status = s.getByRole("status");
      const summary = s.locator("[data-summary]");
      const add = async (name: string, n: number) => {
        await s.getByRole("button", { name, exact: true }).click();
        await expect(status).toContainText(L.added(n));
        await expect(summary).toBeInViewport({ ratio: 1 });
      };
      await add(L.guess, 1);
      await expect(summary).toContainText(L.noLogin);
      await s.getByRole("button", { name: L.remove(1) }).click();
      await expect(s.locator("ol > li")).toHaveCount(0);

      // Con una sola cuenta gana, y se explica por qué.
      await add(L.login, 1);
      await add(L.payout, 2);
      await expect(summary).toContainText(L.won);
      await expect(s).toContainText(L.single);
      // Entrar a otra, cambiar sus datos y retirar.
      await add(L.login, 3);
      await add(L.email, 4);
      await add(L.password, 5);
      await add(L.payout, 6);
      await s.getByRole("button", { name: L.remove(6) }).click();
      await expect(s.locator("ol > li")).toHaveCount(5);

      // Quitar una entrada se lleva lo de esa cuenta, lo dice y no renombra a los demás.
      await s.getByRole("button", { name: L.remove(1) }).click();
      await expect(s.locator("ol > li")).toHaveCount(3);
      await expect(s.locator("ol > li").first()).toContainText(L.luis);
      await expect(summary).toContainText(L.removed);
      await expect(summary).toBeInViewport({ ratio: 1 });
      await expect(status).toContainText(L.removed);

      // Al recorrer con Tab, el resumen pegado abajo no tapa el botón que tiene el foco.
      for (let i = 0; i < 7; i++) {
        await page.keyboard.press("Tab");
        // El desplazamiento al foco es suave: se mira dónde termina.
        const covered = () => page.evaluate(() => {
          const focus = document.activeElement!.getBoundingClientRect();
          const bar = document.querySelector("[data-summary]")!.getBoundingClientRect();
          return focus.bottom > bar.top && focus.top < bar.bottom;
        });
        await expect.poll(covered, `foco ${i + 1} tapado por el resumen`).toBe(false);
      }
    });

    test("si congelaron una cuenta y robó en otra, no dice que la memoria llegó tarde", async ({ page }) => {
      await open(page, L.path);
      const s = section(page);
      await pick(page, L.own);
      await pick(page, "2 min");
      let n = 0;
      for (const name of [L.login, L.email, L.password, L.login, L.payout]) {
        await s.getByRole("button", { name, exact: true }).click();
        await expect(s.locator("ol > li")).toHaveCount(++n);
      }
      await expect(s.getByRole("heading", { name: L.other })).toBeVisible();
      await expect(amounts(page)).toHaveText(["$6,500", "$6,500"]);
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
  await pick(page, /El de la contraseña robada/);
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
  // Este plan trae otra espera (2 min): tampoco debe cambiar si no hubo resultado.
  await pick(page, /El de la contraseña robada/);
  await expect(section(page).getByRole("alert")).toContainText("No se pudo cargar el simulador");
  await expect(section(page).getByRole("radio", { name: /El ladrón paciente/ })).toBeChecked();
  await expect(section(page).getByRole("radio", { name: "3 h", exact: true })).toBeChecked();
  await expect(amounts(page)).toHaveText(["$14,000", "$0"]);
  down = false;
  await section(page).getByRole("button", { name: "Reintentar" }).click();
  await expect(section(page).getByRole("radio", { name: /El de la contraseña robada/ })).toBeChecked();
  await expect(section(page).getByRole("radio", { name: "2 min", exact: true })).toBeChecked();
  await expect(section(page).getByRole("alert")).toHaveCount(0);
  await expect(amounts(page)).toHaveText(["$9,000", "$0"]);
});

test("el enlace directo a la sección lleva a ella y se conserva al cambiar de idioma", async ({ page }) => {
  await page.goto("/#intenta");
  await expect(page.locator("#intenta h2")).toBeInViewport();
  await page.getByRole("navigation").getByRole("link", { name: /English/ }).click();
  await expect(page).toHaveURL(/\/en#intenta$/);
  await expect(page.locator("#intenta h2")).toBeInViewport();
});
