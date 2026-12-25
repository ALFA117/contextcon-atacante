import { expect, test, type Page } from "@playwright/test";

// Lo que pasa cuando algo sale mal en plena demo: red lenta o caída, un archivo roto, un enlace mal escrito.

const scenario = (page: Page, n: string) => page.getByRole("radiogroup", { name: "Escenario" }).getByRole("radio", { name: n, exact: true });
const rep = (page: Page) => page.locator("#repeticion");

test("si falla el escenario 2, se sigue viendo el 1 con un aviso, y al volver la red se puede reintentar", async ({ page }) => {
  let down = true;
  await page.route("**/runs/seed-7.json", (r) => (down ? r.abort() : r.continue()));
  await page.goto("/");
  await expect(rep(page)).toContainText("$84,500");
  await scenario(page, "2").click();
  await expect(rep(page).getByRole("alert")).toContainText("No se pudo cargar el escenario 2. Sigues viendo el 1");
  await expect(scenario(page, "1")).toHaveAttribute("aria-checked", "true");
  await expect(rep(page)).toContainText("$84,500");
  await expect(page.locator("#decisiones article")).toBeVisible();

  down = false;
  await rep(page).getByRole("alert").getByRole("button", { name: "Reintentar" }).click();
  await expect(scenario(page, "2")).toHaveAttribute("aria-checked", "true");
  await expect(rep(page).getByRole("alert")).toHaveCount(0);
  await expect(rep(page)).toContainText("(semilla 7), repetida en local");
});

test("con la red lenta, el botón marca el escenario que se ve y avisa que el otro viene en camino", async ({ page }) => {
  let release = () => {};
  const gate = new Promise<void>((r) => (release = r));
  await page.route("**/runs/seed-1337.json", async (r) => {
    await gate;
    await r.continue();
  });
  await page.goto("/");
  await expect(rep(page)).toContainText("$84,500");
  await scenario(page, "3").click();
  await expect(rep(page)).toContainText("Cargando el escenario 3…");
  await expect(scenario(page, "1")).toHaveAttribute("aria-checked", "true");
  release();
  await expect(scenario(page, "3")).toHaveAttribute("aria-checked", "true");
  await expect(rep(page)).toContainText("(semilla 1337), repetida en local");
});

test("un archivo de corrida incompleto o una página del wifi muestran el aviso, no una página rota", async ({ page }) => {
  await page.route("**/runs/seed-7.json", (r) => r.fulfill({ json: { seed: 7, events: [], shared: {} } }));
  await page.route("**/runs/seed-1337.json", (r) => r.fulfill({ contentType: "text/html", body: "<html>portal</html>" }));
  await page.goto("/");
  await expect(rep(page)).toContainText("$84,500");
  await scenario(page, "2").click();
  await expect(rep(page).getByRole("alert")).toContainText("está incompleto");
  await scenario(page, "3").click();
  await expect(rep(page).getByRole("alert")).toContainText("quizá tu red pide iniciar sesión");
  await expect(rep(page)).toContainText("$84,500");
});

test("si falla la primera carga, «Repetición» sigue teniendo destino y se puede reintentar", async ({ page }) => {
  let down = true;
  await page.route("**/panel-data.json", (r) => (down ? r.abort() : r.continue()));
  await page.goto("/");
  await expect(rep(page).getByRole("alert")).toContainText("No se pudo cargar la corrida");
  down = false;
  await rep(page).getByRole("button", { name: "Reintentar" }).click();
  await expect(rep(page)).toContainText("$84,500");
});

test("un enlace a un evento que no existe abre la página normal, sin hacer pasar otro por ese", async ({ page }) => {
  await page.goto("/#evento-99999");
  await expect(rep(page)).toContainText("$84,500");
  await expect(page.locator("#decisiones article")).toContainText("1653");
});

test("el aviso de «Repetición terminada» se quita al empezar otra cosa", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Reiniciar" }).click();
  await page.getByRole("button", { name: "Ver el final" }).click();
  await expect(page.getByText("Repetición terminada")).toBeVisible();
  await scenario(page, "2").click();
  await expect(page.getByText("Repetición terminada")).toHaveCount(0);
});

test("liberar un bloqueo no dice que el cliente sigue operando", async ({ page }) => {
  await page.goto("/");
  await page.locator("#decisiones").getByRole("button", { name: "Liberar" }).click();
  await expect(page.locator("#decisiones").getByText("aquí se levantaría el bloqueo").last()).toBeVisible();
});
