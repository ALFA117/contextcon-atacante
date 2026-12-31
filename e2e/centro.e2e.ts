import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// El centro de control de punta a punta, como lo usaría un analista: ver, decidir, buscar, atacar y subir su archivo.

const btn = (page: Page, name: string | RegExp) => page.getByRole("button", { name }).filter({ visible: true }).first();
const tab = (page: Page, name: string | RegExp) => page.getByRole("tab", { name }).filter({ visible: true }).first();

/** Abre la consola quieta: por sí sola arranca en marcha, y aquí se avanza a mano. */
async function open(page: Page, path = "/centro") {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path);
  await expect(btn(page, path === "/centro" ? /^Seguir/ : /^Resume/)).toBeVisible();
  return errors;
}
/** Al terminar, un clic inmediato se ignora a propósito. */
async function again(page: Page) {
  await expect(btn(page, "Que vuelva la banda")).toBeVisible();
  await page.waitForTimeout(850);
  await btn(page, "Que vuelva la banda").click();
}
/** Avanza hasta que el caso abierto sea el que se busca. */
async function until(page: Page, text: string | RegExp) {
  for (let i = 0; i < 14; i++) {
    await btn(page, /^Siguiente caso/).click();
    if (await page.getByText(text).filter({ visible: true }).count()) return;
  }
  throw new Error(`No apareció el caso ${text}`);
}

test("abre en marcha y se puede pausar", async ({ page }) => {
  await page.goto("/centro");
  await expect(btn(page, /^Pausar/)).toBeVisible();
  await expect(page.getByText(/^[1-9][\d,]* de 1,998$/)).toBeVisible();
  await btn(page, /^Pausar/).click();
  const at = await page.getByText(/de 1,998$/).textContent();
  await page.waitForTimeout(400);
  expect(await page.getByText(/de 1,998$/).textContent()).toBe(at);
});

test("la portada lleva al centro de control y de regreso", async ({ page }) => {
  await page.goto("/");
  await page.locator("#inicio").getByRole("link", { name: "Centro de control" }).click();
  await expect(page).toHaveURL(/\/centro$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Centro de control");
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Agentes antifraude que recuerdan al atacante.");
});

test("sin decidir nada da las cifras publicadas y la banda vuelve a entrar igual", async ({ page, isMobile }) => {
  const errors = await open(page);
  for (let i = 0; i < 15 && !(await btn(page, "Que vuelva la banda").isVisible()); i++) await btn(page, /^Siguiente caso|^Empezar/).click();
  await expect(page.getByText("1,998 de 1,998")).toBeVisible();
  const money = page.locator('.cc-money dd');
  await expect(money).toHaveText(["$0", "$84,500"]);
  await expect(page.getByText("no confirmaste ningún patrón").first()).toBeVisible();
  // Lo que no pasó porque la cuenta ya estaba congelada se ve en la tabla, sin decir de quién era.
  if (!isMobile) await expect(page.getByRole("button", { name: "En pausa: abrir el caso" }).first()).toBeVisible();
  await expect(page.locator("li").filter({ hasText: /por revisar/ })).toHaveCount(12);
  await again(page);
  for (let i = 0; i < 25 && !(await page.getByText("La banda entró a").first().isVisible()); i++) await btn(page, /^Siguiente caso/).click();
  await expect(page.getByText(/no confirmaste su aparato/).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("confirmar la granja se recuerda en la semana 2", async ({ page }) => {
  await open(page);
  await until(page, "El mismo aparato, nuevo en 3 cuentas o más");
  await expect(page.locator("mark").first()).toHaveText("recordado, de hace 2 h 51 min");
  await btn(page, /^Sí es fraude/).click();
  await expect(page.getByText("Los agentes ya reconocen dev-07d33f")).toBeVisible();
  await expect(page.getByText("Acertaste:")).toBeVisible();
  for (let i = 0; i < 15 && !(await btn(page, "Que vuelva la banda").isVisible()); i++) await btn(page, /^Siguiente caso/).click();
  await again(page);
  await expect(page.getByText("Una semana después.").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("Semana 2")).toBeVisible();
  await until(page, "recordado de la semana 1");
  for (let i = 0; i < 25 && !(await page.getByText("La banda entró a").first().isVisible()); i++) await btn(page, /^Siguiente caso/).click();
  await expect(page.getByText("La banda entró a 0 cuentas con el mismo aparato. Sin lo que confirmaste habría entrado a 2.").first()).toBeVisible();
});

test("liberar aparta las señales y se puede cambiar la decisión", async ({ page }) => {
  await open(page);
  await until(page, "El mismo aparato, nuevo en 3 cuentas o más");
  await btn(page, /^Es un cliente/).click();
  await expect(page.getByText(/^u033 puede seguir/)).toBeVisible();
  await expect(page.getByText("Fallaste:")).toBeVisible();
  await btn(page, "Cambiar decisión").click();
  await expect(page.getByText("La cuenta u033 queda congelada.")).toBeVisible();
});

test("busca un aparato con una pregunta", async ({ page }) => {
  await open(page);
  await until(page, "El mismo aparato, nuevo en 3 cuentas o más");
  await tab(page, "Buscar").click();
  await page.getByLabel("Cuenta, aparato, IP o red").fill("¿qué saben de dev-07d33f?");
  await page.getByLabel("Cuenta, aparato, IP o red").press("Enter");
  await expect(page.getByRole("heading", { name: "Aparato dev-07d33f" })).toBeVisible();
  await expect(page.getByText("3 señales en 4 eventos, a lo largo de 2 h 51 min.").or(page.getByText(/3 señales en \d eventos, a lo largo de 2 h 51 min\./)).first()).toBeVisible();
  await page.getByLabel("Cuenta, aparato, IP o red").fill("u999");
  await btn(page, "Buscar").click();
  await expect(page.getByText("Nadie ha visto «u999»")).toBeVisible();
});

test("tu ataque entra entre los clientes y la memoria lo frena", async ({ page }) => {
  await open(page);
  await tab(page, "Atacar").click();
  await btn(page, "Lanzar ataque").click();
  await expect(page.getByText("Tu ataque está en marcha.")).toBeVisible();
  await btn(page, "Ver el resultado").click();
  await expect(page.getByText("Te atraparon en la jugada 3.")).toBeVisible();
  await expect(page.getByText(/^Te llevaste \$0\./)).toBeVisible();
});

test("el ladrón paciente: el resultado dice qué pasó sin memoria y por qué", async ({ page }) => {
  const errors = await open(page);
  await tab(page, "Atacar").click();
  const pick = (name: string) => page.getByRole("radio", { name }).filter({ visible: true }).first().click();
  const launch = async () => {
    await btn(page, "Lanzar ataque").click();
    await btn(page, "Ver el resultado").click();
  };
  await pick("El ladrón paciente");
  await expect(page.getByText(/sin accesos en las 11 horas anteriores, si la hay/)).toBeVisible();
  await launch();
  await expect(page.getByText("Te atraparon en la jugada 5.")).toBeVisible();
  await expect(page.getByText("Te llevaste $0. Sin memoria te habrías llevado $14,000.")).toBeVisible();
  // Otra vez, sin espera: la memoria ya tenía bloqueada tu red; un agente solo ve la fuerza bruta hasta el quinto intento.
  await btn(page, "Armar otro").click();
  await pick("2 min");
  await launch();
  await expect(page.getByText("Sin memoria también te atraparon, pero en la jugada 5.")).toBeVisible();
  // Desde México nadie lo ve, y se explica por qué.
  await btn(page, "Armar otro").click();
  await pick("México");
  await expect(page.getByText(/sin accesos en las 11 horas anteriores/)).toBeHidden();
  await launch();
  await expect(page.getByText("Nadie te atrapó. Es un límite real de las reglas.")).toBeVisible();
  await expect(page.getByText(/Las tuyas salieron del país de cada cliente/)).toBeVisible();
  expect(errors).toEqual([]);
});

test("si la cuenta ya estaba congelada por otro caso, no dice que te atraparon", async ({ page }) => {
  await open(page);
  await tab(page, "Atacar").click();
  for (const name of ["El ladrón paciente", "México"]) await page.getByRole("radio", { name }).filter({ visible: true }).first().click();
  await btn(page, "Lanzar ataque").click();
  await btn(page, "Ver el resultado").click();
  await expect(page.getByText("Nadie te detectó: la cuenta u033 ya estaba congelada por otro caso.")).toBeVisible();
  await expect(page.getByText(/^Te atraparon/)).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "En pausa" }).first()).toBeVisible();
});

test("un caso de la corrida lleva a su traza en Meko, también después de lanzar un ataque", async ({ page }) => {
  await open(page, "/en/control-center");
  await tab(page, "Attack").click();
  await btn(page, "Launch attack").click();
  await btn(page, "Skip to the result").click();
  await tab(page, /^Cases/).click();
  const trace = page.getByRole("link", { name: "see its trace" });
  // El ataque recorre los eventos que siguen: el enlace conserva el número original.
  await page.getByRole("button", { name: /^u005 Attempt blocked/ }).click();
  await expect(trace).toHaveAttribute("href", "/en#evento-313");
  await btn(page, "All cases").click();
  await page.getByRole("slider").focus();
  await page.keyboard.press("End");
  await tab(page, /^Cases/).click();
  await page.getByRole("button", { name: /^u003 .*blocked/ }).first().click();
  await expect(trace).toHaveAttribute("href", "/en#evento-1653");
});

test("la nota honesta se ve una sola vez, y en el celular cerca del título", async ({ page, isMobile }) => {
  await open(page);
  const note = page.getByText(/memoria local, con las mismas reglas de la corrida publicada/i).filter({ visible: true });
  await expect(note).toHaveCount(1);
  await expect(note).toBeInViewport();
  if (isMobile) expect((await note.boundingBox())!.y).toBeLessThan(200);
  await tab(page, "Archivo").click();
  await btn(page, "Usar el ejemplo con ataque").click();
  await expect(page.getByText(/^eventos-ejemplo\.json:/)).toBeVisible();
  await expect(note).toHaveCount(1);
  await expect(note).toContainText("Tus datos no salen de este navegador.");
});

test("lee un archivo propio y explica lo que falla", async ({ page }) => {
  await open(page);
  await tab(page, "Archivo").click();
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({ name: "malo.json", mimeType: "application/json", buffer: Buffer.from("{no") });
  await expect(page.getByRole("alert").filter({ hasText: "no es JSON válido" })).toBeVisible();
  await input.setInputFiles({ name: "vacio.json", mimeType: "application/json", buffer: Buffer.from('[{"ts":"ayer"}]') });
  await expect(page.getByRole("alert").filter({ hasText: "evento 1 del archivo" })).toBeVisible();
  await input.setInputFiles("examples/eventos-ejemplo.json");
  await expect(page.getByText(/^eventos-ejemplo\.json: \d+ eventos/)).toBeVisible();
  await btn(page, "Correr mis eventos").click();
  for (let i = 0; i < 9 && !(await page.getByText("Terminó tu archivo.").first().isVisible()); i++) await btn(page, /^Siguiente caso/).click();
  // Uno malo no se lleva el que ya estaba corriendo.
  await tab(page, "Archivo").click();
  await input.setInputFiles({ name: "malo.json", mimeType: "application/json", buffer: Buffer.from("{no") });
  await expect(page.getByRole("alert").filter({ hasText: "no es JSON válido" })).toBeVisible();
  await expect(btn(page, "Volver a la corrida de ejemplo")).toBeVisible();
  await page.waitForTimeout(850);
  await btn(page, "Empezar de cero").click();
  // Vuelve a empezar su archivo, no el ejemplo.
  await expect(page.getByText("Tu archivo", { exact: true })).toBeVisible();
  await tab(page, "Archivo").click();
  await btn(page, "Volver a la corrida de ejemplo").click();
  await expect(page.getByText("0 de 1,998")).toBeVisible();
});

test("una búsqueda sin resultado no deja muerto el panel, y ofrece los que empiezan igual", async ({ page }) => {
  await open(page);
  await tab(page, "Buscar").click();
  const field = page.getByLabel("Cuenta, aparato, IP o red");
  await field.fill("u03");
  await field.press("Enter");
  await expect(page.getByText(/datos empiezan con «u03»/)).toBeVisible();
  await btn(page, "u034").click();
  await expect(page.getByRole("heading", { name: /Cuenta u034/ })).toBeVisible();
  await field.fill("¿quién es el ladrón?");
  await field.press("Enter");
  await expect(page.getByText(/^Escribe una cuenta, un aparato o una red, por ejemplo/)).toBeVisible();
});

test("con teclado, el foco sigue al abrir, decidir y volver", async ({ page, isMobile }) => {
  test.skip(isMobile, "sin teclado");
  await open(page);
  const line = page.getByRole("button", { name: /^u005 Intento bloqueado/ });
  await line.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#cc-caso")).toBeFocused();
  await btn(page, /^Sí es fraude/).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#cc-hecho")).toBeFocused();
  await btn(page, "Todos los casos").focus();
  await page.keyboard.press("Enter");
  await expect(line).toBeFocused();
});

test("el final se ve desde cualquier vista, y la línea de tiempo llega hasta él", async ({ page }) => {
  await open(page);
  await tab(page, "Buscar").click();
  await page.getByRole("slider").focus();
  await page.keyboard.press("End");
  await expect(page.getByText("1,998 de 1,998")).toBeVisible();
  await expect(page.locator("p").filter({ hasText: /^Terminaron los tres días/ }).first()).toBeVisible();
  // El botón principal es el mismo: conserva el foco al cambiar lo que hace.
  await page.waitForTimeout(850);
  await btn(page, "Que vuelva la banda").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Semana 2")).toBeVisible();
  await expect(page.locator("#cc-main")).toBeFocused();
});

test("un clic de más en «Siguiente caso» al terminar no borra lo decidido", async ({ page }) => {
  await open(page);
  await btn(page, /^Siguiente caso/).click();
  await btn(page, /^Sí es fraude/).click();
  const box = (await btn(page, /^Siguiente caso/).boundingBox())!;
  const x = box.x + box.width / 2;
  for (let i = 0; i < 16 && !(await page.getByText("1,998 de 1,998").isVisible()); i++) {
    const now = (await btn(page, /^Siguiente caso/).boundingBox())!;
    await page.mouse.click(x, now.y + now.height / 2);
    await page.waitForTimeout(60);
  }
  await expect(page.getByText("1,998 de 1,998")).toBeVisible();
  await expect(page.locator("#cc-fin")).toBeFocused();
  const main = (await page.locator("#cc-main").boundingBox())!;
  await page.mouse.click(x, main.y + main.height / 2);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1000);
  await page.keyboard.press("Enter");
  await expect(page.getByText("1,998 de 1,998")).toBeVisible();
});

test("en el celular, lo que sigue después de decidir no queda bajo la barra", async ({ page, isMobile }) => {
  test.skip(!isMobile, "solo en el celular");
  for (const [width, height] of [[390, 844], [412, 915], [360, 800]]) {
    await page.setViewportSize({ width, height });
    await open(page);
    await btn(page, /^Siguiente caso/).click();
    await btn(page, /^Siguiente caso/).click();
    await btn(page, /^Sí es fraude/).click();
    const next = (await btn(page, "Siguiente por revisar").boundingBox())!;
    const dock = (await page.locator(".cc-dock").boundingBox())!;
    expect(next.y + next.height).toBeLessThanOrEqual(dock.y);
  }
});

test("el foco no se pierde cuando desaparece lo que se pulsó", async ({ page }) => {
  await open(page);
  const enter = async (name: string | RegExp) => {
    await btn(page, name).focus();
    await page.keyboard.press("Enter");
  };
  if (await btn(page, "Bloqueo: abrir el caso").isVisible()) {
    await enter("Bloqueo: abrir el caso");
    await expect(page.locator("#cc-caso")).toBeFocused();
    await page.locator("#cc-caso ~ p .cc-id").first().focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#cc-a")).toBeFocused();
  }
  await enter("Empezar de cero");
  await expect(page.locator("#cc-main")).toBeFocused();
  await tab(page, "Archivo").click();
  await btn(page, "Usar el ejemplo con ataque").click();
  await enter("Correr mis eventos");
  await expect(page.locator("#cc-casos")).toBeFocused();
  await tab(page, "Archivo").click();
  await enter("Volver a la corrida de ejemplo");
  await expect(page.locator("#cc-archivo")).toBeFocused();
});

test("en el celular cada vista empieza por arriba", async ({ page, isMobile }) => {
  test.skip(!isMobile, "en la computadora cada zona se desplaza sola");
  await open(page);
  await page.getByRole("slider").focus();
  await page.keyboard.press("End");
  await expect(page.getByText("1,998 de 1,998")).toBeVisible();
  await page.evaluate(() => scrollTo({ top: 900, behavior: "instant" }));
  await tab(page, "Atacar").click();
  await expect(page.getByRole("heading", { name: "Ataca tú" })).toBeInViewport();
  // La franja del final queda a la vista, no detrás del reloj.
  await expect.poll(() => page.evaluate(() => document.getElementById("cc-fin")!.getBoundingClientRect().top - document.getElementById("cc-main")!.closest("[role=group]")!.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(-1);
});

test("los atajos funcionan, no estorban al escribir y se apagan", async ({ page, isMobile }) => {
  test.skip(isMobile, "sin teclado");
  await open(page);
  await page.keyboard.press("n");
  await expect(btn(page, "Todos los casos")).toBeVisible();
  await page.keyboard.press("1");
  await expect(btn(page, "Cambiar decisión")).toBeVisible();
  await page.keyboard.press("/");
  await expect(page.locator("#cc-q")).toBeFocused();
  await page.keyboard.type("pn1");
  await expect(page.locator("#cc-q")).toHaveValue("pn1");
  await expect(btn(page, /^Seguir/)).toBeVisible();
  await page.getByLabel("Atajos de teclado").uncheck();
  await page.keyboard.press("p");
  await expect(btn(page, /^Seguir/)).toBeVisible();
});

test("nada mueve lo que se está leyendo: el caso abierto no cambia solo", async ({ page }) => {
  await open(page);
  await btn(page, /^Siguiente caso/).click();
  const title = await page.locator("ol[aria-label=Suma]").innerText();
  await btn(page, /^Seguir/).click();
  await expect(tab(page, /^Casos\s*2/)).toBeVisible({ timeout: 20_000 });
  expect(await page.locator("ol[aria-label=Suma]").innerText()).toBe(title);
});

for (const scheme of ["light", "dark"] as const)
  test(`accesible en ${scheme === "light" ? "claro" : "oscuro"} (axe)`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await until(page, "El mismo aparato, nuevo en 3 cuentas o más");
    for (const name of [/^Casos/, "Buscar", "Atacar", "Archivo"]) {
      await tab(page, name).click();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${name} ${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
    }
  });

for (const [path, w] of [["/centro", 320], ["/en/control-center", 320], ["/en/control-center", 390], ["/centro", 768], ["/en/control-center", 1280]] as const)
  test(`cabe sin desplazarse de lado: ${path} a ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await open(page, path);
    // Con las cifras más largas: $84,500 sin memoria.
    await page.getByRole("slider").focus();
    await page.keyboard.press("End");
    await expect(page.getByText("$84,500").filter({ visible: true }).first()).toBeVisible();
    for (const t of await page.getByRole("tab").filter({ visible: true }).all()) {
      await t.click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() => [...document.querySelectorAll("main button, main a, main select, main input:not([type=file],[type=checkbox])")].filter((e) => e.getClientRects().length && !e.matches(".cc-id, p a") && innerWidth < 1280 && e.getBoundingClientRect().height < 40).map((e) => e.textContent));
      expect(small).toEqual([]);
    }
  });
