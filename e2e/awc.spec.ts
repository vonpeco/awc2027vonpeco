import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const workspaceKey = "awc2027-vonpeco-workspace-v1";
const malOrigin = "https://mal-awc2027.madcapsoru.workers.dev";

async function mockMal(page) {
  await page.route(malOrigin + "/api/animelist**", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ data: [], paging: {} })
  }));
}

test.beforeEach(async ({ page }) => {
  await mockMal(page);
});

test("dashboard and navigation load without enabling MAL writes", async ({ page }) => {
  const malMutations = [];
  page.on("request", request => {
    if (request.url().startsWith(malOrigin + "/api/") &&
        ["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) {
      malMutations.push({ url: request.url(), method: request.method() });
    }
  });

  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Tu challenge, a tu manera." })).toBeVisible();
  await expect(page.getByText("MAL · SOLO LECTURA")).toBeVisible();
  await page.locator("button.nav").filter({ hasText: "Challenges" }).click();
  await expect(page.getByRole("heading", { name: "Tus misiones", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Import" }).click();
  await expect(page.getByRole("heading", { name: "Respaldo de tu espacio AWC" })).toBeVisible();
  expect(malMutations).toEqual([]);
});

test("local workspace survives reload and exports a valid backup", async ({ page }) => {
  await page.goto("./");
  await page.locator("button.nav").filter({ hasText: "Challenges" }).click();

  await page.getByRole("button", { name: /Categoría/ }).click();
  await page.getByPlaceholder("Nombre de la categoría").fill("QA personal");
  await page.getByRole("button", { name: "Crear categoría" }).click();

  await page.getByRole("button", { name: "Nueva misión" }).click();
  await page.getByPlaceholder("Ej. Ver un anime de...").fill("Misión de prueba E2E");
  await page.getByPlaceholder("Requisitos o notas de la misión").fill("Persistencia local");
  await page.locator(".form-panel select").selectOption({ label: "QA personal" });
  await page.getByRole("button", { name: "Guardar misión", exact: true }).click();

  await expect(page.getByText("Misión de prueba E2E")).toBeVisible();
  await page.reload();
  await page.locator("button.nav").filter({ hasText: "Challenges" }).click();
  await expect(page.getByText("Misión de prueba E2E")).toBeVisible();

  await page.getByRole("button", { name: "Import" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Descargar respaldo/ }).click();
  const download = await downloadPromise;
  const path = await download.path();
  const backup = JSON.parse(await readFile(path, "utf8"));
  expect(backup.format).toBe("awc2027-backup");
  expect(backup.missions.some(mission => mission.title === "Misión de prueba E2E")).toBe(true);
  expect(backup.categories.some(category => category.name === "QA personal")).toBe(true);

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: "Import" }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.locator(".import-file input[type=file]").setInputFiles({
    name: "awc2027-test-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup))
  });
  await page.locator("button.nav").filter({ hasText: "Challenges" }).click();
  await expect(page.getByText("Misión de prueba E2E")).toBeVisible();
});

test("corrupt local data is preserved and shown as an emergency recovery copy", async ({ page }) => {
  await page.addInitScript(({ key }) => localStorage.setItem(key, "{not valid json"), { key: workspaceKey });
  await page.goto("./");
  await page.getByRole("button", { name: "Import" }).click();

  await expect(page.getByRole("heading", { name: "Recuperación de emergencia" })).toBeVisible();
  await expect(page.getByText(/guardado automático está pausado/)).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Descargar copia original/ }).click();
  const download = await downloadPromise;
  const raw = await readFile(await download.path(), "utf8");
  expect(raw).toBe("{not valid json");
  expect(await page.evaluate(key => localStorage.getItem(key), workspaceKey)).toBe("{not valid json");
  expect(await page.evaluate(key => localStorage.getItem(key + ".recovery"), workspaceKey)).toBe("{not valid json");
});

test("mobile layout fits a 390px viewport without horizontal page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Tu challenge, a tu manera." })).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
});


test("custom command bundles export and import without altering MAL", async ({ page }) => {
  const malMutations = [];
  page.on("request", request => {
    if (request.url().startsWith(malOrigin + "/api/") &&
        ["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) {
      malMutations.push(request.method());
    }
  });

  await page.goto("./");
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Comandos personalizados" })).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Exportar comandos/ }).click();
  const download = await downloadPromise;
  const bundle = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(bundle.format).toBe("awc2027-commands");
  expect(bundle.version).toBe(1);
  expect(bundle.commands.length).toBeGreaterThan(0);

  page.once("dialog", dialog => dialog.accept());
  await page.locator('label.import-file').filter({ hasText: "Importar comandos" })
    .locator('input[type="file"]').setInputFiles({
      name: "awc2027-comandos-test.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(bundle))
    });
  await page.locator("button.nav").filter({ hasText: "Challenges" }).click();
  await expect(page.getByText("Perfiles y comandos importados.")).toBeVisible();
  expect(malMutations).toEqual([]);
});

test("mission status and text filters narrow the mission list", async ({ page }) => {
  await page.goto("./");
  await page.locator("button.nav").filter({ hasText: "Challenges" }).click();

  await page.getByRole("button", { name: /Categoría/ }).click();
  await page.getByPlaceholder("Nombre de la categoría").fill("Filtro QA");
  await page.getByRole("button", { name: "Crear categoría" }).click();

  for (const title of ["Misión filtro alfa", "Misión filtro beta"]) {
    await page.getByRole("button", { name: "Nueva misión" }).click();
    await page.getByPlaceholder("Ej. Ver un anime de...").fill(title);
    await page.getByPlaceholder("Requisitos o notas de la misión").fill("Prueba de filtros");
    await page.locator(".form-panel select").selectOption({ label: "Filtro QA" });
    await page.getByRole("button", { name: "Guardar misión", exact: true }).click();
  }

  const search = page.getByPlaceholder("Buscar misión, anime o MAL ID");
  await search.fill("alfa");
  await expect(page.getByText("Misión filtro alfa")).toBeVisible();
  await expect(page.getByText("Misión filtro beta")).toHaveCount(0);
  await search.clear();

  await page.locator(".mission-filters select").nth(1).selectOption("unassigned");
  await expect(page.getByText("Misión filtro alfa")).toBeVisible();
  await expect(page.getByText("Misión filtro beta")).toBeVisible();
});
