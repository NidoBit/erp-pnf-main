import { expect, test } from "@playwright/test";
import { DEMO_OBRAS } from "../helpers/env";
import { DEMO_USERS, login } from "./helpers";

test("el formulario de clientes identifica sus campos", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto("/app/catalogos");
  await page.getByRole("button", { name: "Nuevo cliente", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo cliente" });
  for (const name of ["RFC", "Razón social", "Calle", "Correo", "CLABE (18 dígitos)"]) {
    await expect(dialog.getByLabel(name, { exact: true })).toBeVisible();
  }
  for (const name of ["Tipo de persona", "Régimen fiscal", "Estado"]) {
    await expect(dialog.getByRole("combobox", { name, exact: true })).toBeVisible();
  }
  await dialog.getByRole("combobox", { name: "Tipo de persona" }).click();
  await page.getByRole("option", { name: "Persona física" }).click();
  await expect(dialog.getByLabel("Nombre completo", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("CURP", { exact: true })).toBeVisible();
});

test("los campos de caja chica tienen nombres accesibles", async ({ page }) => {
  await login(page, DEMO_USERS.residente2);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/caja-chica`);
  await page.getByRole("tab", { name: "Mis gastos" }).click();
  await page.getByRole("button", { name: "Nuevo gasto", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo gasto de caja chica" });
  for (const name of [
    "Fecha",
    "Monto (MXN)",
    "Concepto",
    "Descripción / ¿En qué se usó?",
    "Evidencia (foto)",
  ]) {
    await expect(dialog.getByLabel(name, { exact: true })).toBeVisible();
  }
  await expect(dialog.getByRole("combobox", { name: "Tipo de comprobante" })).toBeVisible();
  await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
  const gasto = page.getByRole("checkbox", { name: /^Seleccionar gasto .+, .+, / }).first();
  await expect(gasto).toBeVisible();
  await gasto.check();
  await expect(gasto).toBeChecked();
  await page.getByRole("button", { name: /^Solicitar reembolso \(/ }).click();
  const reembolso = page.getByRole("dialog", { name: "Solicitar reembolso" });
  await expect(reembolso.getByLabel("Semana inicio", { exact: true })).toBeVisible();
  await expect(reembolso.getByLabel("Semana fin", { exact: true })).toBeVisible();
});

test("los campos de gastos de obra y sus partidas tienen nombres accesibles", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/gastos-obra`);
  await page.getByRole("button", { name: "Nuevo gasto", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo gasto de obra" });
  for (const name of [
    "Fecha *",
    "Concepto *",
    "Monto total *",
    "Archivo del comprobante *",
    "Notas",
  ]) {
    await expect(dialog.getByLabel(name, { exact: true })).toBeVisible();
  }
  await expect(dialog.getByRole("button", { name: /Proveedor/ })).toBeVisible();
  await dialog.getByRole("combobox", { name: "Tipo de gasto *" }).click();
  await page.getByRole("option", { name: "Material (entra a almacén)" }).click();
  await expect(dialog.getByRole("combobox", { name: "Insumo de la partida 1" })).toBeVisible();
  await expect(dialog.getByLabel("Cantidad de la partida 1")).toBeVisible();
  await expect(dialog.getByLabel("Precio unitario de la partida 1")).toBeVisible();
});

test("los formularios de fondos de caja chica tienen etiquetas accesibles", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/caja-chica`);
  await page.getByRole("tab", { name: "Fondos", exact: true }).click();
  await page.getByRole("button", { name: "Solicitar fondo", exact: true }).click();
  const solicitud = page.getByRole("dialog", { name: "Solicitar fondo de caja chica" });
  await expect(solicitud.getByLabel("Monto solicitado (MXN)")).toBeVisible();
  await expect(solicitud.getByLabel("Notas (opcional)")).toBeVisible();
  await solicitud.getByRole("button", { name: "Cerrar", exact: true }).click();

  await page.getByRole("tab", { name: "Asignaciones", exact: true }).click();
  await page.getByRole("button", { name: "Asignar / actualizar" }).click();
  const asignacion = page.getByRole("dialog", { name: "Asignar monto base de caja chica" });
  await expect(asignacion.getByRole("combobox", { name: "Residente" })).toBeVisible();
  await expect(asignacion.getByLabel("Monto base (MXN)")).toBeVisible();
});

test("los formularios de vales de gasolina tienen etiquetas accesibles", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/gasolinas`);
  await page.getByRole("button", { name: "Nuevo vale", exact: true }).click();
  const solicitud = page.getByRole("dialog", { name: "Solicitar vale de gasolina" });
  await expect(solicitud.getByRole("combobox", { name: "Tipo de combustible" })).toBeVisible();
  await expect(solicitud.getByLabel("Monto solicitado (MXN)")).toBeVisible();
  await expect(solicitud.getByLabel("Descripción del uso")).toBeVisible();
  await solicitud.getByRole("button", { name: "Cerrar", exact: true }).click();
  await page.getByRole("button", { name: "Revisar", exact: true }).first().click();
  const revision = page.getByRole("dialog", { name: /^Revisar vale/ });
  await expect(revision.getByLabel("Monto autorizado (MXN)")).toBeVisible();
  await revision.getByRole("button", { name: "Rechazar", exact: true }).click();
  await expect(revision.getByLabel("Motivo de rechazo")).toBeVisible();
});

test("gastos y nómina de oficina tienen campos identificables", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto("/app/admin/gastos-oficina");
  await page.getByRole("button", { name: "Nuevo gasto", exact: true }).click();
  const gasto = page.getByRole("dialog", { name: "Nuevo gasto de oficina" });
  for (const name of ["Monto", "Concepto", "Fecha del gasto", "Fecha requerida de pago", "Notas"]) {
    await expect(gasto.getByLabel(name, { exact: true })).toBeVisible();
  }
  for (const name of ["Tipo", "Proveedor"]) {
    await expect(gasto.getByRole("combobox", { name, exact: true })).toBeVisible();
  }
  await gasto.getByRole("button", { name: "Cerrar", exact: true }).click();
  await page.getByRole("tab", { name: "Personal de oficina" }).click();
  await page.getByRole("button", { name: "Generar nómina semanal" }).click();
  const nomina = page.getByRole("dialog", { name: "Generar nómina semanal" });
  await expect(nomina.getByLabel("Inicio", { exact: true })).toBeVisible();
  await expect(nomina.getByLabel("Fin", { exact: true })).toBeVisible();
});

test("las fichas de clientes y cuentas se abren con teclado", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  for (const route of ["/app/catalogos", "/app/configuracion?tab=cuentas"]) {
    await page.goto(route);
    const button = page.locator("main tbody tr:visible > td:first-child > button").first();
    await expect(button).toBeVisible();
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).not.toBeVisible();
  }
});

test("la tabla de rentas conserva filas y abre el detalle con teclado", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/rentas`);
  const row = page
    .getByRole("row")
    .filter({ has: page.locator("td button") })
    .first();
  const button = row.getByRole("button").first();
  await expect(button).toBeVisible();
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("la solicitud de renta identifica sus campos", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/rentas`);
  await page.getByRole("button", { name: "Nueva solicitud" }).click();
  const dialog = page.getByRole("dialog");
  for (const name of ["Equipo", "Periodicidad sugerida"]) {
    await expect(dialog.getByRole("combobox", { name, exact: true })).toBeVisible();
  }
  for (const name of [
    "Cantidad",
    "Cantidad de periodos a ocupar",
    "Fecha estimada de inicio",
    "Días de aviso antes de vencer",
    "Notas (opcional)",
  ]) {
    await expect(dialog.getByLabel(name, { exact: true })).toBeVisible();
  }
});

test("el nuevo destajo identifica campos y términos económicos", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/destajos`);
  await page.getByRole("button", { name: "Nuevo destajo", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Nuevo destajo" });
  await expect(dialog.getByRole("combobox", { name: "Destajista" })).toBeVisible();
  await expect(dialog.getByLabel("Nombre del destajo")).toBeVisible();
  await expect(dialog.getByLabel("Descripción (opcional)")).toBeVisible();
  await dialog.getByRole("switch", { name: "Requiere anticipo" }).click();
  await dialog.getByRole("switch", { name: "Aplicar fondo de garantía" }).click();
  await expect(dialog.getByLabel("Porcentaje de anticipo")).toBeVisible();
  await expect(dialog.getByLabel("Porcentaje de fondo de garantía")).toBeVisible();
});

test("los términos y búsqueda de trabajadores de destajo tienen nombres accesibles", async ({
  page,
}) => {
  await login(page, DEMO_USERS.director);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/destajos`);
  await page.getByRole("button", { name: "Ver destajo" }).first().click();
  const detalle = page.getByRole("dialog");
  await detalle.getByRole("tab", { name: "Términos" }).click();
  await detalle.getByRole("button", { name: "Editar términos" }).click();
  await expect(detalle.getByLabel("Anticipo (%)", { exact: true })).toBeVisible();
  await expect(detalle.getByLabel("Fondo de garantía (%)", { exact: true })).toBeVisible();
  await detalle.getByRole("tab", { name: /^Trabajadores/ }).click();
  await detalle.getByRole("button", { name: "Gestionar asignación" }).click();
  await expect(page.getByRole("dialog").last().getByLabel("Buscar trabajador")).toBeVisible();
});

test("los formularios de subcontratos y tareas identifican sus controles", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/subcontratos`);
  await page.getByRole("button", { name: "Nuevo", exact: true }).click();
  const subcontrato = page.getByRole("dialog", { name: "Nuevo subcontrato" });
  await expect(subcontrato.getByRole("combobox", { name: "Contratista" })).toBeVisible();
  await expect(subcontrato.getByLabel("Nombre del subcontrato")).toBeVisible();
  await expect(subcontrato.getByLabel("Descripción (opcional)")).toBeVisible();
  await subcontrato.getByRole("switch", { name: "Requiere anticipo" }).click();
  await subcontrato.getByRole("switch", { name: "Aplicar fondo de garantía" }).click();
  await expect(subcontrato.getByLabel("Porcentaje de anticipo")).toBeVisible();
  await expect(subcontrato.getByLabel("Porcentaje de fondo de garantía")).toBeVisible();
  await subcontrato.getByRole("button", { name: "Cerrar", exact: true }).click();

  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/tareas`);
  await page.getByRole("button", { name: "Nueva tarea", exact: true }).click();
  const tarea = page.getByRole("dialog", { name: "Nueva tarea" });
  for (const name of ["Título *", "Descripción", "Fecha y hora límite *", "Prioridad *"]) {
    await expect(tarea.getByLabel(name, { exact: true })).toBeVisible();
  }
  await expect(tarea.getByRole("combobox", { name: "Asignar a *" })).toBeVisible();
});

test("los formularios de proveedores y trabajadores identifican sus campos", async ({ page }) => {
  await login(page, DEMO_USERS.director);
  await page.goto("/app/catalogos/proveedores");
  await page.getByRole("button", { name: "Nuevo", exact: true }).click();
  const proveedor = page.getByRole("dialog", { name: "Nuevo proveedor / contratista" });
  await expect(proveedor.getByRole("combobox", { name: "Categoría", exact: true })).toBeVisible();
  await expect(proveedor.getByLabel("RFC", { exact: true })).toBeVisible();
  await expect(proveedor.getByLabel("Razón social", { exact: true })).toBeVisible();
  await proveedor.getByRole("switch", { name: "Retención IVA", exact: true }).click();
  await expect(proveedor.getByLabel("Porcentaje de retención IVA")).toBeVisible();
  await proveedor.getByRole("button", { name: "Cerrar", exact: true }).click();

  await page.goto("/app/catalogos/trabajadores");
  await page.getByRole("button", { name: "Nuevo", exact: true }).click();
  const trabajador = page.getByRole("dialog", { name: "Nuevo trabajador" });
  await expect(trabajador.getByLabel("Fecha de nacimiento", { exact: true })).toBeVisible();
  await expect(trabajador.getByLabel("CURP", { exact: true })).toBeVisible();
  await expect(trabajador.getByRole("combobox", { name: /Puesto/ })).toBeVisible();
  await expect(trabajador.getByLabel("Sueldo diario calculado")).toBeVisible();
});
