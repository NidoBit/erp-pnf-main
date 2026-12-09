import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { DEMO_OBRAS, DEMO_USERS } from "../helpers/env";
import { rpc } from "../helpers/rpc";
import { adminClient, signInDemo, signOut } from "../helpers/supabase";
import type { Tarea } from "@/lib/api-client/tareas.functions";

it("el responsable solo comenta, cambia estatus y adjunta; no edita, no cancela ni elimina", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const supervisor = await signInDemo(DEMO_USERS.supervisor);
  const director = await signInDemo(DEMO_USERS.director);
  const obraId = DEMO_OBRAS.residencial;
  const titulo = "Permisos de tarea " + randomUUID();
  const fecha_limite = new Date(Date.now() + 86_400_000).toISOString();
  const base = {
    obraId,
    titulo,
    asignado_a: supervisor.userId,
    fecha_limite,
    prioridad: "Media",
  };
  let id = "";
  try {
    // El residente crea la tarea y se la asigna al supervisor.
    const creada = await rpc<{ id: string }>(
      "api/tareas.functions.crearTarea",
      base,
      residente.token,
    );
    expect(creada.ok, creada.error ?? undefined).toBe(true);
    id = creada.data!.id;

    const tarea = async (token: string) => {
      const lista = await rpc<Tarea[]>("api/tareas.functions.listTareasObra", { obraId }, token);
      expect(lista.ok, lista.error ?? undefined).toBe(true);
      return lista.data!.find((t) => t.id === id)!;
    };

    const actual = await tarea(supervisor.token);

    // El responsable no puede editar ni reasignar.
    const edicion = { ...base, id, version: actual.updated_at, titulo: `${titulo} editada` };
    const edita = await rpc("api/tareas.functions.editarTarea", edicion, supervisor.token);
    expect(edita.ok).toBe(false);

    // Tampoco puede eliminar.
    const elimina = await rpc(
      "api/tareas.functions.eliminarTarea",
      { id, version: actual.updated_at },
      supervisor.token,
    );
    expect(elimina.ok).toBe(false);

    // Tampoco puede colgar subtareas de una tarea que no creó.
    const subtareaAjena = await rpc(
      "api/tareas.functions.crearTarea",
      { ...base, titulo: `${titulo} subtarea`, padre_id: id },
      supervisor.token,
    );
    expect(subtareaAjena.ok).toBe(false);
    expect(subtareaAjena.error).toContain(
      "Solo Dirección o quien creó la tarea principal pueden agregar subtareas",
    );

    // Sí puede comentar y avanzar el estatus.
    const comenta = await rpc(
      "api/tareas.functions.comentarTarea",
      { id, comentario: "Voy avanzando" },
      supervisor.token,
    );
    expect(comenta.ok, comenta.error ?? undefined).toBe(true);

    const inicia = await rpc(
      "api/tareas.functions.actualizarTareaEstatus",
      { id, version: actual.updated_at, estatus: "en_progreso" },
      supervisor.token,
    );
    expect(inicia.ok, inicia.error ?? undefined).toBe(true);

    // El creador y Dirección sí pueden administrarla.
    const trasEstatus = await tarea(supervisor.token);

    // El responsable tampoco puede cancelarla: solo Dirección.
    const cancela = await rpc(
      "api/tareas.functions.actualizarTareaEstatus",
      { id, version: trasEstatus.updated_at, estatus: "cancelada", nota: "Ya no se requiere" },
      supervisor.token,
    );
    expect(cancela.ok).toBe(false);
    expect(cancela.error).toContain("Solo Dirección puede cancelar tareas");

    const editaCreador = await rpc(
      "api/tareas.functions.editarTarea",
      {
        ...base,
        id,
        version: trasEstatus.updated_at,
        titulo: `${titulo} del creador`,
      },
      residente.token,
    );
    expect(editaCreador.ok, editaCreador.error ?? undefined).toBe(true);

    const trasCreador = await tarea(director.token);
    const editaDirector = await rpc(
      "api/tareas.functions.editarTarea",
      {
        ...base,
        id,
        version: trasCreador.updated_at,
        titulo: `${titulo} de Dirección`,
      },
      director.token,
    );
    expect(editaDirector.ok, editaDirector.error ?? undefined).toBe(true);

    // Dirección sí puede cancelar.
    const trasDirector = await tarea(director.token);
    const cancelaDirector = await rpc(
      "api/tareas.functions.actualizarTareaEstatus",
      {
        id,
        version: trasDirector.updated_at,
        estatus: "cancelada",
        nota: "Cancelada por Dirección",
      },
      director.token,
    );
    expect(cancelaDirector.ok, cancelaDirector.error ?? undefined).toBe(true);

    // Solo Dirección puede revertir la cancelación.
    const cancelada = await tarea(supervisor.token);
    const reabre = await rpc(
      "api/tareas.functions.actualizarTareaEstatus",
      { id, version: cancelada.updated_at, estatus: "pendiente" },
      supervisor.token,
    );
    expect(reabre.ok).toBe(false);
    expect(reabre.error).toContain("Solo Dirección puede reabrir una tarea cancelada");
  } finally {
    const db = adminClient();
    if (id) await db.from("obra_tareas").delete().eq("id", id).throwOnError();
    await db.from("notificaciones").delete().ilike("mensaje", `%${titulo}%`);
    await Promise.all([signOut(residente), signOut(supervisor), signOut(director)]);
  }
}, 30000);
