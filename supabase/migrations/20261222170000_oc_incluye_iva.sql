-- Las órdenes de compra incluyen el IVA: total = insumos + cargos + iva.
-- Los precios unitarios y los cargos se siguen guardando antes de IVA, y el
-- almacén y el costo de la obra también (el IVA es acreditable, no es costo).
alter table public.ordenes_compra
  add column if not exists iva numeric(14,2) not null default 0 check (iva >= 0);

-- Solo se recalculan las órdenes que nadie ha autorizado. Las ya autorizadas
-- conservan el importe que recibió el visto bueno (iva = 0).
update public.ordenes_compra
set iva = round(total * 0.16, 2),
    total = round(total, 2) + round(total * 0.16, 2)
where estatus in ('borrador', 'pendiente_autorizacion', 'rechazada')
  and iva = 0
  and total > 0
  and monto_pagado = 0;

notify pgrst, 'reload schema';
