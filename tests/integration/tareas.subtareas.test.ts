import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { DEMO_OBRAS, DEMO_USERS } from "../helpers/env";
import { rpc } from "../helpers/rpc";
import { adminClient, signInDemo, signOut } from "../helpers/supabase";
import type { Tarea } from "@/lib/api-client/tareas.functions";

it("solo una tarea principal puede tener subtareas y la subtarea admite comentarios", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const supervisor = await signInDemo(DEMO_USERS.supervisor);
  const director = await signInDemo(DEMO_USERS.director);
  const obraId = DEMO_OBRAS.residencial;
  const titulo = "Subtarea de prueba " + randomUUID();
  const fecha_limite = new Date(Date.now() + 86_400_000).toISOString();
  const base = {
    obraId,
    titulo,
    asignado_a: residente.userId,
    fecha_limite,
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
    const hijaId = hija.data!.id;

    const lista = await rpc<Tarea[]>(
      "api/tareas.functions.listTareasObra",
      { obraId },
      director.token,
    );
    expect(lista.ok, lista.error ?? undefined).toBe(true);
    expect(lista.data!.find((t) => t.id === padreId)?.padre_id).toBeNull();
    expect(lista.data!.find((t) => t.id === hijaId)?.padre_id).toBe(padreId);

    const nieta = await rpc(
      "api/tareas.functions.crearTarea",
      { ...base, titulo: `${titulo} nieta`, padre_id: hijaId },
      residente.token,
    );
    expect(nieta.ok).toBe(false);
    expect(nieta.error).toContain("Una subtarea no puede tener subtareas");

    const comentario = await rpc(
      "api/tareas.functions.comentarTarea",
      { id: hijaId, comentario: "Avance de la subtarea" },
      residente.token,
    );
    expect(comentario.ok, comentario.error ?? undefined).toBe(true);
    const comentarios = await rpc<{ comentario: string }[]>(
      "api/tareas.functions.listComentariosTarea",
      { id: hijaId },
      director.token,
    );
    expect(comentarios.data).toEqual([
      expect.objectContaining({ comentario: "Avance de la subtarea" }),
    ]);

    // El aviso de una subtarea asignada abre directamente esa subtarea.
    const asignada = await rpc<{ id: string }>(
      "api/tareas.functions.crearTarea",
      {
        ...base,
        titulo: `${titulo} para supervisor`,
        asignado_a: supervisor.userId,
        padre_id: padreId,
      },
      residente.token,
    );
    expect(asignada.ok, asignada.error ?? undefined).toBe(true);
    const aviso = await adminClient()
      .from("notificaciones")
      .select("link,user_id")
      .eq("user_id", supervisor.userId)
      .eq("tipo", "tarea_asignada")
      .ilike("mensaje", `%${titulo}%`);
    expect(aviso.error).toBeNull();
    expect(aviso.data).toEqual([
      expect.objectContaining({
        link: `/app/obras/${obraId}/tareas?tarea=${asignada.data!.id}`,
      }),
    ]);
  } finally {
    const db = adminClient();
    if (padreId) await db.from("obra_tareas").delete().eq("id", padreId);
    await db.from("notificaciones").delete().ilike("mensaje", `%${titulo}%`);
    await Promise.all([signOut(residente), signOut(supervisor), signOut(director)]);
  }
}, 30000);
