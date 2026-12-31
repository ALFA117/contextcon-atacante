import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const LANGS = [
  {
    path: "/",
    lang: "es",
    play: "Reproducir",
    pause: "Pausa",
    end: "Ver el final",
    seed: "Escenario",
    mekoSide: "Con memoria en Meko",
    localSide: "Con memoria compartida",
    atEnd: "Robado al final:",
    lastEvent: "Evento #1997 ·",
    showAllowed: "Ver también las permitidas",
    allowedNote: "59 de 91",
    froze: "congeló la cuenta u003",
    stopped: "En el evento 1653 de 1,998",
    detected: "Detectado en el evento 456",
    menu: "Menú",
    hard: "Por qué es difícil",
    copied: "Copiado",
    confirm: "Confirmar fraude",
    confirmed: "Confirmada como fraude.",
    undo: "Deshacer",
    meko: "Meko, de Yugabyte",
    learning: "de calidad baja a alta (0.86 y 0.94)",
    analyst: "Para el analista",
  },
  {
    path: "/en",
    lang: "en",
    play: "Play",
    pause: "Pause",
    end: "Jump to the end",
    seed: "Scenario",
    mekoSide: "With memory in Meko",
    localSide: "With shared memory",
    atEnd: "Stolen by the end:",
    lastEvent: "Event #1997 ·",
    showAllowed: "Also show allowed events",
    allowedNote: "59 of 91",
    froze: "froze account u003",
    stopped: "At event 1653 of 1,998",
    detected: "Detected at event 456",
    hard: "Why it's hard",
    copied: "Copied",
    confirm: "Confirm fraud",
    confirmed: "Confirmed as fraud.",
    undo: "Undo",
    meko: "Meko, by Yugabyte",
    learning: "from low to high quality (0.86 and 0.94)",
    analyst: "For the analyst",
  },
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
      // Una sola etiqueta: número de evento y hora, sin «de 1997» (los eventos van del 0 al 1997).
      await expect(rep).toContainText(L.lastEvent);
      expect(await slider.getAttribute("aria-valuetext")).not.toMatch(/(de|of) 1997/);
      await noOverflow(page);
    });

    test("la repetición abre en su final: se ve cómo termina antes de reproducir", async ({ page }) => {
      await page.goto(L.path);
      const rep = page.locator("#repeticion");
      await expect(page.getByRole("slider")).toHaveAttribute("aria-valuenow", "1997");
      await expect(rep).toContainText(L.atEnd);
      await expect(rep).toContainText("$84,500");
      await expect(page.getByRole("button", { name: L.end })).toBeDisabled();
    });

    test("la portada cuenta la historia: por qué es difícil, Meko y el analista", async ({ page }) => {
      await page.goto(L.path);
      await expect(page.locator("#dificil h2")).toHaveText(L.hard);
      await expect(page.locator("#dificil")).toContainText("dev-07d33f");
      await expect(page.locator("#caso")).toContainText("$6,400");
      await expect(page.locator("#meko")).toContainText(L.meko);
      await expect(page.locator("#meko")).toContainText("47,925");
      await expect(page.locator("#meko")).toContainText(L.learning);
      await expect(page.locator("#decisiones h2")).toContainText(L.analyst);
      await noOverflow(page);
    });

    test("el analista confirma una alerta y puede deshacerlo", async ({ page }) => {
      await page.goto(`${L.path}#evento-1416`);
      const dec = page.locator("#decisiones");
      await dec.getByRole("button", { name: L.confirm }).click();
      await expect(dec.getByRole("status")).toContainText(L.confirmed);
      // El foco no se pierde: pasa al botón que aparece.
      await expect(dec.getByRole("button", { name: L.undo })).toBeFocused();
      await dec.getByRole("button", { name: L.undo }).click();
      await expect(dec.getByRole("button", { name: L.confirm })).toBeFocused();
    });

    test("«Copiar comandos» copia los comandos para reproducir las cifras", async ({ page, context, browserName }) => {
      test.skip(browserName !== "chromium", "solo Chromium deja leer el portapapeles en la prueba");
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.goto(L.path);
      const check = page.locator("#revisa");
      // Con la máquina cargada, el primer clic puede llegar antes de que la página responda: se repite, como haría una persona.
      await expect(async () => {
        await check.getByRole("button").click();
        await expect(check.getByRole("button")).toContainText(L.copied, { timeout: 1000 });
      }).toPass({ timeout: 10_000 });
      expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("pnpm run:compare 42");
    });

    test("Espacio reproduce con el foco en la línea de tiempo y abre una traza con el foco en ella", async ({ page }) => {
      await page.goto(L.path);
      await page.locator("#decisiones summary").focus();
      await page.keyboard.press("Space");
      await expect(page.locator("#decisiones details")).toHaveAttribute("open", "");
      await expect(page.getByRole("button", { name: L.play })).toBeVisible();
      await page.getByRole("slider").focus();
      await page.keyboard.press("Space");
      await expect(page.getByRole("button", { name: L.pause })).toBeVisible();
    });

    test("Espacio fuera de la repetición baja la página y no reproduce", async ({ page }) => {
      await page.goto(L.path);
      await expect(page.locator("#decisiones article")).toBeVisible();
      await page.keyboard.press("Space");
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
      await expect(page.getByRole("button", { name: L.play })).toBeVisible();
    });

    test("cada tarjeta dice qué hizo el sistema y la traza dice qué recordó y con qué consulta", async ({ page }) => {
      await page.goto(L.path);
      const dec = page.locator("#decisiones");
      await dec.locator('button[data-seq="1653"]').click();
      await expect(dec.locator("article")).toContainText(L.froze);
      await dec.locator("summary").click();
      const details = dec.locator("details");
      await expect(details).toContainText("Señales de fraude sobre user u003, ip 189.251.154.57");
      await expect(details).toContainText("Patrón de robo de cuenta con señales: device_farm,new_device");
      await expect(details).toContainText("#347");
      await expect(details).toContainText("#1050");
    });

    test("la tabla de ataques dice qué bloqueo frenó el retiro", async ({ page }) => {
      await page.goto(L.path);
      const att = page.locator("#ataques");
      await expect(att).toContainText(L.stopped);
      await expect(att).toContainText(L.detected);
    });

    test("se pueden ver también las permitidas, reconstruidas y rotuladas", async ({ page }) => {
      await page.goto(L.path);
      const dec = page.locator("#decisiones");
      const sw = page.getByRole("switch", { name: L.showAllowed });
      await expect(sw).toHaveAttribute("aria-checked", "false");
      await expect(dec.locator('button[data-seq="1123"]')).toHaveCount(0);
      await sw.click();
      await expect(sw).toHaveAttribute("aria-checked", "true");
      await expect(dec).toContainText(L.allowedNote);
      await dec.locator('button[data-seq="1123"]').click();
      await expect(dec.locator("h3").first()).toContainText("1123");
      await expect(dec.locator("summary")).toHaveCount(0);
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
      await group.getByRole("radio", { name: "3", exact: true }).click();
      // Cada escenario también abre en su final.
      await expect(page.getByRole("slider")).toHaveAttribute("aria-valuenow", "1997");
      const rep = page.locator("#repeticion");
      await expect(rep).toContainText("$4,500");
      await expect(rep.getByRole("heading", { name: L.localSide })).toBeVisible();
      await expect(rep.getByRole("heading", { name: L.mekoSide })).toHaveCount(0);
      await group.getByRole("radio", { name: "1", exact: true }).click();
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

    test("sin fallas graves con las permitidas a la vista y la traza abierta (axe)", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(L.path);
      await page.getByRole("switch", { name: L.showAllowed }).click();
      await page.locator('#decisiones button[data-seq="1416"]').click();
      await page.locator("#decisiones summary").click();
      await expect(page.locator("#decisiones details")).toHaveAttribute("open", "");
      // Cada tarjeta nueva aparece con un fundido: se mide cuando ya es opaca.
      await expect(page.locator("#decisiones article").locator("xpath=..")).toHaveCSS("opacity", "1");
      const r = await new AxeBuilder({ page }).include("#decisiones").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0]?.target.join(" ")})`)).toEqual([]);
    });
  });
}

test("enlace directo a un evento abre su explicación, y cambiar de idioma la conserva", async ({ page }) => {
  await page.goto("/#evento-1416");
  await expect(page.locator('button[data-seq="1416"]')).toHaveAttribute("aria-pressed", "true");
  const card = page.locator("#decisiones article");
  await expect(card).toBeInViewport();
  await expect(card).toContainText("Texto de un modelo de lenguaje");
  await expect(card).toContainText("El texto habla de frenar a un atacante");
  await page.getByRole("navigation").getByRole("link", { name: /English/ }).click();
  await expect(page).toHaveURL(/\/en#evento-1416$/);
  await expect(page.locator('button[data-seq="1416"]')).toHaveAttribute("aria-pressed", "true");
  await expect(card).toContainText("The text talks about stopping an attacker");
  await expect(card).toBeInViewport();
});

test("un enlace a un evento deja el título de la tarjeta completo bajo la barra", async ({ page }) => {
  for (const url of ["/#evento-456", "/en#evento-676"]) {
    await page.goto("about:blank");
    await page.goto(url);
    const title = page.locator("#decisiones article h3");
    await expect(title).toBeInViewport({ ratio: 0.99 });
    // Se mide cuando ya no se mueve nada: la entrada del panel dura 300 ms y antes empujaba la tarjeta bajo la barra.
    await page.waitForTimeout(1200);
    const [top, bar] = await page.evaluate(() => [document.querySelector("#decisiones article h3")!.getBoundingClientRect().top, document.querySelector("header")!.getBoundingClientRect().bottom]);
    expect(top, url).toBeGreaterThanOrEqual(bar);
  }
});

test("«Reiniciar» y «Ver el final» conservan el foco del teclado", async ({ page }) => {
  await page.goto("/");
  for (const name of ["Reiniciar", "Ver el final"]) {
    const button = page.getByRole("button", { name });
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect(button).toBeFocused();
  }
});

test("enlace directo a una permitida la muestra, rotulada como reconstruida", async ({ page }) => {
  await page.goto("/#evento-1123");
  await expect(page.getByRole("switch", { name: "Ver también las permitidas" })).toHaveAttribute("aria-checked", "true");
  const card = page.locator("#decisiones article");
  await expect(card.locator("h3")).toHaveText("Permitido en el evento 1123");
  await expect(card).toContainText("Reconstruida de las señales grabadas");
  await expect(card).toBeInViewport();
});

test("enlace directo a un evento sin decisión lleva a la tarjeta que explica por qué no la hubo", async ({ page }) => {
  await page.goto("/#evento-1657");
  await expect(page.locator("#repeticion")).toContainText("Evento #1657 · miércoles");
  const card = page.locator("#decisiones article");
  await expect(card).toContainText("la cuenta u003 estaba congelada desde el bloqueo del evento 1653");
  await expect(card).toBeInViewport();
  // Un retiro que dependió solo de la memoria sí pasó por el Investigador: no se titula «sin decisión».
  await page.goto("/#evento-267");
  await expect(card.locator("h3")).toHaveText("Evento 267: pasó, sin detalle grabado");
  await expect(card).toBeInViewport();
});

test("las semillas locales también muestran sus permitidas, sin rótulo de reconstrucción", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radiogroup", { name: "Escenario" }).getByRole("radio", { name: "3", exact: true }).click();
  await expect(page.locator("#repeticion")).toContainText("(semilla 1337), repetida en local");
  await page.getByRole("switch", { name: "Ver también las permitidas" }).click();
  const dec = page.locator("#decisiones");
  await expect(dec.locator('svg[aria-label="Permitido"]').first()).toBeVisible();
  await expect(dec).not.toContainText("Reconstruidas de las señales grabadas");
  // La única pérdida con memoria en la semilla 1337 no se ve como un cliente normal: punto rojo y aviso del robo.
  const step = dec.locator('button[data-seq="720"]');
  await expect(step.getByRole("img", { name: "Permitido: paso del atacante" })).toBeVisible();
  await step.click();
  await expect(dec.locator("article")).toContainText("Retiro del atacante: se llevó $4,500.");
});

test("Atrás desde «Cómo funciona» vuelve a la portada aunque antes se usó un ancla", async ({ page }) => {
  await page.goto("/");
  // El ancla se toca con un enlace nativo de la página, como los de la barra.
  await page.evaluate(() => document.querySelector<HTMLAnchorElement>('a[href="#repeticion"]')!.click());
  await expect(page).toHaveURL(/\/#repeticion$/);
  // En escritorio el enlace está en la barra; en celular, bajo los botones de la portada.
  await page.getByRole("link", { name: "Cómo funciona" }).filter({ visible: true }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cómo funciona Mou Memory");
  await page.goBack();
  await expect(page).toHaveURL(/\/#repeticion$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Agentes antifraude que recuerdan al atacante.");
  // Y vuelve a la sección donde estabas, no al principio de la portada.
  await expectAtTop(page, "#repeticion");
});

test("un enlace a una sección que se pinta tarde lleva a ella", async ({ page }) => {
  await page.goto("/#decisiones");
  await expect(page.locator("#decisiones h2")).toBeInViewport();
});

/** La sección queda pegada bajo la barra (scroll-padding-top: 72px), no a medio camino. */
async function expectAtTop(page: Page, selector: string) {
  await expect.poll(() => page.locator(selector).evaluate((el) => Math.abs(el.getBoundingClientRect().top - 72) <= 8)).toBe(true);
}

test("un enlace a la repetición la deja arriba, aunque al cargar solo estaba su esqueleto", async ({ page }) => {
  await page.goto("/#repeticion");
  await expectAtTop(page, "#repeticion");
});

test("desde «Cómo funciona», el menú lleva a una sección de la portada", async ({ page, isMobile }) => {
  await page.goto("/como-funciona");
  // «Decisiones» está solo en el menú del celular; en la barra su lugar es del centro de control.
  if (!isMobile) {
    await page.getByRole("navigation").getByRole("link", { name: "Repetición" }).click();
    return expect(page.locator("#repeticion h2")).toBeInViewport();
  }
  await page.getByRole("button", { name: "Menú" }).click();
  await page.getByRole("navigation").getByRole("link", { name: "Decisiones" }).click();
  await expect(page.locator("#decisiones h2")).toBeInViewport();
});

test("la barra lleva al centro de control y cabe en una línea", async ({ page, isMobile }) => {
  test.skip(isMobile, "en celular va en el menú");
  for (const [path, name, href] of [["/", "Centro de control", "/centro"], ["/en", "Control center", "/en/control-center"], ["/como-funciona", "Centro de control", "/centro"], ["/en/how-it-works", "Control center", "/en/control-center"]] as const) {
    await page.goto(path);
    const nav = page.getByRole("navigation");
    for (const width of [768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
      // Aire entre el logo y el primer enlace: si falta, el logo ya se está encogiendo.
      const air = (await nav.getByRole("link", { name, exact: true }).boundingBox())!.x - (await nav.getByRole("link", { name: "Mou Memory" }).boundingBox().then((b) => b!.x + b!.width));
      expect(air, `${path} a ${width}`).toBeGreaterThan(8);
      await noOverflow(page);
    }
  }
});

test("en celular, «Cómo funciona» también está en la portada", async ({ page, isMobile }) => {
  await page.goto("/");
  const link = page.locator("#inicio").getByRole("link", { name: "Cómo funciona" });
  if (!isMobile) return expect(link).toBeHidden();
  await link.click();
  await expect(page).toHaveURL(/\/como-funciona$/);
});

test("en celular, el menú abre las secciones y se cierra al elegir una", async ({ page, isMobile }) => {
  test.skip(!isMobile, "en escritorio las secciones están en la barra");
  await page.goto("/");
  const button = page.getByRole("button", { name: "Menú" });
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("navigation").getByRole("link", { name: "Meko" }).click();
  await expect(page).toHaveURL(/#meko$/);
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#meko h2")).toBeInViewport();
});

test("con el celular en horizontal, el menú se puede recorrer hasta el último enlace", async ({ page, isMobile }) => {
  test.skip(!isMobile, "en escritorio no hay menú");
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/en");
  await page.getByRole("button", { name: "Menu" }).click();
  const last = page.getByRole("navigation").getByRole("link", { name: "GitHub" }).last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 0.99 });
});

test("a 320 px ninguna página desborda y las cifras del héroe no se enciman", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  for (const path of ["/", "/en", "/como-funciona", "/en/how-it-works"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await noOverflow(page);
  }
  for (const path of ["/", "/en"]) {
    await page.goto(path);
    const fits = await page.locator("#inicio dd.fig-1").evaluateAll((els) => els.every((e) => e.scrollWidth <= e.clientWidth + 1));
    expect(fits).toBe(true);
  }
});

test("cambiar de idioma conserva las secciones nuevas de la portada", async ({ page }) => {
  await page.goto("/#dificil");
  await page.getByRole("navigation").getByRole("link", { name: /English/ }).click();
  await expect(page).toHaveURL(/\/en#dificil$/);
});

test("un enlace a «Revísalo tú mismo» lleva a la sección aunque se pinte tarde", async ({ page }) => {
  await page.goto("/#revisa");
  await expect(page.locator("#revisa h2")).toBeInViewport();
});

test("la 404 tiene marca y salida, en los dos idiomas", async ({ page }) => {
  const r = await page.goto("/no-existe");
  expect(r?.status()).toBe(404);
  await expect(page.getByRole("link", { name: "Volver al inicio" })).toBeVisible();
  await expect(page.getByText("Page not found.")).toBeVisible();
  await expect(page.getByRole("link", { name: "English version" })).toHaveAttribute("href", "/en");
});

for (const P of [
  { path: "/como-funciona", lang: "es", h1: "Cómo funciona Mou Memory", centro: ["Centro de control", "/centro"], cta: "Ver la repetición", play: "Reproducir", home: "/", twitter: "Cómo funciona | Mou Memory" },
  { path: "/en/how-it-works", lang: "en", h1: "How Mou Memory works", centro: ["Control center", "/en/control-center"], cta: "Watch the replay", play: "Play", home: "/en", twitter: "How it works | Mou Memory" },
] as const) {
  test(`${P.path}: caso real y enlaces`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(P.path);
    await expect(page.locator("html")).toHaveAttribute("lang", P.lang);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(P.h1);
    // Al compartirla en X se ve esta página y no la portada.
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", P.twitter);
    const caso = page.locator("#caso-titulo").locator("xpath=..");
    await expect(caso).toContainText("$6,400");
    await expect(caso).toContainText("$12,500");
    await noOverflow(page);
    await expect(page.locator("main").getByRole("link", { name: P.centro[0] })).toHaveAttribute("href", P.centro[1]);
    await page.getByRole("link", { name: P.cta }).click();
    await expect(page).toHaveURL(new RegExp(`${P.home === "/" ? "/" : "/en"}#repeticion$`));
    await expect(page.getByRole("button", { name: P.play })).toBeVisible();
  });

  test(`${P.path}: sin fallas graves de accesibilidad (axe)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(P.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(P.h1);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  });
}

for (const path of ["/", "/en", "/como-funciona", "/en/how-it-works"]) {
  test(`${path} en modo oscuro: contraste y sin fallas graves (axe)`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await page.goto(path);
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(18, 19, 18)");
    if (path === "/" || path === "/en") await expect(page.locator("#decisiones article").locator("xpath=..")).toHaveCSS("opacity", "1");
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0]?.target.join(" ")})`)).toEqual([]);
  });
}
