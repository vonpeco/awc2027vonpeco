import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("demo mode uses fictional MAL data and isolated browser storage", async () => {
  const app = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
  assert.match(app, /VITE_AWC_DEMO_MODE === "true"/);
  assert.match(app, /window\.location\.hostname\.endsWith\("\.vercel\.app"\)/);
  assert.match(app, /awc2027-vonpeco-preview-workspace-v2/);
  assert.match(app, /const all = demoEntries/);
  assert.match(app, /Misiones de ejemplo/);
  assert.match(app, /demo-mission-assignment/);
  assert.match(app, /demo-mission-validation/);
  assert.match(app, /demo-mission-automatic/);
  assert.match(app, /La búsqueda externa de MAL está desactivada en la demostración/);
  assert.match(app, /La sincronización en la nube está desactivada en la vista de demostración/);
});

test("preview build can use the domain root without changing the Pages default", async () => {
  const config = await readFile(new URL("../vite.config.ts", import.meta.url), "utf8");
  const entry = await readFile(new URL("../src/main.tsx", import.meta.url), "utf8");
  assert.match(config, /env\.VERCEL === "1"/);
  assert.match(config, /env\.VITE_BASE_PATH \|\| "\/awc2027vonpeco\/"/);
  assert.match(entry, /VITE_AWC_DEMO_MODE !== "true"/);
  assert.match(entry, /!window\.location\.hostname\.endsWith\("\.vercel\.app"\)/);
  assert.match(entry, /import\.meta\.env\.BASE_URL/);
});
