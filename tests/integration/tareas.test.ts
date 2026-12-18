import { expect, it } from "vitest";
import { DEMO_OBRAS, DEMO_USERS } from "../helpers/env";
import { rpc } from "../helpers/rpc";
import { adminClient, signInDemo, signOut } from "../helpers/supabase";
import type { Tarea } from "@/lib/api-client/tareas.functions";

it("Dirección ve todas las tareas de cada obra de su empresa en el consolidado", async () => {
  const director = await signInDemo(DEMO_USERS.director);
  try {
    const consolidado = await rpc<Tarea[]>(
      "api/tareas.functions.listTareasAdministracion",
      {},
      director.token,
    );
    expect(consolidado.ok).toBe(true);
    const tareas = consolidado.data ?? [];
    expect(tareas.every((t) => t.company_id === director.companyId)).toBe(true);
    for (const obraId of Object.values(DEMO_OBRAS)) {
      const obra = await rpc<Tarea[]>(
        "api/tareas.functions.listTareasObra",
        { obraId },
        director.token,
      );
      expect(obra.ok).toBe(true);
      expect(obra.data?.length).toBeGreaterThan(0);
      expect(obra.data?.every((t) => t.obra_id === obraId)).toBe(true);
      expect(tareas.some((t) => t.obra_id === obraId)).toBe(true);
    }
    expect(new Set(tareas.map((t) => t.estatus))).toEqual(
      new Set(["pendiente", "en_progreso", "completada", "cancelada"]),
    );
  } finally {
    await signOut(director);
  }
});

it("la lista de responsables corresponde al equipo de la obra y el consolidado respeta el perfil", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const supervisor = await signInDemo(DEMO_USERS.supervisor);
  try {
    const [propia, otra, consolidado, campo] = await Promise.all([
      rpc<{ id: string; roles: string }[]>(
        "api/tareas.functions.listResponsablesTarea",
        { obraId: DEMO_OBRAS.residencial },
        residente.token,
      ),
      rpc<{ id: string }[]>(
        "api/tareas.functions.listResponsablesTarea",
        { obraId: DEMO_OBRAS.ampliacion },
        residente.token,
      ),
      rpc<Tarea[]>("api/tareas.functions.listTareasAdministracion", {}, supervisor.token),
      rpc("api/tareas.functions.listTareasAdministracion", {}, residente.token),
    ]);
    expect(propia.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: residente.userId,
          roles: expect.stringMatching(/residente/i),
        }),
      ]),
    );
    expect(otra.data).toEqual([]);
    expect(consolidado.ok).toBe(true);
    expect(
      consolidado.data?.every(
        (t) => t.asignado_a === supervisor.userId || t.creado_por === supervisor.userId,
      ),
    ).toBe(true);
    expect(
      consolidado.data?.every((t) =>
        ["pendiente", "en_progreso", "en_validacion"].includes(t.estatus),
      ),
    ).toBe(true);
    expect(campo.error).toContain("Sin acceso");
  } finally {
    await Promise.all([signOut(residente), signOut(supervisor)]);
  }
});

it("la visibilidad sigue al responsable y al creador al crear y reasignar una tarea de la misma obra", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const supervisor = await signInDemo(DEMO_USERS.supervisor);
  const obraId = DEMO_OBRAS.residencial;
  const titulo = "Prueba de asignación " + crypto.randomUUID();
  const fecha_limite = new Date(Date.now() + 86_400_000).toISOString();
  const guardar = {
    obraId,
    titulo,
    asignado_a: supervisor.userId,
    fecha_limite,
    prioridad: "Media",
  };
  const lista = async (token: string) => {
    const result = await rpc<Tarea[]>("api/tareas.functions.listTareasObra", { obraId }, token);
    expect(result.ok, result.error ?? undefined).toBe(true);
    return result.data!;
  };
  try {
    const creada = await rpc<{ id: string }>(
      "api/tareas.functions.crearTarea",
      guardar,
      residente.token,
    );
    expect(creada.ok, creada.error ?? undefined).toBe(true);
    const id = creada.data!.id;
    const [propias, asignadas] = await Promise.all([
      lista(residente.token),
      lista(supervisor.token),
    ]);
    expect(
      propias.every((t) => t.asignado_a === residente.userId || t.creado_por === residente.userId),
    ).toBe(true);
    expect(propias.some((t) => t.id === id)).toBe(true);
    expect(
      asignadas.every(
        (t) => t.asignado_a === supervisor.userId || t.creado_por === supervisor.userId,
      ),
    ).toBe(true);
    const tarea = asignadas.find((t) => t.id === id)!;
    const cierre = {
      id,
      version: tarea.updated_at,
      estatus: "en_validacion",
      nota: "Entrega verificada",
      foto: "data:image/jpeg;base64,/9j/2Q==",
    };
    const ajeno = await rpc("api/tareas.functions.actualizarTareaEstatus", cierre, residente.token);
    expect(ajeno.ok).toBe(false);
    const propio = await rpc(
      "api/tareas.functions.actualizarTareaEstatus",
      cierre,
      supervisor.token,
    );
    expect(propio.ok, propio.error ?? undefined).toBe(true);
    const historial = (token: string) =>
      rpc<{ id: string; tiene_foto: boolean }[]>(
        "api/tareas.functions.historialTarea",
        { id },
        token,
      );
    const historialCreador = (await historial(residente.token)).data!;
    expect(historialCreador.length).toBeGreaterThan(0);
    expect(historialCreador.some((evento) => evento.tiene_foto)).toBe(true);
    const evidencia = (await historial(supervisor.token)).data!.find(
      (evento) => evento.tiene_foto,
    )!;
    const foto = (token: string) =>
      rpc<string>("api/tareas.functions.fotoHistorialTarea", { id: evidencia.id }, token);
    expect((await foto(residente.token)).ok).toBe(true);
    const actual = (await lista(supervisor.token)).find((t) => t.id === id)!;
    // El responsable no puede reasignar la tarea; solo su creador o Dirección.
    const ajenoTraspaso = await rpc(
      "api/tareas.functions.editarTarea",
      { ...guardar, id, version: actual.updated_at, asignado_a: residente.userId },
      supervisor.token,
    );
    expect(ajenoTraspaso.ok).toBe(false);
    const traspaso = await rpc(
      "api/tareas.functions.editarTarea",
      { ...guardar, id, version: actual.updated_at, asignado_a: residente.userId },
      residente.token,
    );
    expect(traspaso.ok, traspaso.error ?? undefined).toBe(true);
    expect((await lista(supervisor.token)).some((t) => t.id === id)).toBe(false);
    expect((await historial(supervisor.token)).data).toEqual([]);
    expect((await foto(supervisor.token)).ok).toBe(false);
    expect((await lista(residente.token)).find((t) => t.id === id)?.prioridad).toBe("Media");
    expect((await foto(residente.token)).data).toBe(cierre.foto);
  } finally {
    const db = adminClient();
    await db.from("obra_tareas").delete().eq("obra_id", obraId).eq("titulo", titulo).throwOnError();
    await db
      .from("notificaciones")
      .delete()
      .eq("obra_id", obraId)
      .eq("tipo", "tarea_asignada")
      .eq("mensaje", `Se te asignó la tarea «${titulo}».`)
      .throwOnError();
    await Promise.all([signOut(residente), signOut(supervisor)]);
  }
}, 30000);

it("rechaza crear una tarea con fecha y hora límite pasada", async () => {
  const residente = await signInDemo(DEMO_USERS.residente);
  const obraId = DEMO_OBRAS.residencial;
  const titulo = "Tarea con fecha pasada";
  try {
    const pasada = await rpc(
      "api/tareas.functions.crearTarea",
      {
        obraId,
        titulo,
        asignado_a: residente.userId,
        fecha_limite: new Date(Date.now() - 60_000).toISOString(),
        prioridad: "Media",
      },
      residente.token,
    );
    expect(pasada.ok).toBe(false);
    expect(pasada.error).toContain("La fecha y hora límite deben ser futuras");
    const db = adminClient();
    const existente = await db
      .from("obra_tareas")
      .select("id")
      .eq("obra_id", obraId)
      .eq("titulo", titulo);
    expect(existente.error).toBeNull();
    expect(existente.data).toEqual([]);
  } finally {
    await signOut(residente);
  }
});
