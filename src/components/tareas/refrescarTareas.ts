import type { QueryClient } from "@tanstack/react-query";

export function refrescarTareas(cliente: QueryClient, obraId: string) {
  for (const key of [
    ["tareas-obra", obraId],
    ["mis-tareas-obra", obraId],
    ["tareas-administracion"],
    ["pendientes"],
    ["historial-tarea"],
  ]) {
    void cliente.invalidateQueries({ queryKey: key });
  }
}
