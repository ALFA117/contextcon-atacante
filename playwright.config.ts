import { defineConfig, devices } from "@playwright/test";

// Pruebas de punta a punta sobre el build de producción: lo que haría un jurado en escritorio y en celular.
const PORT = 3119;

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
    // Safari y Firefox pesan otra descarga: se piden con NAVEGADORES=todos y la CI los corre en su propio trabajo.
    ...(process.env.NAVEGADORES === "todos"
      ? [
          { name: "safari", use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } } },
          { name: "iphone", use: { ...devices["iPhone 15"] } },
          // Sin axe: el Firefox de Playwright se cierra durante ese análisis. La accesibilidad se mide en los otros cuatro.
          { name: "firefox", grepInvert: /\(axe\)/, use: { ...devices["Desktop Firefox"], viewport: { width: 1440, height: 900 } } },
        ]
      : []),
  ],
  webServer: { command: `pnpm start -p ${PORT}`, port: PORT, reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
