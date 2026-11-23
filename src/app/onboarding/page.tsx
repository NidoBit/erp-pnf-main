"use client";

import { Link, useNavigate } from "@/lib/navigation";
import { ChevronLeft } from "lucide-react";
import { useRef, useState } from "react";
import { useServerFn } from "@/lib/server-fn/client";
import { supabase } from "@/integrations/supabase/client";
import { completeOnboarding, getSessionContext } from "@/lib/api-client/auth.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/lib/toast";
import { useAuthStore } from "@/stores/auth";
import { gsap, MOTION_OK, useGSAP } from "@/lib/anim/gsap";

type TipoPersona = "moral" | "fisica";

function Onboarding() {
  const navigate = useNavigate();
  const finish = useServerFn(completeOnboarding);
  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);

  // Step 1
  const [tipoPersona, setTipoPersona] = useState<TipoPersona>("moral");
  const [razonSocial, setRazonSocial] = useState("");
  const [rfc, setRfc] = useState("");

  // Step 2
  const [nombreCompleto, setNombreCompleto] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!razonSocial.trim() || !rfc.trim()) {
      toast.error("Completa razón social y RFC");
      return;
    }
    setStep(2);
  };

  const handleStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { nombre_completo: nombreCompleto },
          emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      if (error) throw error;
      if (!data.session) {
        // attempt direct sign in (auto-confirm enabled)
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      }

      await finish({
        data: {
          tipo_persona: tipoPersona,
          razon_social: razonSocial.trim(),
          rfc: rfc.trim(),
          nombre_completo: nombreCompleto.trim(),
        },
      });

      // Re-sync session
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) {
        const ctx = await getSessionContext();
        useAuthStore.getState().setSession({
          userId: ctx.userId,
          profile: ctx.profile,
          roles: ctx.roles,
        });
      }

      toast.success("Empresa creada");
      navigate({ to: "/app", replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error desconocido";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  /**
   * El paso entra desde el lado hacia el que se avanza: a la derecha al
   * continuar, a la izquierda al volver. Sin esto, el formulario se sustituye
   * en el mismo frame y no se sabe si avanzaste o retrocediste.
   */
  const paso = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const el = paso.current;
      if (!el) return;

      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from(el, {
          autoAlpha: 0,
          x: step === 2 ? 10 : -10,
          duration: 0.24,
          ease: "power2.out",
          clearProps: "all",
        });
      });

      return () => mm.revert();
    },
    { dependencies: [step], scope: paso },
  );

  return (
    <div className="min-h-screen grid place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-lg space-y-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="size-4" />
          Volver al inicio
        </Link>
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Registrar empresa</CardTitle>
            <CardDescription>
              Paso {step} de 2 — {step === 1 ? "Datos de la empresa" : "Cuenta de Dirección"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {step === 1 && (
              <p className="mb-4 text-sm text-muted-foreground">
                Estos son los datos de registro de la empresa. En el siguiente paso crearás la cuenta de Dirección; al terminar entrarás al tablero corporativo.
              </p>
            )}
            <div ref={paso}>
              {step === 1 ? (
                <form onSubmit={handleStep1} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="tipo-persona">Tipo de persona</Label>
                    <Select
                      value={tipoPersona}
                      onValueChange={(v) => setTipoPersona(v as TipoPersona)}
                    >
                      <SelectTrigger id="tipo-persona">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="moral">Persona moral</SelectItem>
                        <SelectItem value="fisica">Persona física</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="razon">
                      {tipoPersona === "moral" ? "Razón social" : "Nombre completo"}
                    </Label>
                    <Input
                      id="razon"
                      value={razonSocial}
                      onChange={(e) => setRazonSocial(e.target.value)}
                      required
                      maxLength={255}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rfc">RFC</Label>
                    <Input
                      id="rfc"
                      value={rfc}
                      onChange={(e) => setRfc(e.target.value.toUpperCase())}
                      required
                      maxLength={13}
                      minLength={12}
                      aria-describedby="rfc-help"
                    />
                    <p id="rfc-help" className="text-xs leading-relaxed text-muted-foreground">
                      Identifica a la empresa y forma parte de sus datos de facturación en ERP PNF.
                    </p>
                  </div>
                  <Button type="submit" className="w-full">
                    Continuar
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleStep2} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="nombre">Nombre completo</Label>
                    <Input
                      id="nombre"
                      value={nombreCompleto}
                      onChange={(e) => setNombreCompleto(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="email">Correo electrónico</Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="password">Contraseña</Label>
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      autoComplete="new-password"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStep(1)}
                      disabled={submitting}
                    >
                      Atrás
                    </Button>
                    <Button type="submit" className="flex-1" disabled={submitting}>
                      {submitting ? "Creando…" : "Crear empresa y cuenta de Dirección"}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default Onboarding;
