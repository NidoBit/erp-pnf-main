"use client";

import { Link, useNavigate } from "@/lib/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { crearObra, listCompanyUsers } from "@/lib/api-client/obras.functions";
import { listClientes, crearCliente } from "@/lib/api-client/clientes.functions";
import { validarRfcCliente } from "@/lib/cliente-rfc";
import {
  listUnidadesNegocio,
  crearUnidadNegocio,
} from "@/lib/api-client/unidades-negocio.functions";
import { usePermisos } from "@/hooks/usePermisos";
import { InviteDialog } from "@/components/equipo/EquipoModule";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "@/lib/toast";
import { Trash2, Plus, AlertCircle } from "lucide-react";
import {
  siguienteRolEquipo,
  validarComisionesEquipo,
  validarEquipoObra,
} from "@/lib/obra-utils";

const ROLES_OBRA = [
  { value: "residente", label: "Residente" },
  { value: "auxiliar", label: "Auxiliar" },
  { value: "administrativo", label: "Administrativo" },
  { value: "supervisor", label: "Supervisor" },
] as const;

type RolObra = "director" | "residente" | "auxiliar" | "administrativo" | "supervisor";
type TeamRow = { user_id: string; role: RolObra };
type ComisionRow = {
  user_id: string;
  porcentaje: number;
  base_calculo: "monto_contratado" | "monto_cobrado" | "utilidad";
};

function NuevaObra() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { can } = usePermisos();
  const puedeCrearObra = can("obras.crear");
  const puedeAsignarEquipo = can("obras.asignar_team");

  const [step, setStep] = useState<1 | 2>(1);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current !== step) stepHeading.current?.focus();
    previousStep.current = step;
  }, [step]);

  // Step 1
  const [nombre, setNombre] = useState("");
  const [unidadNegocioId, setUnidadNegocioId] = useState<string>("");
  const [clienteId, setClienteId] = useState<string>("");
  const [numeroContrato, setNumeroContrato] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaTerm, setFechaTerm] = useState("");

  // Step 2 (Equipo)
  const [team, setTeam] = useState<TeamRow[]>([]);
  const [comisiones, setComisiones] = useState<ComisionRow[]>([]);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [invitingUser, setInvitingUser] = useState(false);

  const teamValido = team.length > 0 && team.every((t) => !!t.user_id);
  const comisionesValidas =
    comisiones.every((c) => !!c.user_id) && !validarComisionesEquipo(team, comisiones);
  const puedeCrear = teamValido && comisionesValidas;

  const fetchClientes = useServerFn(listClientes);
  const fetchUsers = useServerFn(listCompanyUsers);
  const fetchUnidades = useServerFn(listUnidadesNegocio);
  const createObraFn = useServerFn(crearObra);

  const clientesQ = useQuery({
    queryKey: ["clientes"],
    queryFn: () => fetchClientes({ data: {} }),
  });
  const usersQ = useQuery({ queryKey: ["company-users"], queryFn: () => fetchUsers() });
  const unidadesQ = useQuery({ queryKey: ["unidades-negocio"], queryFn: () => fetchUnidades() });

  const usuariosEquipo = (usersQ.data ?? []).filter((u) =>
    team.some((t) => t.user_id === u.id),
  );
  const usuariosDisponiblesComision = usuariosEquipo.filter(
    (u) => !comisiones.some((c) => c.user_id === u.id),
  );

  const createObraM = useMutation({
    mutationFn: createObraFn,
    onSuccess: ({ obraId }) => {
      toast.success("Obra creada");
      qc.invalidateQueries({ queryKey: ["obras"] });
      navigate({ to: "/app/obras/$obraId", params: { obraId } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const goStep1 = () => {
    if (!nombre.trim()) return toast.error("Nombre requerido");
    if (!unidadNegocioId) return toast.error("Selecciona una unidad de negocio");
    if (!clienteId) return toast.error("Selecciona un cliente");
    setStep(2);
  };

  const handleSubmit = () => {
    const teamLimpio = team.filter((t) => !!t.user_id);
    const comisionesLimpias = comisiones.filter((c) => !!c.user_id);

    if (new Set(teamLimpio.map((member) => member.user_id)).size !== teamLimpio.length) {
      setTeamError("Cada persona solo puede aparecer una vez en el equipo de la obra");
      return;
    }
    if (teamLimpio.length !== team.length || comisionesLimpias.length !== comisiones.length) {
      setTeamError("Selecciona un usuario para cada miembro del equipo");
      return;
    }
    setTeamError(null);

    const errorEquipo = validarEquipoObra(teamLimpio);
    if (errorEquipo) return toast.error(errorEquipo);

    const errorComisiones = validarComisionesEquipo(teamLimpio, comisionesLimpias);
    if (errorComisiones) return toast.error(errorComisiones);

    createObraM.mutate({
      data: {
        nombre: nombre.trim(),
        unidad_negocio_id: unidadNegocioId,
        cliente_id: clienteId || null,
        numero_contrato: numeroContrato.trim() || undefined,
        ubicacion: ubicacion.trim() || undefined,
        fecha_inicio: fechaInicio || undefined,
        fecha_terminacion: fechaTerm || undefined,
        team: teamLimpio,
        comisiones: comisionesLimpias,
      },
    });
  };

  if (!puedeCrearObra || !puedeAsignarEquipo) {
    return (
      <p className="text-sm text-destructive">
        Necesitas permiso para crear obras y asignar su equipo.
      </p>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Nueva obra</h1>

      </div>

      <Stepper step={step} />

      {step === 1 && (
        <Card className="p-6 space-y-4">
          <h2 ref={stepHeading} tabIndex={-1} className="sr-only">Datos generales</h2>
          <div>
            <Label htmlFor="nombre">Nombre de la obra *</Label>
            <Input id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <UnidadNegocioSelector
            value={unidadNegocioId}
            onChange={setUnidadNegocioId}
            unidades={unidadesQ.data ?? []}
            isLoading={unidadesQ.isLoading}
            onCreated={(u) => {
              qc.invalidateQueries({ queryKey: ["unidades-negocio"] });
              setUnidadNegocioId(u.id);
            }}
          />
          <ClienteSelector
            value={clienteId}
            onChange={setClienteId}
            clientes={clientesQ.data ?? []}
            onCreated={(c) => {
              qc.invalidateQueries({ queryKey: ["clientes"] });
              setClienteId(c.id);
            }}
          />
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="contrato">Número de contrato</Label>
              <Input
                id="contrato"
                value={numeroContrato}
                onChange={(e) => setNumeroContrato(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ubic">Ubicación de la obra</Label>
              <Input
                id="ubic"
                value={ubicacion}
                onChange={(e) => setUbicacion(e.target.value)}
                placeholder="Dirección o link de Google Maps"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Puedes pegar un enlace de Google Maps; aparecerá clickeable en las órdenes de compra
                a proveedores.
              </p>
            </div>
            <div>
              <Label htmlFor="fi">Fecha de inicio</Label>
              <Input
                id="fi"
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ft">Fecha de terminación</Label>
              <Input
                id="ft"
                type="date"
                value={fechaTerm}
                onChange={(e) => setFechaTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => navigate({ to: "/app" })}>
              Cancelar
            </Button>
            <Button onClick={goStep1}>Continuar</Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card className="p-6 space-y-6">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 ref={stepHeading} tabIndex={-1} className="text-sm font-medium">Equipo asignado *</h2>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setInvitingUser(true)}>
                  <Plus className="size-3.5 mr-1" /> Crear usuario
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setTeam([...team, { user_id: "", role: siguienteRolEquipo(team) }])}
                >
                  <Plus className="size-3.5 mr-1" /> Agregar
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Mínimo un Residente y un Administrativo (máximo uno de cada uno).
            </p>
            <div className="space-y-2">
              {team.map((row, idx) => (
                <div key={idx} className="flex flex-wrap gap-2 items-center">
                  <Select
                    value={row.user_id}
                    onValueChange={(v) => {
                      const userIdAnterior = team[idx].user_id;
                      const next = [...team];
                      next[idx] = { ...next[idx], user_id: v };
                      setTeam(next);
                      if (
                        userIdAnterior &&
                        !next.some((member) => member.user_id === userIdAnterior)
                      ) {
                        setComisiones((prev) =>
                          prev.filter((commission) => commission.user_id !== userIdAnterior),
                        );
                      }
                    }}
                  >
                    <SelectTrigger aria-label={`Usuario del equipo ${idx + 1}`} className="flex-1 min-w-[160px]">
                      <SelectValue placeholder="Usuario" />
                    </SelectTrigger>
                    <SelectContent>
                      {(usersQ.data ?? [])
                        .filter((u) => !team.some((member, memberIndex) => memberIndex !== idx && member.user_id === u.id))
                        .map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.nombre_completo || u.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={row.role}
                    onValueChange={(v) => {
                      const next = [...team];
                      next[idx] = { ...next[idx], role: v as RolObra };
                      setTeam(next);
                    }}
                  >
                    <SelectTrigger aria-label={`Rol del equipo ${idx + 1}`} className="w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLES_OBRA.map((r) => {
                        const rolUnico = r.value === "residente" || r.value === "administrativo";
                        const yaAsignado = team.some((t, i) => i !== idx && t.role === r.value);
                        return (
                          <SelectItem
                            key={r.value}
                            value={r.value}
                            disabled={rolUnico && yaAsignado}
                          >
                            {r.label}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Quitar integrante del equipo"
                    onClick={() => {
                      const quitado = team[idx];
                      setTeam(team.filter((_, i) => i !== idx));
                      if (quitado.user_id) {
                        setComisiones((prev) =>
                          prev.filter((c) => c.user_id !== quitado.user_id),
                        );
                      }
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
            {teamError && <p role="alert" className="text-xs text-destructive mt-2">{teamError}</p>}
          </div>

          <div className="border-t pt-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-medium">Comisiones (opcional)</h2>
              <Button
                variant="outline"
                size="sm"
                disabled={
                  usuariosDisponiblesComision.length === 0 ||
                  comisiones.length >= usuariosEquipo.length
                }
                onClick={() =>
                  setComisiones([
                    ...comisiones,
                    { user_id: "", porcentaje: 0, base_calculo: "utilidad" },
                  ])
                }
              >
                <Plus className="size-3.5 mr-1" /> Agregar
              </Button>
            </div>
            <div className="space-y-2">
              {comisiones.map((row, idx) => (
                <div key={idx} className="flex flex-wrap gap-2 items-center">
                  <Select
                    value={row.user_id}
                    onValueChange={(v) => {
                      const next = [...comisiones];
                      next[idx] = { ...next[idx], user_id: v };
                      setComisiones(next);
                    }}
                  >
                    <SelectTrigger aria-label={`Usuario de comisión ${idx + 1}`} className="flex-1 min-w-[160px]">
                      <SelectValue placeholder="Usuario" />
                    </SelectTrigger>
                    <SelectContent>
                      {usuariosEquipo
                        .filter(
                          (user) =>
                            !comisiones.some(
                              (commission, commissionIndex) =>
                                commissionIndex !== idx && commission.user_id === user.id,
                            ),
                        )
                        .map((u) => (
                          <SelectItem key={u.id} value={u.id}>
                            {u.nombre_completo || u.email}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <Input
                    aria-label={`Porcentaje de comisión ${idx + 1}`}
                    type="number"
                    min={0}
                    max={100}
                    step={0.01}
                    className="w-24"
                    value={row.porcentaje || ""}
                    onChange={(e) => {
                      const next = [...comisiones];
                      next[idx] = { ...next[idx], porcentaje: Number(e.target.value) };
                      setComisiones(next);
                    }}
                  />
                  <span className="text-xs text-muted-foreground">%</span>
                  <Select
                    value={row.base_calculo}
                    onValueChange={(v) => {
                      const next = [...comisiones];
                      next[idx] = { ...next[idx], base_calculo: v as ComisionRow["base_calculo"] };
                      setComisiones(next);
                    }}
                  >
                    <SelectTrigger aria-label={`Base de cálculo de comisión ${idx + 1}`} className="w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="utilidad">Utilidad</SelectItem>
                      <SelectItem value="monto_contratado">Monto contratado</SelectItem>
                      <SelectItem value="monto_cobrado">Monto cobrado</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Quitar comisión"
                    onClick={() => setComisiones(comisiones.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-between items-center">
            <Button
              variant="ghost"
              onClick={() => navigate({ to: "/app" })}
              disabled={createObraM.isPending}
            >
              Cancelar
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)} disabled={createObraM.isPending}>
                Atrás
              </Button>
              {puedeCrearObra && puedeAsignarEquipo && (
                <Button onClick={handleSubmit} disabled={createObraM.isPending || !puedeCrear}>
                  {createObraM.isPending ? "Creando…" : "Crear obra"}
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}

      {invitingUser && (
        <InviteDialog
          onClose={() => setInvitingUser(false)}
          onReturnFocus={() => undefined}
          onCreated={(userId) => {
            void qc.invalidateQueries({ queryKey: ["company-users"] });
            setTeam((current) => [
              ...current,
              { user_id: userId, role: siguienteRolEquipo(current) },
            ]);
          }}
        />
      )}
    </div>
  );
}

function Stepper({ step }: { step: 1 | 2 }) {
  const items = [
    { n: 1, label: "Datos generales" },
    { n: 2, label: "Equipo" },
  ];
  return (
    <nav aria-label="Pasos para crear obra" className="flex items-center gap-2">
      {items.map((it, idx) => (
        <div key={it.n} aria-current={step === it.n ? "step" : undefined} className="flex items-center gap-2 flex-1">
          <div
            className={`size-7 rounded-full grid place-items-center text-xs font-medium ${
              step >= it.n ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            }`}
          >
            {it.n}
          </div>
          <span className={`text-sm ${step >= it.n ? "font-medium" : "text-muted-foreground"}`}>
            {it.label}
          </span>
          {idx < items.length - 1 && <div className="h-px bg-border flex-1" />}
        </div>
      ))}
    </nav>
  );
}

function ClienteSelector({
  value,
  onChange,
  clientes,
  onCreated,
}: {
  value: string;
  onChange: (v: string) => void;
  clientes: Array<{ id: string; razon_social: string; rfc: string }>;
  onCreated: (c: { id: string }) => void;
}) {
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const [tipoPersona, setTipoPersona] = useState<"moral" | "fisica">("moral");
  const [razonSocial, setRazonSocial] = useState("");
  const [rfc, setRfc] = useState("");
  const create = useServerFn(crearCliente);
  const m = useMutation({
    mutationFn: create,
    onSuccess: (c) => {
      toast.success("Cliente creado");
      onCreated(c);
      setOpen(false);
      setRazonSocial("");
      setRfc("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <Label htmlFor={`${fieldId}-cliente`}>Cliente *</Label>
      <div className="flex gap-2 mt-1.5">
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger id={`${fieldId}-cliente`} className="flex-1">
            <SelectValue placeholder="Selecciona cliente" />
          </SelectTrigger>
          <SelectContent>
            {clientes.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.razon_social} <span className="text-muted-foreground">· {c.rfc}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          <Plus className="size-4 mr-1" /> Nuevo
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="!h-auto !max-w-md">
          <DialogHeader>
            <DialogTitle>Nuevo cliente</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor={`${fieldId}-tipo`}>Tipo de persona</Label>
              <Select
                value={tipoPersona}
                onValueChange={(v) => setTipoPersona(v as "moral" | "fisica")}
              >
                <SelectTrigger id={`${fieldId}-tipo`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="moral">Persona moral</SelectItem>
                  <SelectItem value="fisica">Persona física</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor={`${fieldId}-razon`}>Razón social</Label>
              <Input id={`${fieldId}-razon`} value={razonSocial} maxLength={255} onChange={(e) => setRazonSocial(e.target.value)} />
            </div>
            <div>
              <Label htmlFor={`${fieldId}-rfc`}>RFC</Label>
              <Input id={`${fieldId}-rfc`} value={rfc} onChange={(e) => setRfc(e.target.value.toUpperCase())} />
            </div>
          </div>
          <DialogFooter className="gap-y-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (!razonSocial.trim()) return toast.error("Escribe la razón social del cliente.");
                const errorRfc = validarRfcCliente(rfc.trim(), tipoPersona);
                if (errorRfc) return toast.error(errorRfc);
                m.mutate({
                  data: {
                    tipo_persona: tipoPersona,
                    razon_social: razonSocial.trim(),
                    rfc: rfc.trim(),
                    datos_contacto: { nombre_contacto: "", email: "", telefono: "" },
                  },
                });
              }}
              disabled={m.isPending}
            >
              {m.isPending ? "Creando…" : "Crear"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function UnidadNegocioSelector({
  value,
  onChange,
  unidades,
  isLoading,
  onCreated,
}: {
  value: string;
  onChange: (v: string) => void;
  unidades: Array<{ id: string; nombre: string }>;
  isLoading: boolean;
  onCreated: (u: { id: string }) => void;
}) {
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const [nombre, setNombre] = useState("");
  const create = useServerFn(crearUnidadNegocio);
  const m = useMutation({
    mutationFn: create,
    onSuccess: (u) => {
      toast.success("Unidad creada");
      onCreated(u);
      setOpen(false);
      setNombre("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <Label htmlFor={`${fieldId}-unidad`}>Unidad de negocio *</Label>
      <div className="flex gap-2 mt-1.5">
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger id={`${fieldId}-unidad`} className="flex-1">
            <SelectValue placeholder={isLoading ? "Cargando…" : "Selecciona unidad"} />
          </SelectTrigger>
          <SelectContent>
            {unidades.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          <Plus className="size-4 mr-1" /> Nueva
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="!h-auto !max-w-md">
          <DialogHeader>
            <DialogTitle>Nueva unidad de negocio</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="nueva-unidad-nombre">Nombre *</Label>
              <Input
                id="nueva-unidad-nombre"
                placeholder="Ej. Residencial, Comercial, Industrial…"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.nativeEvent.isComposing &&
                    e.nativeEvent.keyCode !== 229 &&
                    nombre.trim()
                  ) {
                    e.preventDefault();
                    m.mutate({ data: { nombre: nombre.trim() } });
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter className="gap-y-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => m.mutate({ data: { nombre: nombre.trim() } })}
              disabled={!nombre.trim() || m.isPending}
            >
              {m.isPending ? "Creando…" : "Crear"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default NuevaObra;
