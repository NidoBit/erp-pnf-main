import { expect, test, type Locator } from "@playwright/test";
import { DEMO_USERS, login } from "./helpers";

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`altas rápidas de obra con ancho de ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await login(page, DEMO_USERS.director);
    await page.goto("/app/obras/nueva");

    const comprobarDialogo = async (dialog: Locator) => {
      await expect(dialog).toBeVisible();
      await expect.poll(async () => {
        const box = await dialog.boundingBox();
        return !!box && box.width <= Math.min(448, viewport.width - 32)
          && box.height < viewport.height / 2
          && Math.abs(box.x + box.width / 2 - viewport.width / 2) <= 1
          && Math.abs(box.y + box.height / 2 - viewport.height / 2) <= 1;
      }).toBe(true);
    };

    await page.getByRole("button", { name: "Nuevo", exact: true }).click();
    const cliente = page.getByRole("dialog", { name: "Nuevo cliente" });
    await cliente.getByRole("combobox", { name: "Tipo de persona" }).click();
    await page.getByRole("option", { name: "Persona física" }).click();
    await cliente.getByLabel("Razón social").fill("Cliente de prueba");
    await cliente.getByLabel("RFC").fill("LOLE970324");
    await cliente.getByRole("button", { name: "Crear", exact: true }).click();
    await expect(page.getByText("Escribe los 13 caracteres del RFC de la persona física, incluida la homoclave.")).toBeVisible();
    await comprobarDialogo(cliente);
    await cliente.getByRole("button", { name: "Cancelar" }).click();

    await page.getByRole("button", { name: "Nueva", exact: true }).click();
    await comprobarDialogo(page.getByRole("dialog", { name: "Nueva unidad de negocio" }));
  });
}
