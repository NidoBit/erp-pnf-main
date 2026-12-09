import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { DEMO_OBRAS, DEMO_USERS } from "../helpers/env";
import { rpc } from "../helpers/rpc";
import { adminClient, signInDemo, signOut } from "../helpers/supabase";

it("Dirección y el responsable conversan por comentarios y la contraparte recibe aviso", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const supervisor = await signInDemo(DEMO_USERS.supervisor);
  const director = await signInDemo(DEMO_USERS.director);
  const db = adminClient();
  const titulo = "Comentarios de prueba " + randomUUID();
  let tareaId = "";
  const avisos = (userId: string) =>
    db
      .from("notificaciones")
      .select("tipo,titulo,mensaje,link")
      .eq("user_id", userId)
      .eq("tipo", "tarea_comentario")
      .ilike("mensaje", `%${titulo}%`);
  try {
    const tarea = await db
      .from("obra_tareas")
      .insert({
        company_id: residente.companyId!,
        obra_id: DEMO_OBRAS.residencial,
        creado_por: director.userId,
        asignado_a: residente.userId,
        titulo,
      })
      .select("id")
      .single();
    expect(tarea.error).toBeNull();
    tareaId = tarea.data!.id;

    const ajeno = await rpc(
      "api/tareas.functions.comentarTarea",
      { id: tareaId, comentario: "No debería guardarse" },
      supervisor.token,
    );
    expect(ajeno.ok).toBe(false);

    const vacio = await rpc(
      "api/tareas.functions.comentarTarea",
      { id: tareaId, comentario: "   " },
      residente.token,
    );
    expect(vacio.ok).toBe(false);

    // El responsable comenta y quien asignó la tarea recibe el aviso.
    const propio = await rpc<{ id: string }>(
      "api/tareas.functions.comentarTarea",
      { id: tareaId, comentario: "  Avance verificado  " },
      residente.token,
    );
    expect(propio.ok, propio.error ?? undefined).toBe(true);
    const avisoDirector = await avisos(director.userId);
    expect(avisoDirector.data).toHaveLength(1);
    expect(avisoDirector.data![0].mensaje).toContain("Avance verificado");
    expect(avisoDirector.data![0].link).toBe(
      `/app/obras/${DEMO_OBRAS.residencial}/tareas?tarea=${tareaId}`,
    );

    // Dirección también puede comentar y el responsable recibe el aviso.
    const deDireccion = await rpc(
      "api/tareas.functions.comentarTarea",
      { id: tareaId, comentario: "Revisado por Dirección" },
      director.token,
    );
    expect(deDireccion.ok, deDireccion.error ?? undefined).toBe(true);
    const avisoResidente = await avisos(residente.userId);
    expect(avisoResidente.data).toHaveLength(1);
    expect(avisoResidente.data![0].mensaje).toContain("Revisado por Dirección");

    const lista = (token: string) =>
      rpc<{ autor_id: string; autor_nombre: string; comentario: string }[]>(
        "api/tareas.functions.listComentariosTarea",
        { id: tareaId },
        token,
      );
    expect((await lista(residente.token)).data).toEqual([
      expect.objectContaining({
        autor_id: residente.userId,
        comentario: "Avance verificado",
      }),
      expect.objectContaining({
        autor_id: director.userId,
        comentario: "Revisado por Dirección",
      }),
    ]);
    expect((await lista(director.token)).data).toHaveLength(2);
    expect((await lista(supervisor.token)).data).toEqual([]);

    // Al reasignar, la visibilidad y la escritura pasan a la nueva persona.
    const reasignada = await db
      .from("obra_tareas")
      .update({ asignado_a: supervisor.userId })
      .eq("id", tareaId);
    expect(reasignada.error).toBeNull();

    expect((await lista(residente.token)).data).toEqual([]);
    expect((await lista(supervisor.token)).data).toHaveLength(2);
    const nuevo = await rpc(
      "api/tareas.functions.comentarTarea",
      { id: tareaId, comentario: "Atendido" },
      supervisor.token,
    );
    expect(nuevo.ok, nuevo.error ?? undefined).toBe(true);
    expect((await avisos(director.userId)).data).toHaveLength(2);

    const seguimiento = await rpc(
      "api/tareas.functions.comentarTarea",
      { id: tareaId, comentario: "Seguimiento de Dirección" },
      director.token,
    );
    expect(seguimiento.ok, seguimiento.error ?? undefined).toBe(true);
    expect((await avisos(supervisor.userId)).data).toHaveLength(1);

    const anterior = await rpc(
      "api/tareas.functions.comentarTarea",
      { id: tareaId, comentario: "Ya no puedo comentar" },
      residente.token,
    );
    expect(anterior.ok).toBe(false);
  } finally {
    if (tareaId) await db.from("obra_tareas").delete().eq("id", tareaId);
    await db
      .from("notificaciones")
      .delete()
      .eq("tipo", "tarea_comentario")
      .ilike("mensaje", `%${titulo}%`);
    await Promise.all([signOut(residente), signOut(supervisor), signOut(director)]);
  }
}, 30000);

it("quien asignó la tarea sin ser director recibe y responde los comentarios", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const supervisor = await signInDemo(DEMO_USERS.supervisor);
  const db = adminClient();
  const titulo = "Comentarios sin Dirección " + randomUUID();
  let tareaId = "";
  const avisos = (userId: string) =>
    db
      .from("notificaciones")
      .select("tipo,mensaje")
      .eq("user_id", userId)
      .eq("tipo", "tarea_comentario")
      .ilike("mensaje", `%${titulo}%`);
  try {
    const tarea = await db
      .from("obra_tareas")
      .insert({
        company_id: residente.companyId!,
        obra_id: DEMO_OBRAS.residencial,
        creado_por: supervisor.userId,
        asignado_a: residente.userId,
        titulo,
      })
      .select("id")
      .single();
    expect(tarea.error).toBeNull();
    tareaId = tarea.data!.id;

    const propio = await rpc(
      "api/tareas.functions.comentarTarea",
      { id: tareaId, comentario: "Avance desde el responsable" },
      residente.token,
    );
    expect(propio.ok, propio.error ?? undefined).toBe(true);
    const avisoSupervisor = await avisos(supervisor.userId);
    expect(avisoSupervisor.data).toHaveLength(1);
    expect(avisoSupervisor.data![0].mensaje).toContain("Avance desde el responsable");

    const respuesta = await rpc(
      "api/tareas.functions.comentarTarea",
      { id: tareaId, comentario: "Respuesta de quien asignó" },
      supervisor.token,
    );
    expect(respuesta.ok, respuesta.error ?? undefined).toBe(true);
    const avisoResidente = await avisos(residente.userId);
    expect(avisoResidente.data).toHaveLength(1);
    expect(avisoResidente.data![0].mensaje).toContain("Respuesta de quien asignó");

    // El creador también encuentra la tarea y puede leer la conversación.
    const visibles = await rpc<{ id: string }[]>(
      "api/tareas.functions.listTareasObra",
      { obraId: DEMO_OBRAS.residencial },
      supervisor.token,
    );
    expect(visibles.ok, visibles.error ?? undefined).toBe(true);
    expect(visibles.data?.some((t) => t.id === tareaId)).toBe(true);

    const comentarios = await rpc<{ comentario: string }[]>(
      "api/tareas.functions.listComentariosTarea",
      { id: tareaId },
      supervisor.token,
    );
    expect(comentarios.data?.map((c) => c.comentario)).toEqual([
      "Avance desde el responsable",
      "Respuesta de quien asignó",
    ]);
  } finally {
    if (tareaId) await db.from("obra_tareas").delete().eq("id", tareaId);
    await db
      .from("notificaciones")
      .delete()
      .eq("tipo", "tarea_comentario")
      .ilike("mensaje", `%${titulo}%`);
    await Promise.all([signOut(residente), signOut(supervisor)]);
  }
}, 30000);
