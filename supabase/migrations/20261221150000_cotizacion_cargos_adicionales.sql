-- Cargos adicionales del proveedor (flete, maniobras) separados de los precios
-- unitarios. Cada elemento es {"concepto": text, "monto": number}. En la orden
-- de compra se guarda una copia, ya incluida en ordenes_compra.total.
ALTER TABLE public.cotizacion_solicitudes
  ADD COLUMN IF NOT EXISTS cargos jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(cargos) = 'array');

ALTER TABLE public.ordenes_compra
  ADD COLUMN IF NOT EXISTS cargos jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(cargos) = 'array');

NOTIFY pgrst, 'reload schema';
