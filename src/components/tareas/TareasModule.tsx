"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, CornerDownRight, Paperclip, Plus, Repeat } from "lucide-react";
import {
  listTareasObra,
  listTareasAdministracion,
  type Tarea,
} from "@/lib/api-client/tareas.functions";
import {
  abierta,
  estatusTarea,
  fechaTarea,
  hecha,
  selloEstatus,
  vencimientoTarea,
} from "@/lib/tareas";
import { useAuthStore, useEffectiveIsDirector } from "@/stores/auth";
import { useNavigate } from "@/lib/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DetalleTarea } from "./DetalleTarea";
import { NuevaTareaDialog } from "./NuevaTareaDialog";
import { PerfilAvatar } from "@/components/PerfilAvatar";

function Filtro({
  nombre,
  valor,
  cambiar,
  opciones,
}: {
  nombre: string;
  valor: string;
  cambiar: (value: string) => void;
  opciones: [string, string][];
}) {
  return (
    <Select value={valor} onValueChange={cambiar}>
      <SelectTrigger aria-label={nombre} className="w-full sm:w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {opciones.map(([id, label]) => (
          <SelectItem key={id} value={id}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Las recurrentes abiertas muestran su próxima ejecución en lugar de la fecha límite. */
const fechaVisible = (t: Tarea) => t.proxima_ejecucion ?? t.fecha_limite;

export function TareasModule({ obraId }: { obraId?: string }) {
  const userId = useAuthStore((s) => s.userId);
  const director = useEffectiveIsDirector();
  const navigate = useNavigate();
  const pathname = usePathname();
  const soloAbiertas = !obraId && !director;
  // Por defecto se ocultan las completadas; "Todos los estatus" las vuelve a mostrar.
  const [estatus, setEstatus] = useState("sin_completadas");
  const [asignado, setAsignado] = useState("todos");
  const [obra, setObra] = useState("todas");
  const [fechaElegida, setFecha] = useState<string>();
  const fecha = fechaElegida ?? (soloAbiertas ? "urgentes" : "todas");
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<Tarea | "nueva" | null>(null);
  const [padreInicial, setPadreInicial] = useState<string | null>(null);
  // Tareas principales cuyas subtareas están desplegadas; por defecto se comprimen.
  const [expandidas, setExpandidas] = useState<Set<string>>(() => new Set());
  const alternar = (id: string) =>
    setExpandidas((actuales) => {
      const nuevas = new Set(actuales);
      if (nuevas.has(id)) nuevas.delete(id);
      else nuevas.add(id);
      return nuevas;
    });
  // El aviso de un comentario enlaza a la tarea concreta: ?tarea=<id>.
  const tareaEnUrl = useSearchParams().get("tarea");
  useEffect(() => {
    if (tareaEnUrl) setDetalleId(tareaEnUrl);
  }, [tareaEnUrl]);
  // Al cerrar el detalle se retira ?tarea: si el enlace quedara igual, un
  // segundo clic en el mismo aviso no volvería a abrir la tarea.
  const cerrarDetalle = () => {
    setDetalleId(null);
    if (tareaEnUrl) navigate({ to: pathname, replace: true });
  };
  const lista = useQuery({
    queryKey: obraId
      ? ["tareas-obra", obraId, userId, director]
      : ["tareas-administracion", userId, director],
    queryFn: () => (obraId ? listTareasObra({ data: { obraId } }) : listTareasAdministracion()),
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
  const tareas = lista.data ?? [];
  const detalle = tareas.find((t) => t.id === detalleId);
  const padreNueva = padreInicial ? tareas.find((t) => t.id === padreInicial) : undefined;
  const obras = new Map(tareas.map((t) => [t.obra_id, t.obra_nombre ?? "Obra"]));
  const personas = new Map(tareas.map((t) => [t.asignado_a, t.asignado_nombre ?? "Sin nombre"]));
  const coincide = (t: Tarea) => {
    if (obra !== "todas" && obra !== t.obra_id) return false;
    if (estatus === "sin_completadas") {
      if (t.estatus === "completada") return false;
    } else if (estatus !== "todos" && t.estatus !== estatus) return false;
    if (
      director &&
      asignado !== "todos" &&
      t.asignado_a !== (asignado === "mias" ? userId : asignado)
    )
      return false;
    if (fecha === "todas") return true;
    const vence = vencimientoTarea(fechaVisible(t));
    if (fecha === "Sin fecha") return vence === fecha;
    return (
      abierta(t.estatus) &&
      (fecha === "urgentes" ? ["Vencida", "Vence hoy", "Próxima"].includes(vence) : vence === fecha)
    );
  };
  const ids = new Set(tareas.map((t) => t.id));
  const subtareas = new Map<string, Tarea[]>();
  for (const t of tareas) {
    if (!t.padre_id || !ids.has(t.padre_id)) continue;
    const actuales = subtareas.get(t.padre_id) ?? [];
    actuales.push(t);
    subtareas.set(t.padre_id, actuales);
  }
  const subtareasDe = (id: string) => subtareas.get(id) ?? [];
  type Fila = {
    tarea: Tarea;
    esSubtarea: boolean;
    /** Solo en tareas principales con subtareas visibles. */
    grupo?: { total: number; completadas: number; abierto: boolean };
  };
  const filas: Fila[] = [];
  for (const principal of tareas.filter((t) => !t.padre_id)) {
    const hijas = subtareasDe(principal.id);
    const principalVisible = coincide(principal);
    const hijasVisibles = hijas.filter((h) => principalVisible || coincide(h));
    if (!principalVisible && !hijasVisibles.length) continue;
    // Si la principal solo aparece por sus subtareas (los filtros la excluyen),
    // se despliegan para no esconder justo lo que se buscó.
    const abierto = !principalVisible || expandidas.has(principal.id);
    filas.push({
      tarea: principal,
      esSubtarea: false,
      grupo: hijasVisibles.length
        ? {
            total: hijasVisibles.length,
            completadas: hijasVisibles.filter((h) => hecha(h.estatus)).length,
            abierto,
          }
        : undefined,
    });
    if (abierto) for (const hija of hijasVisibles) filas.push({ tarea: hija, esSubtarea: true });
  }
  // Una subtarea puede ser lo único visible para su responsable; se muestra sola.
  for (const huerfana of tareas) {
    if (huerfana.padre_id && !ids.has(huerfana.padre_id) && coincide(huerfana)) {
      filas.push({ tarea: huerfana, esSubtarea: true });
    }
  }
  const hayGrupos = filas.some((f) => f.grupo);
  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {director ? "Tareas" : "Mis tareas"}
          </h1>
        </div>
        {obraId && (
          <Button
            onClick={() => {
              setPadreInicial(null);
              setFormulario("nueva");
            }}
          >
            <Plus />
            Nueva tarea
          </Button>
        )}
      </header>
      <Card className="p-3 sm:p-4">
        <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {!obraId && (
            <Filtro
              nombre="Obra"
              valor={obra}
              cambiar={setObra}
              opciones={[["todas", "Todas las obras"], ...obras]}
            />
          )}
          <Filtro
            nombre="Estatus"
            valor={estatus}
            cambiar={setEstatus}
            opciones={[
              ["sin_completadas", "Todos menos completadas"],
              ["todos", "Todos los estatus"],
              ...Object.entries(estatusTarea).filter(
                ([id]) =>
                  !soloAbiertas || ["pendiente", "en_progreso", "en_validacion"].includes(id),
              ),
            ]}
          />
          {director && (
            <Filtro
              nombre="Responsable"
              valor={asignado}
              cambiar={setAsignado}
              opciones={[["todos", "Todos los asignados"], ["mias", "Solo mías"], ...personas]}
            />
          )}
          <Filtro
            nombre="Vencimiento"
            valor={fecha}
            cambiar={setFecha}
            opciones={[
              ["todas", "Cualquier fecha"],
              ["urgentes", "Vencidas y próximas"],
              ["Vencida", "Vencidas"],
              ["Vence hoy", "Vencen hoy"],
              ["Próxima", "Próximos 3 días"],
              ["Sin fecha", "Sin fecha"],
            ]}
          />
        </div>
        {lista.isPending ? (
          <p>Cargando tareas…</p>
        ) : lista.isError ? (
          <p role="alert">
            {lista.error.message}{" "}
            <Button variant="link" onClick={() => lista.refetch()}>
              Reintentar
            </Button>
          </p>
        ) : !filas.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Sin tareas que mostrar con estos filtros.
          </p>
        ) : (
          <Table>
            <TableHeader className="sticky top-0 z-20 bg-muted">
              <TableRow>
                <TableHead>Tarea</TableHead>
                {!obraId && <TableHead>Obra</TableHead>}
                <TableHead className="hidden text-center md:table-cell">Creada por</TableHead>
                <TableHead className="hidden text-center md:table-cell">Responsable</TableHead>
                <TableHead className="hidden sm:table-cell">Fecha límite</TableHead>
                <TableHead className="text-center">Adjuntos</TableHead>
                <TableHead scope="col">Prioridad</TableHead>
                <TableHead>Estatus</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.map(({ tarea: t, esSubtarea, grupo }) => {
                const vence = abierta(t.estatus) ? vencimientoTarea(fechaVisible(t)) : null;
                const etiqueta =
                  vence && ["Vencida", "Vence hoy", "Próxima"].includes(vence) ? vence : null;
                const plazo = (
                  <span className="tabular-nums">
                    {t.proxima_ejecucion && (
                      <Repeat
                        className="mr-1 inline size-3.5 text-muted-foreground"
                        aria-label="Próxima ejecución"
                      />
                    )}
                    {fechaTarea(fechaVisible(t))}{" "}
                    {etiqueta && (
                      <strong
                        className={vence === "Vencida" ? "text-destructive" : "text-amber-800"}
                      >
                        {etiqueta}
                      </strong>
                    )}
                  </span>
                );
                return (
                  <TableRow
                    key={t.id}
                    className={esSubtarea ? "bg-muted/60 hover:bg-muted/80" : undefined}
                  >
                    {/* Las subtareas llevan una franja naranja de marca a la izquierda. */}
                    <TableCell
                      className={`whitespace-normal ${esSubtarea ? "shadow-[inset_3px_0_0_var(--primary)]" : ""}`}
                    >
                      <div className="flex items-start gap-1">
                        {grupo ? (
                          <button
                            type="button"
                            className="-my-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                            aria-expanded={grupo.abierto}
                            aria-label={`${grupo.abierto ? "Ocultar" : "Mostrar"} subtareas de ${t.titulo}`}
                            onClick={() => alternar(t.id)}
                          >
                            <ChevronRight
                              className={`size-4 transition-transform ${grupo.abierto ? "rotate-90" : ""}`}
                              aria-hidden
                            />
                          </button>
                        ) : (
                          hayGrupos &&
                          !esSubtarea && <span className="size-6 shrink-0" aria-hidden />
                        )}
                        <div className={`min-w-0 ${esSubtarea && hayGrupos ? "pl-7" : ""}`}>
                          <button
                            className={`text-left font-medium underline-offset-2 hover:underline focus-visible:underline ${esSubtarea ? "text-[0.8125rem]" : ""} ${hecha(t.estatus) ? "line-through text-muted-foreground" : ""}`}
                            onClick={() => setDetalleId(t.id)}
                          >
                            {esSubtarea && (
                              <>
                                <span className="sr-only">Subtarea: </span>
                                <CornerDownRight
                                  className="mr-1 inline size-3.5 text-muted-foreground"
                                  aria-hidden
                                />
                              </>
                            )}
                            {t.titulo}
                          </button>
                          {esSubtarea && t.padre_id && !ids.has(t.padre_id) && (
                            <span className="ml-2 text-xs text-muted-foreground">Subtarea</span>
                          )}
                          {grupo && (
                            <span className="ml-2 inline-flex items-center gap-1.5 align-middle text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                              <span
                                className="h-1.5 w-12 overflow-hidden rounded-full bg-muted"
                                aria-hidden
                              >
                                <span
                                  className="block h-full rounded-full bg-primary transition-[width]"
                                  style={{ width: `${(grupo.completadas / grupo.total) * 100}%` }}
                                />
                              </span>
                              {grupo.completadas}/{grupo.total}{" "}
                              {grupo.total === 1 ? "subtarea" : "subtareas"}
                            </span>
                          )}
                          <p className="text-xs md:hidden">{t.asignado_nombre}</p>
                          <p className="text-xs sm:hidden">{plazo}</p>
                        </div>
                      </div>
                    </TableCell>
                    {!obraId && (
                      <TableCell className="whitespace-normal">{t.obra_nombre}</TableCell>
                    )}
                    <TableCell className="hidden text-center md:table-cell">
                      <PerfilAvatar
                        color={t.creado_por_color}
                        nombre={t.creado_por_nombre}
                        avatarUrl={t.creado_por_avatar}
                      />
                    </TableCell>
                    <TableCell className="hidden text-center md:table-cell">
                      <PerfilAvatar
                        color={t.asignado_color}
                        nombre={t.asignado_nombre}
                        avatarUrl={t.asignado_avatar}
                      />
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{plazo}</TableCell>
                    <TableCell className="text-center">
                      {t.adjuntos ? (
                        <span
                          className="inline-flex items-center gap-1 text-xs tabular-nums"
                          title={`${t.adjuntos} ${t.adjuntos === 1 ? "archivo adjunto" : "archivos adjuntos"}`}
                        >
                          <Paperclip className="size-4 text-muted-foreground" aria-hidden />
                          {t.adjuntos}
                          <span className="sr-only">
                            {t.adjuntos === 1 ? "archivo adjunto" : "archivos adjuntos"}
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          —<span className="sr-only">Sin adjuntos</span>
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {t.prioridad ?? "Sin prioridad"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`border-transparent ${selloEstatus[t.estatus]}`}
                      >
                        {estatusTarea[t.estatus]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
      {detalle && (
        <DetalleTarea
          tarea={detalle}
          subtareas={subtareasDe(detalle.id)}
          cerrar={cerrarDetalle}
          soloConsulta={!obraId}
          abrirSubtarea={(subtarea) => setDetalleId(subtarea.id)}
          agregarSubtarea={() => {
            setPadreInicial(detalle.id);
            setFormulario("nueva");
            setDetalleId(null);
          }}
          editar={() => {
            setPadreInicial(null);
            setFormulario(detalle);
            setDetalleId(null);
          }}
        />
      )}
      {obraId &&
        formulario &&
        (formulario === "nueva" || tareas.some((t) => t.id === formulario.id)) && (
          <NuevaTareaDialog
            obraId={obraId}
            open
            onOpenChange={(open) => {
              if (!open) {
                setFormulario(null);
                setPadreInicial(null);
              }
            }}
            tarea={formulario === "nueva" ? undefined : formulario}
            padreIdInicial={formulario === "nueva" ? (padreInicial ?? undefined) : undefined}
            padreTitulo={formulario === "nueva" ? padreNueva?.titulo : undefined}
            defaultAsignado={
              (formulario === "nueva" ? padreNueva?.asignado_a : undefined) ?? userId ?? undefined
            }
          />
        )}
    </div>
  );
}
