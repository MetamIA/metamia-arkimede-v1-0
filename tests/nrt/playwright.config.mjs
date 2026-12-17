// Configurazione delle NRT MetamIA (motore standard del framework: non modificare, cambia piano.json).
import { defineConfig } from "@playwright/test";

// sessione dell'utente di prova per i prodotti con login (esegui.mjs, piano.accesso)
const sessione = process.env.NRT_STATO ? { storageState: process.env.NRT_STATO } : {};

export default defineConfig({
  testDir: "./motore",
  testMatch: /\.spec\.mjs$/,
  outputDir: "./esiti/artefatti",
  snapshotPathTemplate: "{testDir}/../baseline/schermate/{arg}{ext}",
  fullyParallel: false,
  workers: Number(process.env.NRT_WORKERS || 2),
  timeout: 120000,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "esiti/ultimo.json" }], ["html", { outputFolder: "esiti/report", open: "never" }]],
  use: {
    headless: true,
    viewport: { width: 1440, height: 900 },
    locale: "it-IT",
    timezoneId: "Europe/Rome",
    ignoreHTTPSErrors: true,
    launchOptions: { executablePath: process.env.NRT_CHROMIUM || undefined },
  },
  projects: [
    { name: "statico", testMatch: /(^|\/)(struttura|sicurezza-statica)\.spec\.mjs$/ },
    { name: "applicazione", testMatch: /(^|\/)(api|esperienza|flussi|sicurezza)\.spec\.mjs$/, use: sessione },
    // la raffica sul limite di richieste per ultima, da sola (raffica.spec.mjs)
    { name: "raffica", testMatch: /(^|\/)raffica\.spec\.mjs$/, dependencies: ["applicazione"], use: sessione },
  ],
});
