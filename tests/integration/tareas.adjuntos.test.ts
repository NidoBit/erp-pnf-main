import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { DEMO_OBRAS, DEMO_USERS } from "../helpers/env";
import { rpc } from "../helpers/rpc";
import { adminClient, signInDemo, signOut } from "../helpers/supabase";

it("los adjuntos heredan la visibilidad y los permisos de la tarea", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const residente2 = await signInDemo(DEMO_USERS.residente2);
  const db = adminClient();
  const titulo = "Adjuntos de prueba " + randomUUID();
  let tareaId = "";
  let path = "";
  try {
    const tarea = await db
      .from("obra_tareas")
      .insert({
        company_id: residente.companyId!,
        obra_id: DEMO_OBRAS.residencial,
        creado_por: residente.userId,
        asignado_a: residente.userId,
        titulo,
      })
      .select("id")
      .single();
    expect(tarea.error).toBeNull();
    tareaId = tarea.data!.id;

    path = `${residente.companyId}/${tareaId}/${randomUUID()}.pdf`;
    const subida = await residente.client.storage
      .from("tareas-adjuntos")
      .upload(path, new Blob(["%PDF-1.4 prueba"], { type: "application/pdf" }), {
        contentType: "application/pdf",
      });
    expect(subida.error).toBeNull();

    const registro = await residente.client
      .from("obra_tarea_adjuntos")
      .insert({
        company_id: residente.companyId!,
        tarea_id: tareaId,
        nombre: "evidencia.pdf",
        path,
        tamano: 18,
      })
      .select("id")
      .single();
    expect(registro.error).toBeNull();

    const visibles = await residente.client
      .from("obra_tarea_adjuntos")
      .select("id")
      .eq("tarea_id", tareaId);
    expect(visibles.data).toHaveLength(1);

    const enlace = await residente.client.storage.from("tareas-adjuntos").createSignedUrl(path, 60);
    expect(enlace.data?.signedUrl).toBeTruthy();

    // Un usuario de la misma empresa que no es responsable de la tarea no ve nada.
    const ajenos = await residente2.client
      .from("obra_tarea_adjuntos")
      .select("id")
      .eq("tarea_id", tareaId);
    expect(ajenos.data ?? []).toHaveLength(0);
    expect(
      (await residente2.client.storage.from("tareas-adjuntos").createSignedUrl(path, 60)).error,
    ).not.toBeNull();

    const extensionInvalida = `${residente.companyId}/${tareaId}/${randomUUID()}.exe`;
    expect(
      (
        await residente.client.storage
          .from("tareas-adjuntos")
          .upload(extensionInvalida, new Blob(["binario"]), {
            contentType: "application/octet-stream",
          })
      ).error,
    ).not.toBeNull();

    const borradoAjeno = await residente2.client
      .from("obra_tarea_adjuntos")
      .delete()
      .eq("tarea_id", tareaId)
      .select("id");
    expect(borradoAjeno.data ?? []).toHaveLength(0);

    const borrado = await residente.client
      .from("obra_tarea_adjuntos")
      .delete()
      .eq("id", registro.data!.id)
      .select("id");
    expect(borrado.data).toHaveLength(1);
    expect(
      (await residente.client.storage.from("tareas-adjuntos").remove([path])).error,
    ).toBeNull();
  } finally {
    if (tareaId) await db.from("obra_tareas").delete().eq("id", tareaId);
    if (path) await db.storage.from("tareas-adjuntos").remove([path]);
    await Promise.all([signOut(residente), signOut(residente2)]);
  }
}, 30000);

it("las server functions registran, listan y eliminan adjuntos", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const db = adminClient();
  const titulo = "Adjuntos por server function " + randomUUID();
  let tareaId = "";
  let path = "";
  let segundoPath = "";
  try {
    const tarea = await db
      .from("obra_tareas")
      .insert({
        company_id: residente.companyId!,
        obra_id: DEMO_OBRAS.residencial,
        creado_por: residente.userId,
        asignado_a: residente.userId,
        titulo,
      })
      .select("id")
      .single();
    expect(tarea.error).toBeNull();
    tareaId = tarea.data!.id;

    path = `${residente.companyId}/${tareaId}/${randomUUID()}.pdf`;
    const subida = await residente.client.storage
      .from("tareas-adjuntos")
      .upload(path, new Blob(["%PDF-1.4 acta"]), { contentType: "application/pdf" });
    expect(subida.error).toBeNull();

    const registrado = await rpc<{ id: string }>(
      "api/tareas.functions.registrarAdjuntoTarea",
      { tareaId, nombre: "acta.pdf", path, tamano: 14 },
      residente.token,
    );
    expect(registrado.ok, registrado.error ?? undefined).toBe(true);

    const lista = await rpc<{ id: string; nombre: string }[]>(
      "api/tareas.functions.listAdjuntosTarea",
      { id: tareaId },
      residente.token,
    );
    expect(lista.ok, lista.error ?? undefined).toBe(true);
    expect(lista.data).toEqual([expect.objectContaining({ nombre: "acta.pdf" })]);

    const rutaAjena = `${residente.companyId}/${randomUUID()}/${randomUUID()}.pdf`;
    const rutaInvalida = await rpc(
      "api/tareas.functions.registrarAdjuntoTarea",
      { tareaId, nombre: "acta.pdf", path: rutaAjena, tamano: 14 },
      residente.token,
    );
    expect(rutaInvalida.ok).toBe(false);

    const borrado = await rpc(
      "api/tareas.functions.eliminarAdjuntoTarea",
      { id: registrado.data!.id },
      residente.token,
    );
    expect(borrado.ok, borrado.error ?? undefined).toBe(true);

    const objetos = await db.storage
      .from("tareas-adjuntos")
      .list(`${residente.companyId}/${tareaId}`);
    expect(objetos.data ?? []).toHaveLength(0);

    // Al eliminar la tarea se limpian sus archivos del bucket.
    segundoPath = `${residente.companyId}/${tareaId}/${randomUUID()}.docx`;
    expect(
      (
        await residente.client.storage
          .from("tareas-adjuntos")
          .upload(segundoPath, new Blob(["doc"]), {
            contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          })
      ).error,
    ).toBeNull();
    expect(
      (
        await rpc(
          "api/tareas.functions.registrarAdjuntoTarea",
          { tareaId, nombre: "contrato.docx", path: segundoPath, tamano: 3 },
          residente.token,
        )
      ).ok,
    ).toBe(true);
    const version = (await db.from("obra_tareas").select("updated_at").eq("id", tareaId).single())
      .data!.updated_at;
    const eliminada = await rpc(
      "api/tareas.functions.eliminarTarea",
      { id: tareaId, version },
      residente.token,
    );
    expect(eliminada.ok, eliminada.error ?? undefined).toBe(true);
    const carpeta = `${residente.companyId}/${tareaId}`;
    tareaId = "";
    segundoPath = "";
    const restantes = await db.storage.from("tareas-adjuntos").list(carpeta);
    expect(restantes.data ?? []).toHaveLength(0);
  } finally {
    if (tareaId) await db.from("obra_tareas").delete().eq("id", tareaId);
    if (path) await db.storage.from("tareas-adjuntos").remove([path]);
    if (segundoPath) await db.storage.from("tareas-adjuntos").remove([segundoPath]);
    await signOut(residente);
  }
}, 30000);

it("quien crea la tarea puede adjuntar aunque ya esté asignada a otra persona", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const supervisor = await signInDemo(DEMO_USERS.supervisor);
  const db = adminClient();
  const titulo = "Adjuntos del creador " + randomUUID();
  let tareaId = "";
  let path = "";
  try {
    const tarea = await db
      .from("obra_tareas")
      .insert({
        company_id: residente.companyId!,
        obra_id: DEMO_OBRAS.residencial,
        creado_por: residente.userId,
        asignado_a: supervisor.userId,
        titulo,
      })
      .select("id")
      .single();
    expect(tarea.error).toBeNull();
    tareaId = tarea.data!.id;

    path = `${residente.companyId}/${tareaId}/${randomUUID()}.xlsx`;
    const subida = await residente.client.storage
      .from("tareas-adjuntos")
      .upload(path, new Blob(["datos"]), {
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
    expect(subida.error).toBeNull();

    const registro = await residente.client.from("obra_tarea_adjuntos").insert({
      company_id: residente.companyId!,
      tarea_id: tareaId,
      nombre: "detalle.xlsx",
      path,
      tamano: 5,
    });
    expect(registro.error).toBeNull();

    const delCreador = await residente.client
      .from("obra_tarea_adjuntos")
      .select("id")
      .eq("tarea_id", tareaId);
    // Desde 20261204060000 el creador conserva la visibilidad de la tarea y sus adjuntos.
    expect(delCreador.data ?? []).toHaveLength(1);

    const visibles = await supervisor.client
      .from("obra_tarea_adjuntos")
      .select("id")
      .eq("tarea_id", tareaId);
    expect(visibles.data).toHaveLength(1);
  } finally {
    if (tareaId) await db.from("obra_tareas").delete().eq("id", tareaId);
    if (path) await db.storage.from("tareas-adjuntos").remove([path]);
    await Promise.all([signOut(residente), signOut(supervisor)]);
  }
}, 30000);
