import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  // Um teste travado para em 2 min em vez de consumir o teto de 20 min do job
  // inteiro (medido em 2026-12-24: a suite passou 19 min sem fechar nenhuma
  // tela e o job foi cancelado sem dizer qual teste travou).
  timeout: 120_000,
  use: {
    baseURL: "http://127.0.0.1:8099",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
    },
    {
      name: "mobile-chrome",
      use: { ...devices["Pixel 5"] },
    },
  ],
  webServer: {
    // Porta dedicada: 8080 fica para o dev server do produto e pode estar ocupada
    // por outro projeto na mesma máquina (foi o que fez a suíte testar outro app).
    //
    // Na CI o servidor é o **build de produção** (`vite preview`), não o dev server.
    // Motivo medido em 2026-12-02: o dev server entrega ESM sem `manualChunks`, então
    // erro de ordem entre chunks não aparece nele. Um desses erros deixou o site em
    // tela branca (`#root` com 0 filhos, `Cannot access 'M' before initialization`)
    // enquanto a suíte E2E passava verde — ela testava o dev server, que é outro
    // artefato. Quem decide se o usuário vê a tela é o build, e é o build que a CI
    // precisa abrir. Localmente segue o dev server, que é mais rápido para iterar.
    command: process.env.CI
      ? // `--host 127.0.0.1` de proposito: o `server.host: "::"` do vite.config vale
        // tambem para o preview, e em runner sem IPv6 isso morre com
        // `EAFNOSUPPORT: address family not supported :::8099` (medido neste container).
        "npm run build && node scripts/e2e/preview-sem-service-worker.mjs"
      : "npm run dev -- --port 8099 --strictPort",
    url: "http://127.0.0.1:8099",
    reuseExistingServer: !process.env.CI,
    // O build leva ~25 s; o padrão de 60 s do Playwright estoura em runner lento.
    timeout: 180_000,
  },
});
