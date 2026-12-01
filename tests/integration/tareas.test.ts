import { expect, it } from "vitest";
import { DEMO_OBRAS, DEMO_USERS } from "../helpers/env";
import { rpc } from "../helpers/rpc";
import { signInDemo, signOut } from "../helpers/supabase";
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
      expect(tareas.filter((t) => t.obra_id === obraId).map((t) => t.id)).toEqual(
        obra.data?.map((t) => t.id),
      );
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
    expect(consolidado.data?.every((t) => ["pendiente", "en_progreso"].includes(t.estatus))).toBe(
      true,
    );
    expect(campo.error).toContain("Sin acceso");
  } finally {
    await Promise.all([signOut(residente), signOut(supervisor)]);
  }
});
