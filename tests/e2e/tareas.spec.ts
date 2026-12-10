import { expect, test } from "@playwright/test";
import { DEMO_OBRAS } from "../helpers/env";
import { adminClient } from "../helpers/supabase";
import { DEMO_USERS, login, logout } from "./helpers";

const nombre = "Verificar entrega " + crypto.randomUUID();

test.afterEach(async () => {
  const db = adminClient();
  const tarea = await db
    .from("obra_tareas")
    .delete()
    .eq("obra_id", DEMO_OBRAS.ampliacion)
    .eq("titulo", nombre);
  const aviso = await db
    .from("notificaciones")
    .delete()
    .eq("obra_id", DEMO_OBRAS.ampliacion)
    .eq("tipo", "tarea_asignada")
    .eq("mensaje", `Se te asignó la tarea «${nombre}».`);
  expect(tarea.error ?? aviso.error).toBeNull();
});

test("la fecha con hora y la prioridad son obligatorias y se pueden cambiar", async ({ page }) => {
  test.setTimeout(150000);
  await login(page, DEMO_USERS.director);
  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/tareas`);
  await page.getByRole("button", { name: "Nueva tarea", exact: true }).click();
  const prioridad = page.getByRole("combobox", { name: "Prioridad *", exact: true });
  const fecha = page.getByLabel("Fecha y hora límite *", { exact: true });
  const crear = page.getByRole("button", { name: "Crear tarea", exact: true });
  await expect(prioridad).toHaveText("Selecciona una prioridad");
  await expect(crear).toBeDisabled();
  await page.getByLabel("Título *", { exact: true }).fill(nombre);
  await expect(crear).toBeDisabled();
  await prioridad.click();
  await page.getByRole("option", { name: "Alta", exact: true }).click();
  await expect(crear).toBeDisabled();
  await fecha.fill("2026-12-31T10:30");
  await crear.click();

  const abrir = page.getByRole("button", { name: nombre, exact: true });
  const fila = page.getByRole("row").filter({ has: abrir });
  await expect(page.getByRole("columnheader", { name: "Prioridad", exact: true })).toBeVisible();
  await expect(fila.getByRole("cell", { name: "Alta", exact: true })).toBeVisible();
  await abrir.click();
  await page.getByRole("button", { name: "Editar tarea", exact: true }).click();
  await expect(prioridad).toHaveText("Alta");
  await expect(fecha).toHaveValue("2026-12-31T10:30");
  await prioridad.click();
  await page.getByRole("option", { name: "Media", exact: true }).click();
  await page.getByRole("button", { name: "Guardar cambios", exact: true }).click();
  await expect(fila.getByRole("cell", { name: "Media", exact: true })).toBeVisible();
  const registro = await adminClient()
    .from("obra_tareas")
    .select("prioridad,fecha_limite")
    .eq("obra_id", DEMO_OBRAS.ampliacion)
    .eq("titulo", nombre)
    .single();
  expect(registro.data?.prioridad).toBe("Media");
  expect(new Date(registro.data!.fecha_limite!).getTime()).toBe(
    new Date("2026-12-31T10:30:00-06:00").getTime(),
  );
});

test("el enlace de un comentario abre el detalle de la tarea", async ({ page }) => {
  test.setTimeout(120000);
  await login(page, DEMO_USERS.director);
  const db = adminClient();
  const { data: tarea, error } = await db
    .from("obra_tareas")
    .select("id,titulo")
    .eq("obra_id", DEMO_OBRAS.ampliacion)
    .limit(1)
    .single();
  expect(error).toBeNull();

  await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/tareas?tarea=${tarea!.id}`);
  const dialogo = page.getByRole("dialog");
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toContainText(tarea!.titulo);
  await expect(dialogo.getByRole("heading", { name: "Comentarios", exact: true })).toBeVisible();
});

test("una tarea conserva la evidencia al reabrir y requiere confirmación para borrarse", async ({
  page,
}) => {
  test.setTimeout(150000);
  const url = `/app/obras/${DEMO_OBRAS.ampliacion}/tareas`;
  await login(page, DEMO_USERS.director);
  await page.goto(url);
  await page.getByRole("button", { name: "Nueva tarea", exact: true }).click();
  await page.getByLabel("Título *", { exact: true }).fill(nombre);
  await page.getByRole("combobox", { name: "Prioridad *", exact: true }).click();
  await page.getByRole("option", { name: "Media", exact: true }).click();
  await page.getByLabel("Fecha y hora límite *", { exact: true }).fill("2026-12-31T09:00");
  await page.getByRole("button", { name: "Crear tarea", exact: true }).click();
  const fila = page
    .getByRole("row")
    .filter({ has: page.getByRole("button", { name: nombre, exact: true }) });
  const abrir = () => fila.getByRole("button", { name: nombre, exact: true }).click();
  await abrir();
  await page.getByRole("button", { name: "Editar tarea", exact: true }).click();
  await page.getByLabel("Descripción", { exact: true }).fill("Confirmar con almacén.");
  await page.getByLabel("Fecha y hora límite *", { exact: true }).fill("2024-01-01T09:00");
  await page.getByRole("combobox", { name: "Asignar a *" }).click();
  await page
    .getByRole("option", { name: /residente/i })
    .first()
    .click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(fila).toContainText("Confirmar con almacén.");
  const aviso = await adminClient()
    .from("notificaciones")
    .select("id")
    .eq("obra_id", DEMO_OBRAS.ampliacion)
    .eq("tipo", "tarea_asignada")
    .eq("mensaje", `Se te asignó la tarea «${nombre}».`);
  expect(aviso.data).toHaveLength(1);
  await page.goto("/app/admin/tareas");
  await expect(fila).toContainText("Vencida");
  const encabezado = page.getByRole("columnheader", { name: "Prioridad", exact: true });
  await expect(encabezado).toBeVisible();
  // Con las dos obras de la demo, una ventana baja requiere recorrer las filas.
  await page.setViewportSize({ width: 1280, height: 480 });
  const recorrido = await encabezado.evaluate((celda) => {
    const contenedor = celda.closest("table")!.parentElement!;
    const antes = celda.getBoundingClientRect().top;
    contenedor.scrollTop = contenedor.scrollHeight;
    return {
      desplazamiento: contenedor.scrollTop,
      diferencia: Math.abs(celda.getBoundingClientRect().top - antes),
    };
  });
  expect(recorrido.desplazamiento).toBeGreaterThan(0);
  expect(recorrido.diferencia).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  // Iniciar y completar ya no se hacen desde el detalle; ahí solo quedan
  // cancelar, editar y eliminar, en una sola fila incluso en móvil.
  await page.setViewportSize({ width: 390, height: 844 });
  await abrir();
  await expect(page.getByRole("button", { name: "Iniciar tarea" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Completar con evidencia" })).toHaveCount(0);
  const acciones = await Promise.all(
    ["Cancelar tarea", "Editar tarea", "Eliminar tarea"].map((name) =>
      page.getByRole("button", { name, exact: true }).boundingBox(),
    ),
  );
  expect(new Set(acciones.map((caja) => Math.round(caja!.y))).size).toBe(1);
  await page.getByRole("button", { name: "Cancelar tarea", exact: true }).click();
  await page
    .getByLabel("Motivo de cancelación (opcional)")
    .fill("La entrega se integró a otro pedido.");
  await page.getByRole("button", { name: "Confirmar cancelación" }).click();
  await expect(fila).toContainText("Cancelada");
  await page.goto("/app/admin/tareas");
  await expect(page.getByRole("combobox", { name: "Vencimiento" })).toHaveText("Cualquier fecha");
  await expect(fila).toContainText("Cancelada");
  await page.getByRole("combobox", { name: "Estatus" }).click();
  await page.getByRole("option", { name: "Cancelada", exact: true }).click();
  await expect(fila).toBeVisible();
  await page.goto(url);
  await abrir();
  await page.getByRole("button", { name: "Eliminar tarea" }).click();
  await page.getByRole("button", { name: "Conservar tarea" }).click();
  await expect(
    page.getByText("La entrega se integró a otro pedido.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Eliminar tarea" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Eliminar tarea" }).click();
  await expect(fila).toHaveCount(0);
});

test("el responsable asignado no ve las opciones de editar ni eliminar la tarea", async ({
  page,
}) => {
  test.setTimeout(150000);
  const titulo = "Tarea ajena " + crypto.randomUUID();
  const db = adminClient();
  try {
    await login(page, DEMO_USERS.director);
    await page.goto(`/app/obras/${DEMO_OBRAS.residencial}/tareas`);
    await page.getByRole("button", { name: "Nueva tarea", exact: true }).click();
    await page.getByLabel("Título *", { exact: true }).fill(titulo);
    await page.getByRole("combobox", { name: "Asignar a *" }).click();
    await page
      .getByRole("option", { name: /residente/i })
      .first()
      .click();
    await page.getByRole("combobox", { name: "Prioridad *", exact: true }).click();
    await page.getByRole("option", { name: "Media", exact: true }).click();
    await page.getByLabel("Fecha y hora límite *", { exact: true }).fill("2026-12-31T09:00");
    await page.getByRole("button", { name: "Crear tarea", exact: true }).click();
    await expect(page.getByRole("button", { name: titulo, exact: true })).toBeVisible();

    await logout(page);
    await login(page, DEMO_USERS.residente);
    await page.goto(`/app/obras/${DEMO_OBRAS.residencial}/tareas`);
    await page.getByRole("button", { name: titulo, exact: true }).click();
    const dialogo = page.getByRole("dialog");
    await expect(dialogo).toContainText(titulo);
    await expect(dialogo.getByRole("button", { name: "Editar tarea" })).toHaveCount(0);
    await expect(dialogo.getByRole("button", { name: "Cancelar tarea" })).toHaveCount(0);
    await expect(dialogo.getByRole("button", { name: "Eliminar tarea" })).toHaveCount(0);
  } finally {
    await db.from("obra_tareas").delete().eq("titulo", titulo).throwOnError();
    await db.from("notificaciones").delete().ilike("mensaje", `%${titulo}%`).throwOnError();
  }
});

test("el aviso de una subtarea asignada abre el detalle de la subtarea", async ({ page }) => {
  test.setTimeout(180000);
  const titulo = "Aviso subtarea " + crypto.randomUUID();
  const hija = `${titulo} hija`;
  const db = adminClient();
  try {
    await login(page, DEMO_USERS.director);
    await page.goto(`/app/obras/${DEMO_OBRAS.residencial}/tareas`);
    await page.getByRole("button", { name: "Nueva tarea", exact: true }).click();
    await page.getByLabel("Título *", { exact: true }).fill(titulo);
    await page.getByRole("combobox", { name: "Prioridad *", exact: true }).click();
    await page.getByRole("option", { name: "Media", exact: true }).click();
    await page.getByLabel("Fecha y hora límite *", { exact: true }).fill("2026-12-31T09:00");
    await page.getByRole("button", { name: "Crear tarea", exact: true }).click();
    await expect(page.getByRole("button", { name: titulo, exact: true })).toBeVisible();

    await page.getByRole("button", { name: titulo, exact: true }).click();
    await page.getByRole("button", { name: "Agregar subtarea", exact: true }).click();
    await page.getByLabel("Título *", { exact: true }).fill(hija);
    await page.getByRole("combobox", { name: "Asignar a *" }).click();
    await page
      .getByRole("option", { name: /residente/i })
      .first()
      .click();
    await page.getByRole("combobox", { name: "Prioridad *", exact: true }).click();
    await page.getByRole("option", { name: "Media", exact: true }).click();
    await page.getByLabel("Fecha y hora límite *", { exact: true }).fill("2026-12-31T09:00");
    await page.getByRole("button", { name: "Crear tarea", exact: true }).click();
    await expect(page.getByText("Subtarea creada", { exact: true })).toBeVisible();

    const aviso = await db
      .from("notificaciones")
      .select("titulo,mensaje,link")
      .eq("tipo", "tarea_asignada")
      .eq("mensaje", `Se te asignó la subtarea «${hija}».`)
      .single();
    expect(aviso.error).toBeNull();
    expect(aviso.data?.titulo).toBe("Nueva subtarea");
    expect(aviso.data?.link).toMatch(/\/tareas\?tarea=/);

    await logout(page);
    await login(page, DEMO_USERS.residente);
    await page.getByRole("button", { name: /Notificaciones/ }).click();
    await page.getByRole("button", { name: hija }).click();

    const dialogo = page.getByRole("dialog");
    await expect(dialogo).toContainText(hija);
    await expect(dialogo).toContainText("Esta tarea es una subtarea.");
  } finally {
    await db.from("obra_tareas").delete().eq("titulo", titulo).throwOnError();
    await db.from("obra_tareas").delete().eq("titulo", hija).throwOnError();
    await db.from("notificaciones").delete().ilike("mensaje", `%${titulo}%`).throwOnError();
  }
});
