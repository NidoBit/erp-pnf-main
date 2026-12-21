"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { inicialesAvatar, urlAvatar } from "@/lib/avatar";
import { roleColor, roleColorText } from "@/lib/roles/colors";
import { cn } from "@/lib/utils";

/**
 * Círculo de un perfil: la foto cargada si existe; si no, sus iniciales sobre el
 * color de su rol (el mismo del equipo en el dashboard de obra y del selector de
 * Roles). El nombre completo queda en el tooltip y para lectores de pantalla.
 */
export function PerfilAvatar({
  nombre,
  avatarUrl,
  color,
  className,
  tooltip = true,
}: {
  nombre: string | null | undefined;
  avatarUrl?: string | null;
  /** Hex del rol; sin él se usa el color base. */
  color?: string | null;
  className?: string;
  tooltip?: boolean;
}) {
  const etiqueta = nombre?.trim() || "Sin nombre";
  const src = urlAvatar(avatarUrl);
  const fondo = roleColor("", color);
  const circulo = (
    <Avatar className={cn("size-8", className)}>
      {src && <AvatarImage src={src} alt="" className="object-cover" />}
      {/* Con tooltip, el nombre accesible lo da el contenedor; sin él, cuentan las iniciales. */}
      <AvatarFallback
        className="text-xs font-semibold"
        style={{ backgroundColor: fondo, color: roleColorText(fondo) }}
        aria-hidden={tooltip || undefined}
      >
        {inicialesAvatar(nombre)}
      </AvatarFallback>
    </Avatar>
  );
  if (!tooltip) return circulo;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={etiqueta}
          tabIndex={0}
          className="inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {circulo}
        </span>
      </TooltipTrigger>
      <TooltipContent>{etiqueta}</TooltipContent>
    </Tooltip>
  );
}
