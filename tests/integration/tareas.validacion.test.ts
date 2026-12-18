import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { DEMO_OBRAS, DEMO_USERS } from "../helpers/env";
import { rpc } from "../helpers/rpc";
import { adminClient, signInDemo, signOut } from "../helpers/supabase";

const version = async (id: string) => {
  const { data, error } = await adminClient()
    .from("obra_tareas")
    .select("updated_at,estatus")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
};

it("una tarea principal no se envía con subtareas sin terminar", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const obraId = DEMO_OBRAS.residencial;
  const titulo = "Padre con subtareas " + randomUUID();
  const base = {
    obraId,
    titulo,
    asignado_a: residente.userId,
    fecha_limite: new Date(Date.now() + 86_400_000).toISOString(),
    prioridad: "Media",
  };
  let padreId = "";
  try {
    const padre = await rpc<{ id: string }>(
      "api/tareas.functions.crearTarea",
      base,
      residente.token,
    );
    expect(padre.ok, padre.error ?? undefined).toBe(true);
    padreId = padre.data!.id;
    const hija = await rpc<{ id: string }>(
      "api/tareas.functions.crearTarea",
      { ...base, titulo: `${titulo} hija`, padre_id: padreId },
      residente.token,
    );
    expect(hija.ok, hija.error ?? undefined).toBe(true);

    const prematuro = await rpc(
      "api/tareas.functions.actualizarTareaEstatus",
      { id: padreId, version: (await version(padreId)).updated_at, estatus: "en_validacion" },
      residente.token,
    );
    expect(prematuro.ok).toBe(false);
    expect(prematuro.error).toContain("subtarea sigue sin terminar");

    const hijaLista = await rpc(
      "api/tareas.functions.actualizarTareaEstatus",
      {
        id: hija.data!.id,
        version: (await version(hija.data!.id)).updated_at,
        estatus: "en_validacion",
      },
      residente.token,
    );
    expect(hijaLista.ok, hijaLista.error ?? undefined).toBe(true);

    const padreListo = await rpc(
      "api/tareas.functions.actualizarTareaEstatus",
      { id: padreId, version: (await version(padreId)).updated_at, estatus: "en_validacion" },
      residente.token,
    );
    expect(padreListo.ok, padreListo.error ?? undefined).toBe(true);
    // Quien creó la tarea y la envía no se valida a sí mismo: queda cerrada.
    expect((await version(padreId)).estatus).toBe("cerrada");
  } finally {
    if (padreId) await adminClient().from("obra_tareas").delete().eq("id", padreId);
    await signOut(residente);
  }
}, 30000);

it("una tarea con documentos se envía a validación y su creador la rechaza o la cierra", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const supervisor = await signInDemo(DEMO_USERS.supervisor);
  const db = adminClient();
  const obraId = DEMO_OBRAS.residencial;
  const titulo = "Validación de prueba " + randomUUID();
  let tareaId = "";
  const cambiar = async (token: string, estatus: string, nota?: string) =>
    rpc(
      "api/tareas.functions.actualizarTareaEstatus",
      { id: tareaId, version: (await version(tareaId)).updated_at, estatus, nota },
      token,
    );
  try {
    const tarea = await rpc<{ id: string }>(
      "api/tareas.functions.crearTarea",
      {
        obraId,
        titulo,
        asignado_a: residente.userId,
        fecha_limite: new Date(Date.now() + 86_400_000).toISOString(),
        prioridad: "Media",
        requiere_evidencia: true,
        evidencia_tipos: ["pdf"],
      },
      supervisor.token,
    );
    expect(tarea.ok, tarea.error ?? undefined).toBe(true);
    tareaId = tarea.data!.id;

    // Ya no se palomea directamente ni se envía sin el documento.
    const directa = await cambiar(residente.token, "completada");
    expect(directa.error).toContain("Enviar");
    const sinDocumento = await cambiar(residente.token, "en_validacion");
    expect(sinDocumento.error).toContain("falta adjuntar: PDF");

    const adjunto = await db.from("obra_tarea_adjuntos").insert({
      company_id: residente.companyId!,
      tarea_id: tareaId,
      nombre: "soporte.pdf",
      path: `${residente.companyId}/${tareaId}/${randomUUID()}.pdf`,
      tamano: 10,
      creado_por: residente.userId,
    });
    expect(adjunto.error).toBeNull();

    expect((await cambiar(residente.token, "en_validacion")).ok).toBe(true);
    expect((await version(tareaId)).estatus).toBe("en_validacion");
    // El responsable no puede aprobar su propio envío.
    expect((await cambiar(residente.token, "cerrada")).ok).toBe(false);

    const rechazo = await cambiar(supervisor.token, "en_progreso", "Falta la firma");
    expect(rechazo.ok, rechazo.error ?? undefined).toBe(true);
    expect((await version(tareaId)).estatus).toBe("en_progreso");

    expect((await cambiar(residente.token, "en_validacion")).ok).toBe(true);
    const cierre = await cambiar(supervisor.token, "cerrada");
    expect(cierre.ok, cierre.error ?? undefined).toBe(true);
    expect((await version(tareaId)).estatus).toBe("cerrada");

    const avisos = await db
      .from("notificaciones")
      .select("user_id,tipo,mensaje")
      .ilike("mensaje", `%${titulo}%`)
      .neq("tipo", "tarea_asignada");
    expect(avisos.error).toBeNull();
    expect(avisos.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ user_id: supervisor.userId, tipo: "tarea_validacion" }),
        expect.objectContaining({
          user_id: residente.userId,
          tipo: "tarea_rechazada",
          mensaje: expect.stringContaining("Falta la firma"),
        }),
        expect.objectContaining({ user_id: residente.userId, tipo: "tarea_cerrada" }),
      ]),
    );
  } finally {
    if (tareaId) await db.from("obra_tareas").delete().eq("id", tareaId);
    await db.from("notificaciones").delete().ilike("mensaje", `%${titulo}%`);
    await Promise.all([signOut(residente), signOut(supervisor)]);
  }
}, 30000);
