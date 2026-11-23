"use client";

import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/toast";
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  Check,
  FileSpreadsheet,
  FolderTree,
  Pencil,
  Plus,
  Ruler,
  Search,
  Tag,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useConfirm } from "@/hooks/useConfirm";
import { TruncatedCell } from "@/components/pagos/TruncatedCell";
import { useEffectiveRoles, isDirector as checkDirector } from "@/stores/auth";
import {
  listInsumos,
  listCategorias,
  getMetricasInsumos,
  solicitarInsumo,
  editarInsumo,
  autorizarInsumo,
  rechazarInsumo,
  crearCategoria,
  editarCategoria,
  eliminarCategoria,
  getHistorialPrecios,
  listUnidades,
  crearUnidad,
  editarUnidad,
  eliminarUnidad,
  revisarUnidad,
  revisarCategoria,
} from "@/lib/api-client/insumos.functions";
import { ImportarInsumosDialog } from "./ImportarInsumosDialog";
import { PendientesBadge } from "@/components/PendientesBadge";
import { supabase } from "@/integrations/supabase/client";

type Unidad = string;

const BADGE_TONES = [
  "bg-blue-100 text-blue-800",
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-800",
  "bg-purple-100 text-purple-800",
  "bg-rose-100 text-rose-800",
  "bg-cyan-100 text-cyan-800",
];
function toneFor(id: string | null | undefined) {
  if (!id) return "bg-muted text-muted-foreground";
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return BADGE_TONES[h % BADGE_TONES.length];
}

function fmtMoney(n: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
}

export function CatalogoInsumosModule() {
  const roles = useEffectiveRoles();
  const director = checkDirector(roles);
  const qc = useQueryClient();

  const [tab, setTab] = useState<"autorizado" | "pendiente" | "rechazado">("autorizado");
  const [search, setSearch] = useState("");
  const [categoriaId, setCategoriaId] = useState<string>("all");
  const [unidad, setUnidad] = useState<string>("all");

  const [openSolicitar, setOpenSolicitar] = useState(false);
  const [openImportar, setOpenImportar] = useState(false);
  const [openCategorias, setOpenCategorias] = useState(false);
  const [openUnidades, setOpenUnidades] = useState(false);
  const [catalogoPendiente, setCatalogoPendiente] = useState<{
    tipo: "unidad" | "categoria";
    nombre: string;
  } | null>(null);
  const [editInsumo, setEditInsumo] = useState<any | null>(null);
  const [historialFor, setHistorialFor] = useState<any | null>(null);

  const listFn = useServerFn(listInsumos);
  const catsFn = useServerFn(listCategorias);
  const unitsFn = useServerFn(listUnidades);
  const metFn = useServerFn(getMetricasInsumos);

  const filtros = {
    estatus: tab,
    categoriaId: categoriaId === "all" ? null : categoriaId,
    unidad: unidad === "all" ? undefined : unidad,
    search: search || undefined,
  };

  const insumosQ = useQuery({
    queryKey: ["insumos", filtros],
    queryFn: () => listFn({ data: filtros }),
  });
  const categoriasQ = useQuery({ queryKey: ["insumo-categorias"], queryFn: () => catsFn() });
  const unidadesQ = useQuery({ queryKey: ["insumo-unidades"], queryFn: () => unitsFn() });
  const metricasQ = useQuery({ queryKey: ["insumos-metricas"], queryFn: () => metFn() });

  const pendientesCount = metricasQ.data?.pendientes ?? 0;
  const categoriasPendientes = (categoriasQ.data ?? []).filter(
    (categoria) => categoria.estatus === "pendiente",
  ).length;

  useEffect(() => {
    if (!director) return;

    const channel = supabase
      .channel("insumo-categorias-pendientes")
      .on("postgres_changes", { event: "*", schema: "public", table: "insumo_categorias" }, () =>
        qc.invalidateQueries({ queryKey: ["insumo-categorias"] }),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [director, qc]);

  const autorizarMut = useMutation({
    mutationFn: useServerFn(autorizarInsumo),
    onSuccess: () => {
      toast.success("Insumo autorizado");
      qc.invalidateQueries({ queryKey: ["insumos"] });
      qc.invalidateQueries({ queryKey: ["insumos-metricas"] });
    },
    onError: (e: any) => {
      const unidadError = e.message.match(/Unidad "([^"]+)" no existe/i);
      if (unidadError) {
        setCatalogoPendiente({ tipo: "unidad", nombre: unidadError[1] });
        setOpenUnidades(true);
        return;
      }
      if (e.message.includes("Autoriza primero la categoría asociada")) {
        setCatalogoPendiente({ tipo: "categoria", nombre: "la categoría asociada" });
        setOpenCategorias(true);
        return;
      }
      toast.error(e.message);
    },
  });
  const rechazarMut = useMutation({
    mutationFn: useServerFn(rechazarInsumo),
    onSuccess: () => {
      toast.success("Insumo rechazado");
      qc.invalidateQueries({ queryKey: ["insumos"] });
      qc.invalidateQueries({ queryKey: ["insumos-metricas"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Insumos</h2>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {director && (
            <Button
              size="sm"
              variant="outline"
              className="h-8"
              onClick={() => setOpenCategorias(true)}
              aria-label={
                categoriasPendientes > 0
                  ? `Categorías, ${categoriasPendientes} solicitudes pendientes`
                  : "Categorías"
              }
            >
              <FolderTree className="size-3.5 mr-1" /> Categorías
              <PendientesBadge count={categoriasPendientes} className="ml-1" />
            </Button>
          )}
          {director && (
            <Button
              size="sm"
              variant="outline"
              className="h-8"
              onClick={() => setOpenUnidades(true)}
            >
              <Ruler className="size-3.5 mr-1" /> Unidades
            </Button>
          )}
          {director && (
            <Button
              size="sm"
              variant="outline"
              className="h-8"
              onClick={() => setOpenImportar(true)}
            >
              <FileSpreadsheet className="size-3.5 mr-1" /> Importar Excel
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => setOpenSolicitar(true)}
            className="bg-primary hover:bg-primary/90 h-8"
          >
            <Plus className="size-3.5 mr-1" /> Solicitar insumo
          </Button>
        </div>
      </header>

      {director && pendientesCount > 0 && (
        <Card className="border-amber-300 bg-amber-50 p-4 flex items-start gap-3">
          <AlertTriangle className="size-5 text-amber-600 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium text-amber-900">
              Tienes {pendientesCount}{" "}
              {pendientesCount === 1 ? "insumo pendiente" : "insumos pendientes"} de autorización
            </p>
            <p className="text-sm text-amber-800">
              Revisa la pestaña Pendientes para autorizar o rechazar.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setTab("pendiente")}>
            Revisar
          </Button>
        </Card>
      )}

      <Card className="p-3 flex flex-col lg:flex-row lg:flex-nowrap items-stretch lg:items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Buscar insumos por nombre o código"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre o código…"
            className="pl-8 h-8 text-xs"
          />
        </div>
        <Select value={categoriaId} onValueChange={setCategoriaId}>
          <SelectTrigger
            aria-label="Categoría de insumo"
            className="w-full lg:w-36 h-8 text-xs shrink-0"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las categorías</SelectItem>
            {(categoriasQ.data ?? []).map((c: any) => (
              <SelectItem key={c.id} value={c.id}>
                {c.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={unidad} onValueChange={setUnidad}>
          <SelectTrigger
            aria-label="Unidad de insumo"
            className="w-full lg:w-36 h-8 text-xs shrink-0"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas las unidades</SelectItem>
            {(unidadesQ.data ?? []).map((u: any) => (
              <SelectItem key={u.id} value={u.codigo}>
                {u.codigo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Card>

      <TooltipProvider>
        <Card className="p-4">
          <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
            <TabsList>
              <TabsTrigger value="autorizado">Autorizados</TabsTrigger>
              <TabsTrigger value="pendiente" className="gap-2">
                Pendientes
                {pendientesCount > 0 && (
                  <Badge variant="destructive" className="h-5 px-1.5">
                    {pendientesCount}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="rechazado">Rechazados</TabsTrigger>
            </TabsList>

            <TabsContent value="autorizado" className="mt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[120px] whitespace-nowrap">Código</TableHead>
                    <TableHead className="whitespace-nowrap">Nombre</TableHead>
                    <TableHead className="whitespace-nowrap">Unidad</TableHead>
                    <TableHead className="whitespace-nowrap">Categoría</TableHead>
                    <TableHead className="whitespace-nowrap">Último precio</TableHead>
                    <TableHead className="whitespace-nowrap">Proveedor</TableHead>
                    <TableHead className="text-right whitespace-nowrap">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(insumosQ.data ?? []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        No hay insumos autorizados con esos filtros.
                      </TableCell>
                    </TableRow>
                  )}
                  {(insumosQ.data ?? []).map((i: any) => (
                    <TableRow key={i.id}>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {i.codigo ?? "—"}
                      </TableCell>
                      <TableCell className="font-medium whitespace-nowrap max-w-[240px]">
                        <TruncatedCell>
                          <span className="inline-flex items-center gap-2">
                            {i.nombre}
                            {i.disponible_renta && (
                              <Badge variant="secondary" className="h-5 px-1.5 text-xs">
                                Renta
                              </Badge>
                            )}
                          </span>
                        </TruncatedCell>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="outline">{i.unidad}</Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {i.categoria ? (
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${toneFor(i.categoria.id)}`}
                          >
                            {i.categoria.nombre}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">Sin categoría</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {i.ultimo_precio ? (
                          fmtMoney(i.ultimo_precio.precio)
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {i.ultimo_precio?.proveedor ?? (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setHistorialFor(i)}
                          title="Ver historial"
                          aria-label="Ver historial de precios"
                        >
                          <BarChart3 className="size-4" />
                        </Button>
                        {director && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setEditInsumo(i)}
                            title="Editar"
                            aria-label="Editar insumo"
                          >
                            <Pencil className="size-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TabsContent>

            <TabsContent value="pendiente" className="mt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Nombre</TableHead>
                    <TableHead className="whitespace-nowrap">Unidad</TableHead>
                    <TableHead className="whitespace-nowrap">Categoría</TableHead>
                    <TableHead className="whitespace-nowrap">Solicitado por</TableHead>
                    <TableHead className="whitespace-nowrap">Fecha</TableHead>
                    <TableHead className="text-right whitespace-nowrap">
                      {director ? "Acciones" : "Estado"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(insumosQ.data ?? []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        Sin solicitudes pendientes.
                      </TableCell>
                    </TableRow>
                  )}
                  {(insumosQ.data ?? []).map((i: any) => (
                    <TableRow key={i.id}>
                      <TableCell className="font-medium whitespace-nowrap max-w-[240px]">
                        <TruncatedCell>{i.nombre}</TruncatedCell>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="outline">{i.unidad}</Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {i.categoria ? (
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${toneFor(i.categoria.id)}`}
                          >
                            {i.categoria.nombre}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">Sin categoría</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {i.solicitante?.nombre_completo ?? i.solicitante?.email ?? "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {new Date(i.created_at).toLocaleDateString("es-MX")}
                      </TableCell>
                      <TableCell className="text-right space-x-2 whitespace-nowrap">
                        {director ? (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setEditInsumo(i)}
                              title="Editar antes de autorizar"
                              aria-label="Editar insumo pendiente"
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => {
                                const unidadCatalogo = (unidadesQ.data ?? []).find(
                                  (u: any) => u.codigo.toUpperCase() === i.unidad.toUpperCase(),
                                );
                                if (
                                  unidadesQ.isSuccess &&
                                  unidadCatalogo?.estatus !== "autorizado"
                                ) {
                                  setCatalogoPendiente({ tipo: "unidad", nombre: i.unidad });
                                  setOpenUnidades(true);
                                  return;
                                }
                                const categoriaCatalogo = (categoriasQ.data ?? []).find(
                                  (c: any) => c.id === i.categoria_id,
                                );
                                if (
                                  categoriasQ.isSuccess &&
                                  i.categoria_id &&
                                  categoriaCatalogo?.estatus !== "autorizado"
                                ) {
                                  setCatalogoPendiente({
                                    tipo: "categoria",
                                    nombre: i.categoria?.nombre ?? "la categoría asociada",
                                  });
                                  setOpenCategorias(true);
                                  return;
                                }
                                autorizarMut.mutate({ data: { id: i.id } });
                              }}
                            >
                              <Check className="size-4 mr-1" /> Autorizar
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => rechazarMut.mutate({ data: { id: i.id } })}
                            >
                              <X className="size-4 mr-1" /> Rechazar
                            </Button>
                          </>
                        ) : (
                          <Badge variant="secondary">Pendiente</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TabsContent>

            <TabsContent value="rechazado" className="mt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Unidad</TableHead>
                    <TableHead>Categoría</TableHead>
                    <TableHead>Solicitado por</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(insumosQ.data ?? []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                        No hay insumos rechazados con esos filtros.
                      </TableCell>
                    </TableRow>
                  )}
                  {(insumosQ.data ?? []).map((i: any) => (
                    <TableRow key={i.id}>
                      <TableCell className="max-w-[240px] font-medium">
                        <TruncatedCell>{i.nombre}</TruncatedCell>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{i.unidad}</Badge>
                      </TableCell>
                      <TableCell>{i.categoria?.nombre ?? "Sin categoría"}</TableCell>
                      <TableCell>
                        {i.solicitante?.nombre_completo ?? i.solicitante?.email ?? "—"}
                      </TableCell>
                      <TableCell>{new Date(i.created_at).toLocaleDateString("es-MX")}</TableCell>
                      <TableCell>
                        <Badge variant="destructive">Rechazado</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TabsContent>
          </Tabs>
        </Card>
      </TooltipProvider>

      <SolicitarDialog
        open={openSolicitar}
        onOpenChange={setOpenSolicitar}
        categorias={categoriasQ.data ?? []}
        unidades={unidadesQ.data ?? []}
        isDirector={director}
      />
      {director && <ImportarInsumosDialog open={openImportar} onOpenChange={setOpenImportar} />}
      {director && (
        <CategoriasDialog
          open={openCategorias}
          onOpenChange={(open) => {
            setOpenCategorias(open);
            if (!open && catalogoPendiente?.tipo === "categoria") setCatalogoPendiente(null);
          }}
          categorias={categoriasQ.data ?? []}
          aviso={catalogoPendiente?.tipo === "categoria" ? catalogoPendiente.nombre : null}
        />
      )}
      {director && (
        <UnidadesDialog
          open={openUnidades}
          onOpenChange={(open) => {
            setOpenUnidades(open);
            if (!open && catalogoPendiente?.tipo === "unidad") setCatalogoPendiente(null);
          }}
          unidades={unidadesQ.data ?? []}
          aviso={catalogoPendiente?.tipo === "unidad" ? catalogoPendiente.nombre : null}
        />
      )}
      {editInsumo && (
        <EditarInsumoDialog
          insumo={editInsumo}
          categorias={categoriasQ.data ?? []}
          unidades={unidadesQ.data ?? []}
          onClose={() => setEditInsumo(null)}
        />
      )}
      {historialFor && (
        <HistorialDialog insumo={historialFor} onClose={() => setHistorialFor(null)} />
      )}
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <Card className={`p-4 ${accent ? "border-amber-300 bg-amber-50" : ""}`}>
      <div className="flex items-center gap-3">
        <div
          className={`rounded-md p-2 ${accent ? "bg-amber-100 text-amber-700" : "bg-primary/10 text-primary-ink"}`}
        >
          {icon}
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-semibold">{value}</p>
        </div>
      </div>
    </Card>
  );
}

function SolicitarDialog({
  open,
  onOpenChange,
  categorias,
  unidades,
  isDirector,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  categorias: any[];
  unidades: any[];
  isDirector: boolean;
}) {
  const qc = useQueryClient();
  const defaultUnidad = unidades[0]?.codigo ?? "";
  const [nombre, setNombre] = useState("");
  const [unidad, setUnidad] = useState<string>(defaultUnidad);
  const [categoriaId, setCategoriaId] = useState<string>("none");
  const [unidadNueva, setUnidadNueva] = useState("");
  const [unidadNuevaNombre, setUnidadNuevaNombre] = useState("");
  const [categoriaNueva, setCategoriaNueva] = useState("");
  const [disponibleRenta, setDisponibleRenta] = useState<boolean>(false);

  // Ensure unidad has a valid default when unidades load
  if (!unidad && defaultUnidad) {
    setUnidad(defaultUnidad);
  }

  const mut = useMutation({
    mutationFn: useServerFn(solicitarInsumo),
    onSuccess: () => {
      toast.success(
        isDirector
          ? "Insumo creado y autorizado."
          : "Insumo solicitado. Pendiente de autorización.",
      );
      qc.invalidateQueries({ queryKey: ["insumos"] });
      qc.invalidateQueries({ queryKey: ["insumos-metricas"] });
      setNombre("");
      setUnidad(defaultUnidad);
      setCategoriaId("none");
      setUnidadNueva("");
      setUnidadNuevaNombre("");
      setCategoriaNueva("");
      setDisponibleRenta(false);
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isDirector ? "Nuevo insumo" : "Solicitar insumo"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="solicitar-dialog-nombre">Nombre</Label>
            <Input
              id="solicitar-dialog-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={200}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="solicitar-dialog-unidad">Unidad</Label>
              <Select value={unidad} onValueChange={(v) => setUnidad(v)}>
                <SelectTrigger id="solicitar-dialog-unidad">
                  <SelectValue placeholder="Seleccionar..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    value="__nueva__"
                    className="mb-1 cursor-pointer bg-accent font-semibold text-primary-ink focus:bg-primary/20 focus:text-primary-ink"
                  >
                    {isDirector ? "+ Agregar nueva unidad" : "+ Solicitar unidad nueva"}
                  </SelectItem>
                  {unidades.length === 0 && (
                    <div className="px-2 py-1.5 text-xs text-muted-foreground">
                      Sin unidades. Pide al Director crearlas.
                    </div>
                  )}
                  {unidades.map((u: any) => (
                    <SelectItem key={u.id} value={u.codigo}>
                      {u.codigo}
                      {u.nombre ? ` — ${u.nombre}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {unidad === "__nueva__" && (
                <div className="mt-2 space-y-2">
                  <div>
                    <Label htmlFor="unidad-nueva-codigo-catalogo" className="text-xs">
                      Código
                    </Label>
                    <Input
                      id="unidad-nueva-codigo-catalogo"
                      value={unidadNueva}
                      onChange={(e) =>
                        setUnidadNueva(
                          e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, "")
                            .slice(0, 10),
                        )
                      }
                      placeholder="Ej. CUB"
                      maxLength={10}
                    />
                  </div>
                  <div>
                    <Label htmlFor="unidad-nueva-nombre-catalogo" className="text-xs">
                      Nombre (opcional)
                    </Label>
                    <Input
                      id="unidad-nueva-nombre-catalogo"
                      value={unidadNuevaNombre}
                      onChange={(e) => setUnidadNuevaNombre(e.target.value)}
                      placeholder="Ej. Cubeta"
                      maxLength={100}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {isDirector ? "Se creará autorizada al guardar." : "En espera de autorización."}
                  </p>
                </div>
              )}
            </div>
            <div>
              <Label htmlFor="solicitar-dialog-categoria">Categoría</Label>
              <Select value={categoriaId} onValueChange={setCategoriaId}>
                <SelectTrigger id="solicitar-dialog-categoria">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    value="__nueva__"
                    className="mb-1 cursor-pointer bg-accent font-semibold text-primary-ink focus:bg-primary/20 focus:text-primary-ink"
                  >
                    {isDirector ? "+ Agregar nueva categoría" : "+ Solicitar categoría nueva"}
                  </SelectItem>
                  <SelectItem value="none">Sin categoría</SelectItem>
                  {categorias.map((c) => (
                    <SelectItem key={c.id} value={c.id} disabled={c.estatus !== "autorizado"}>
                      {c.nombre}
                      {c.estatus === "pendiente"
                        ? " (en espera de autorización)"
                        : c.estatus === "rechazado"
                          ? " (rechazada)"
                          : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {categoriaId === "__nueva__" && (
                <div className="mt-2 space-y-2">
                  <Input
                    aria-label="Nombre de categoría nueva"
                    value={categoriaNueva}
                    onChange={(e) => setCategoriaNueva(e.target.value)}
                    placeholder="Nombre de categoría"
                    maxLength={100}
                  />
                  <p className="text-xs text-muted-foreground">
                    {isDirector ? "Se creará autorizada al guardar." : "En espera de autorización."}
                  </p>
                </div>
              )}
            </div>
          </div>
          {isDirector && (
            <div className="flex items-start gap-2 pt-1">
              <Checkbox
                id="disponible-renta-nuevo"
                checked={disponibleRenta}
                onCheckedChange={(v) => setDisponibleRenta(v === true)}
              />
              <div className="grid gap-0.5">
                <Label htmlFor="disponible-renta-nuevo" className="cursor-pointer">
                  Disponible para rentas
                </Label>
                <p className="text-xs text-muted-foreground">
                  Si se activa, este insumo podrá seleccionarse al crear una renta.
                </p>
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={
              !nombre.trim() ||
              !unidad ||
              (unidad === "__nueva__" && !unidadNueva) ||
              (categoriaId === "__nueva__" && !categoriaNueva.trim()) ||
              mut.isPending
            }
            onClick={() =>
              mut.mutate({
                data: {
                  nombre: nombre.trim(),
                  unidad: unidad === "__nueva__" ? unidadNueva : unidad,
                  ...(unidad === "__nueva__"
                    ? { unidadNueva: { codigo: unidadNueva, nombre: unidadNuevaNombre.trim() } }
                    : {}),
                  categoriaId:
                    categoriaId === "none" || categoriaId === "__nueva__" ? null : categoriaId,
                  ...(categoriaId === "__nueva__" ? { categoriaNueva: categoriaNueva.trim() } : {}),
                  ...(isDirector ? { disponibleRenta } : {}),
                },
              })
            }
          >
            {isDirector ? "Crear" : "Solicitar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function derivarPrefijoUI(nombre: string): string {
  const clean = nombre.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return (clean + "XXX").slice(0, 3);
}

function CategoriasDialog({
  open,
  onOpenChange,
  categorias,
  aviso,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  categorias: any[];
  aviso: string | null;
}) {
  const confirm = useConfirm();
  const qc = useQueryClient();
  const [nueva, setNueva] = useState("");
  const [nuevoPrefijo, setNuevoPrefijo] = useState("");
  const [editing, setEditing] = useState<{ id: string; nombre: string; prefijo: string } | null>(
    null,
  );

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["insumo-categorias"] });
    qc.invalidateQueries({ queryKey: ["insumos-metricas"] });
    qc.invalidateQueries({ queryKey: ["insumos"] });
  };

  const crearMut = useMutation({
    mutationFn: useServerFn(crearCategoria),
    onSuccess: () => {
      toast.success("Categoría creada");
      setNueva("");
      setNuevoPrefijo("");
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const editMut = useMutation({
    mutationFn: useServerFn(editarCategoria),
    onSuccess: () => {
      toast.success("Categoría actualizada");
      setEditing(null);
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: useServerFn(eliminarCategoria),
    onSuccess: () => {
      toast.success("Categoría eliminada");
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const revisarMut = useMutation({
    mutationFn: useServerFn(revisarCategoria),
    onSuccess: () => {
      toast.success("Solicitud de categoría revisada");
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const prefijoAuto = nueva.trim() ? derivarPrefijoUI(nueva.trim()) : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Categorías de insumos</DialogTitle>
        </DialogHeader>
        {aviso && (
          <Alert>
            <AlertTriangle className="size-4" />
            <AlertTitle>Falta autorizar la categoría</AlertTitle>
            <AlertDescription>
              Autoriza {aviso} en este catálogo. Después vuelve a Pendientes para autorizar el
              insumo.
            </AlertDescription>
          </Alert>
        )}
        <div className="space-y-3">
          <div className="grid grid-cols-[100px_minmax(0,1fr)] gap-2 items-end sm:grid-cols-[minmax(0,1fr)_100px_auto]">
            <div className="col-span-2 min-w-0 sm:col-span-1">
              <Label htmlFor="categorias-dialog-nombre" className="text-xs">
                Nombre
              </Label>
              <Input
                id="categorias-dialog-nombre"
                value={nueva}
                onChange={(e) => setNueva(e.target.value)}
                placeholder="Nueva categoría..."
                maxLength={100}
              />
            </div>
            <div>
              <Label htmlFor="categorias-dialog-prefijo" className="text-xs">
                Prefijo
              </Label>
              <Input
                id="categorias-dialog-prefijo"
                value={nuevoPrefijo}
                onChange={(e) =>
                  setNuevoPrefijo(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, "")
                      .slice(0, 3),
                  )
                }
                placeholder={prefijoAuto || "AUTO"}
                maxLength={3}
                className="font-mono uppercase"
              />
            </div>
            <Button
              disabled={!nueva.trim() || crearMut.isPending}
              onClick={() =>
                crearMut.mutate({
                  data: {
                    nombre: nueva.trim(),
                    prefijo: nuevoPrefijo.length === 3 ? nuevoPrefijo : undefined,
                  },
                })
              }
            >
              <Plus /> Agregar
            </Button>
          </div>
          <div className="border rounded-md divide-y max-h-80 overflow-y-auto">
            {categorias.length === 0 && (
              <p className="text-sm text-muted-foreground p-4 text-center">Sin categorías aún.</p>
            )}
            {categorias.map((c) => (
              <div
                key={c.id}
                className="space-y-2 p-3 sm:flex sm:items-center sm:gap-2 sm:space-y-0 sm:p-2"
              >
                {editing && editing.id === c.id ? (
                  <div className="grid grid-cols-[minmax(0,1fr)_80px] gap-2 sm:contents">
                    <Input
                      aria-label="Nombre de categoría"
                      value={editing.nombre}
                      onChange={(e) =>
                        setEditing((prev) => (prev ? { ...prev, nombre: e.target.value } : prev))
                      }
                      maxLength={100}
                      className="min-w-0 sm:flex-1"
                    />
                    <Input
                      aria-label="Prefijo de categoría"
                      value={editing.prefijo}
                      onChange={(e) =>
                        setEditing((prev) =>
                          prev
                            ? {
                                ...prev,
                                prefijo: e.target.value
                                  .toUpperCase()
                                  .replace(/[^A-Z0-9]/g, "")
                                  .slice(0, 3),
                              }
                            : prev,
                        )
                      }
                      maxLength={3}
                      className="w-20 font-mono uppercase"
                    />
                    <div className="col-span-2 flex gap-2 sm:contents">
                      <Button
                        size="sm"
                        onClick={() =>
                          editing &&
                          editMut.mutate({
                            data: {
                              id: editing.id,
                              nombre: editing.nombre.trim(),
                              prefijo: editing.prefijo.length === 3 ? editing.prefijo : undefined,
                            },
                          })
                        }
                      >
                        Guardar
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setEditing(null)}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <span className="min-w-0 flex-1 basis-32 break-words text-sm">
                        {c.nombre}
                      </span>
                      <Badge variant="outline" className="shrink-0 font-mono">
                        {c.prefijo ?? "—"}
                      </Badge>
                      {c.estatus === "pendiente" && (
                        <Badge variant="secondary">En espera de autorización</Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                      {c.estatus === "pendiente" ? (
                        <>
                          <Button
                            size="sm"
                            onClick={() => revisarMut.mutate({ data: { id: c.id, aprobar: true } })}
                          >
                            <Check className="size-4 mr-1" /> Autorizar
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              revisarMut.mutate({ data: { id: c.id, aprobar: false } })
                            }
                          >
                            <X className="size-4 mr-1" /> Rechazar
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Editar categoría ${c.nombre}`}
                          onClick={() =>
                            setEditing({ id: c.id, nombre: c.nombre, prefijo: c.prefijo ?? "" })
                          }
                        >
                          <Pencil />
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Eliminar categoría ${c.nombre}`}
                        onClick={async () => {
                          const confirmed = await confirm({
                            title: `¿Eliminar "${c.nombre}"?`,
                            description: "La categoría se quitará del catálogo de insumos.",
                            confirmLabel: "Eliminar",
                            destructive: true,
                          });
                          if (confirmed) delMut.mutate({ data: { id: c.id } });
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EditarInsumoDialog({
  insumo,
  categorias,
  unidades,
  onClose,
}: {
  insumo: any;
  categorias: any[];
  unidades: any[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [nombre, setNombre] = useState(insumo.nombre);
  const [unidad, setUnidad] = useState<Unidad>(insumo.unidad);
  const [categoriaId, setCategoriaId] = useState<string>(insumo.categoria_id ?? "none");
  const [disponibleRenta, setDisponibleRenta] = useState<boolean>(!!insumo.disponible_renta);

  const mut = useMutation({
    mutationFn: useServerFn(editarInsumo),
    onSuccess: () => {
      toast.success("Insumo actualizado");
      qc.invalidateQueries({ queryKey: ["insumos"] });
      qc.invalidateQueries({ queryKey: ["insumos-renta"] });
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar insumo</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-[140px_1fr] gap-3">
            <div>
              <Label htmlFor="editar-insumo-dialog-codigo">Código</Label>
              <Input
                id="editar-insumo-dialog-codigo"
                value={insumo.codigo ?? ""}
                readOnly
                className="font-mono uppercase"
              />
            </div>
            <div>
              <Label htmlFor="editar-insumo-dialog-nombre">Nombre</Label>
              <Input
                id="editar-insumo-dialog-nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                maxLength={200}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="editar-insumo-dialog-unidad">Unidad</Label>
              <Select value={unidad} onValueChange={(v) => setUnidad(v)}>
                <SelectTrigger id="editar-insumo-dialog-unidad">
                  <SelectValue placeholder="Seleccionar..." />
                </SelectTrigger>
                <SelectContent>
                  {unidades.map((u: any) => (
                    <SelectItem key={u.id} value={u.codigo}>
                      {u.codigo}
                      {u.nombre ? ` — ${u.nombre}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="editar-insumo-dialog-categoria">Categoría</Label>
              <Select value={categoriaId} onValueChange={setCategoriaId}>
                <SelectTrigger id="editar-insumo-dialog-categoria">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin categoría</SelectItem>
                  {categorias.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/40">
            <Checkbox
              checked={disponibleRenta}
              onCheckedChange={(v) => setDisponibleRenta(v === true)}
              className="mt-0.5"
            />
            <div className="flex-1">
              <p className="text-sm font-medium">Disponible para rentas</p>
              <p className="text-xs text-muted-foreground">
                Si está activo, el insumo podrá seleccionarse al crear una solicitud de renta en
                obra.
              </p>
            </div>
          </label>

          <p className="text-xs text-muted-foreground">
            El código se asigna automáticamente según la categoría y no se puede editar.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!nombre.trim() || mut.isPending}
            onClick={() =>
              mut.mutate({
                data: {
                  id: insumo.id,
                  nombre: nombre.trim(),
                  unidad,
                  categoriaId: categoriaId === "none" ? null : categoriaId,
                  disponibleRenta,
                },
              })
            }
          >
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HistorialDialog({ insumo, onClose }: { insumo: any; onClose: () => void }) {
  const fn = useServerFn(getHistorialPrecios);
  const q = useQuery({
    queryKey: ["insumo-historial", insumo.id],
    queryFn: () => fn({ data: { insumoId: insumo.id } }),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Historial de precios — {insumo.nombre}</DialogTitle>
        </DialogHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Precio unitario</TableHead>
              <TableHead>Cantidad</TableHead>
              <TableHead>Proveedor</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(q.data ?? []).length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground py-6">
                  Sin historial. Se alimentará desde las órdenes de compra.
                </TableCell>
              </TableRow>
            )}
            {(q.data ?? []).map((h: any) => (
              <TableRow key={h.id}>
                <TableCell>{new Date(h.fecha).toLocaleDateString("es-MX")}</TableCell>
                <TableCell>{fmtMoney(Number(h.precio_unitario))}</TableCell>
                <TableCell>{h.cantidad ?? "—"}</TableCell>
                <TableCell>{h.proveedor ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DialogContent>
    </Dialog>
  );
}

function UnidadesDialog({
  open,
  onOpenChange,
  unidades,
  aviso,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  unidades: any[];
  aviso: string | null;
}) {
  const confirm = useConfirm();
  const qc = useQueryClient();
  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [editing, setEditing] = useState<{ id: string; codigo: string; nombre: string } | null>(
    null,
  );

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["insumo-unidades"] });
    qc.invalidateQueries({ queryKey: ["insumos"] });
  };

  const crearMut = useMutation({
    mutationFn: useServerFn(crearUnidad),
    onSuccess: () => {
      toast.success("Unidad creada");
      setCodigo("");
      setNombre("");
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const editMut = useMutation({
    mutationFn: useServerFn(editarUnidad),
    onSuccess: () => {
      toast.success("Unidad actualizada");
      setEditing(null);
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: useServerFn(eliminarUnidad),
    onSuccess: () => {
      toast.success("Unidad eliminada");
      invalidate();
    },
    onError: (e: any) => toast.error(e.message),
  });
  const revisarMut = useMutation({
    mutationFn: useServerFn(revisarUnidad),
    onSuccess: (_result, variables) => {
      toast.success("Solicitud de unidad revisada");
      invalidate();
      if (
        variables?.data?.aprobar &&
        unidades.some((unidad) => unidad.id === variables.data.id && unidad.codigo === aviso)
      ) {
        onOpenChange(false);
      }
    },
    onError: (e: any) => toast.error(e.message),
  });

  const unidadPendiente = unidades.find(
    (unidad) => unidad.codigo.toUpperCase() === aviso?.toUpperCase(),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Unidades de medida</DialogTitle>
          <DialogDescription>
            El código (ej. <span className="font-mono">PZA</span>) es el que aparece en los insumos.
            El nombre es opcional para mayor claridad.
          </DialogDescription>
        </DialogHeader>
        {aviso && (
          <Alert>
            <AlertTriangle className="size-4" />
            <AlertTitle>Autoriza primero la unidad {aviso}</AlertTitle>
            <AlertDescription>
              {unidadPendiente
                ? "Este insumo no se puede autorizar hasta que esta unidad de medida esté autorizada."
                : "Esta unidad aún no está en el catálogo. Regístrala primero para poder autorizar el insumo."}{" "}
              Al terminar, vuelve a Pendientes y autoriza el insumo.
            </AlertDescription>
          </Alert>
        )}
        <div className="space-y-3">
          <div className="grid grid-cols-[110px_1fr_auto] gap-2 items-end">
            <div>
              <Label htmlFor="unidades-dialog-codigo" className="text-xs">
                Código
              </Label>
              <Input
                id="unidades-dialog-codigo"
                value={codigo}
                onChange={(e) =>
                  setCodigo(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, "")
                      .slice(0, 10),
                  )
                }
                placeholder={aviso ?? "PZA"}
                maxLength={10}
                className="font-mono uppercase"
              />
            </div>
            <div>
              <Label htmlFor="unidades-dialog-nombre-opcional" className="text-xs">
                Nombre (opcional)
              </Label>
              <Input
                id="unidades-dialog-nombre-opcional"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Pieza"
                maxLength={100}
              />
            </div>
            <Button
              disabled={!codigo.trim() || crearMut.isPending}
              onClick={() =>
                crearMut.mutate({
                  data: {
                    codigo: codigo.trim(),
                    nombre: nombre.trim() || null,
                  },
                })
              }
            >
              <Plus /> Agregar
            </Button>
          </div>
          <div className="border rounded-md divide-y max-h-80 overflow-auto">
            {unidades.length === 0 && (
              <p className="text-sm text-muted-foreground p-4 text-center">Sin unidades aún.</p>
            )}
            {unidades.map((u: any) => (
              <div key={u.id} className="flex items-center gap-2 p-2">
                {editing && editing.id === u.id ? (
                  <>
                    <Input
                      aria-label="Código de unidad"
                      value={editing.codigo}
                      onChange={(e) =>
                        setEditing((prev) =>
                          prev
                            ? {
                                ...prev,
                                codigo: e.target.value
                                  .toUpperCase()
                                  .replace(/[^A-Z0-9]/g, "")
                                  .slice(0, 10),
                              }
                            : prev,
                        )
                      }
                      maxLength={10}
                      className="w-24 font-mono uppercase"
                    />
                    <Input
                      aria-label="Nombre de unidad"
                      value={editing.nombre}
                      onChange={(e) =>
                        setEditing((prev) => (prev ? { ...prev, nombre: e.target.value } : prev))
                      }
                      maxLength={100}
                      className="flex-1"
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        editing &&
                        editMut.mutate({
                          data: {
                            id: editing.id,
                            codigo: editing.codigo.trim(),
                            nombre: editing.nombre.trim() || null,
                          },
                        })
                      }
                    >
                      Guardar
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditing(null)}>
                      Cancelar
                    </Button>
                  </>
                ) : (
                  <>
                    <Badge variant="outline" className="font-mono">
                      {u.codigo}
                    </Badge>
                    {aviso?.toUpperCase() === u.codigo.toUpperCase() && (
                      <Badge variant="secondary">Requerida por insumo pendiente</Badge>
                    )}
                    <span className="flex-1 text-sm text-muted-foreground">{u.nombre ?? "—"}</span>
                    {u.estatus === "pendiente" && (
                      <Badge variant="secondary">En espera de autorización</Badge>
                    )}
                    {u.estatus === "pendiente" ? (
                      <>
                        <Button
                          size="sm"
                          onClick={() => revisarMut.mutate({ data: { id: u.id, aprobar: true } })}
                        >
                          <Check className="size-4 mr-1" /> Autorizar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => revisarMut.mutate({ data: { id: u.id, aprobar: false } })}
                        >
                          <X className="size-4 mr-1" /> Rechazar
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Editar unidad ${u.codigo}`}
                        onClick={() =>
                          setEditing({ id: u.id, codigo: u.codigo, nombre: u.nombre ?? "" })
                        }
                      >
                        <Pencil />
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Eliminar unidad ${u.codigo}`}
                      onClick={async () => {
                        const confirmed = await confirm({
                          title: `¿Eliminar la unidad "${u.codigo}"?`,
                          description: "La unidad se quitará del catálogo de insumos.",
                          confirmLabel: "Eliminar",
                          destructive: true,
                        });
                        if (confirmed) delMut.mutate({ data: { id: u.id } });
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
