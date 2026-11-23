import { expect, test } from "@playwright/test";
import { DEMO_OBRAS } from "../helpers/env";
import { DEMO_USERS, login } from "./helpers";

test("la creación de obra identifica equipo y comisiones en móvil", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page, DEMO_USERS.director);
  await page.goto("/app/obras/nueva");
  await page.getByLabel("Nombre de la obra *").fill("Prueba de accesibilidad");
  for (const name of ["Unidad de negocio *", "Cliente *"]) {
    await page.getByRole("combobox", { name }).click();
    await page.getByRole("option").first().click();
  }
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "Equipo asignado *" })).toBeFocused();
  await expect(page.locator('[aria-current="step"]')).toContainText("Equipo");
  await page.getByRole("button", { name: "Agregar", exact: true }).first().click();
  const usuario = page.getByRole("combobox", { name: "Usuario del equipo 1" });
  await expect(page.getByRole("combobox", { name: "Rol del equipo 1" })).toBeVisible();
  await usuario.click();
  await page.getByRole("option").first().click();
  await page.getByRole("button", { name: "Agregar", exact: true }).last().click();
  await expect(page.getByRole("combobox", { name: "Usuario de comisión 1" })).toBeVisible();
  await expect(page.getByLabel("Porcentaje de comisión 1")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Base de cálculo de comisión 1" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("la configuración de obra identifica equipo y comisiones", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/configuracion`);
  await page.getByRole("tab", { name: "Equipo", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Usuario del equipo 1" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Rol del equipo 1" })).toBeVisible();
  await page.getByRole("tab", { name: "Comisiones", exact: true }).click();
  await page.getByRole("button", { name: "Agregar", exact: true }).click();
  await expect(page.getByRole("combobox", { name: /Usuario de comisión/ }).last()).toBeVisible();
  await expect(page.getByRole("spinbutton", { name: /Porcentaje de comisión/ }).last()).toBeVisible();
  await expect(page.getByRole("combobox", { name: /Base de cálculo de comisión/ }).last()).toBeVisible();
});

test("el presupuesto abre y cierra el formulario de orden de cambio con teclado", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page, DEMO_USERS.director);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/configuracion`);
  await page.getByRole("tab", { name: "Presupuesto", exact: true }).click();
  const abrir = page.getByRole("button", { name: "Nueva orden de cambio" });
  await abrir.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Nueva orden de cambio" });
  await expect(dialog.getByLabel("Nombre", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Descripción (opcional)")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(abrir).toBeFocused();
});

test("el registro de pago identifica campos y se cierra sin guardar", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto("/app/admin/cuentas-por-pagar");
  await page.getByRole("tab", { name: /Destajos/ }).click();
  await page.getByRole("button", { name: "Registrar pago", exact: true }).first().click();
  const dialog = page.getByRole("dialog").last();
  await expect(dialog.getByRole("combobox", { name: "Cuenta", exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Notas (opcional)")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
