# Reglas de negocio implementadas — ERP PNF

> Inventario funcional preparado a partir del código actual, funciones de servidor, migraciones y documentación del producto. Describe controles observables en el repositorio; no sustituye políticas contables, fiscales ni operativas que la empresa deba definir. Los permisos configurables pueden cambiar quién ejecuta una acción.

## Cómo leer este documento

- **Implementada:** el servidor o la base de datos aplica la regla en las operaciones relevantes.
- **Configurada:** la regla depende de permisos por empresa/obra o de los datos que capture la empresa.
- **Alcance de pantalla:** puede existir lógica de servidor aunque la ruta administrativa correspondiente todavía sea un marcador.

Las reglas se expresan desde el comportamiento observado. Para cambios, consultar las funciones indicadas y las migraciones asociadas.

## 1. Empresa, usuarios y acceso

1. Los datos de negocio pertenecen a una empresa y las consultas/escrituras quedan limitadas al contexto de empresa autorizado; la base refuerza el aislamiento mediante RLS. (API de `src/lib/api/`; políticas en `supabase/migrations/`.)
2. Las acciones protegidas validan autenticación, permisos y contexto en servidor. Ocultar rutas o botones en la interfaz no constituye por sí solo autorización.
3. Una cuenta puede tener roles. Los permisos efectivos se derivan de sus roles y de la matriz de permisos vigente.
4. El Director tiene acceso global según el perfil del producto. Los demás perfiles y roles personalizados dependen de los permisos configurados.
5. Los roles personalizados se basan en un perfil operativo permitido y conservan una matriz independiente. Los permisos nuevos no configurados para un rol personalizado quedan denegados.
6. En una obra, una excepción de permiso puede heredar, permitir o denegar la regla de empresa para un rol y acción. Las excepciones de obra no conceden por sí mismas acceso a esa obra ni quitan aprobaciones requeridas por el flujo.
7. La pertenencia de un integrante a una empresa puede activarse o desactivarse. Desactivar también bloquea el acceso de la cuenta; reactivar restaura la membresía y el acceso según sus demás permisos.
8. Cambios sensibles de configuración y operaciones de negocio seleccionadas quedan registrados en bitácora de auditoría.

## 2. Obras y presupuesto

1. Las obras se crean y consultan dentro de una empresa. Sus datos operativos y financieros se relacionan con la obra correspondiente.
2. La creación/edición de obras, asignación de equipo y configuración requieren el permiso correspondiente.
3. El presupuesto se administra por renglones y puede cargarse/importarse. Los flujos de estimación, órdenes de cambio y control de costos se relacionan con el presupuesto de la obra.
4. Un presupuesto puede pasar por autorización; las operaciones de autorización, reapertura o eliminación dependen del estado y de los permisos que valide cada función.
5. Las órdenes de cambio de presupuesto son distintas de las órdenes de compra. Las órdenes de cambio tienen su propio flujo de captura, envío y autorización.
6. La especificación del producto establece un Residente y un Administrativo por obra como equipo mínimo, con máximo uno de cada perfil. La obligatoriedad debe verificarse en el validador vigente antes de asumirla como restricción aplicada en todos los caminos de alta.

## 3. Compras y abastecimiento

### Requisiciones

1. Una requisición se registra en una obra y puede conservarse como borrador antes de enviarse.
2. La edición del borrador se limita por estado y, en las operaciones revisadas, por su creador.
3. La autorización o rechazo se restringe a actores con permiso y a requisiciones en estado pendiente; las transiciones registran quién autorizó/rechazó y cuándo donde el modelo lo contempla.
4. Las requisiciones aprobadas pueden relacionarse con solicitudes de cotización, comparativas, órdenes de compra y recepciones.
5. La cancelación solo procede desde estados permitidos por la función correspondiente.

### Cotizaciones y órdenes de compra

1. Las solicitudes de cotización se asocian a requisiciones y permiten registrar proveedores y respuestas.
2. Las respuestas de proveedores se agrupan para comparación y una propuesta seleccionada puede originar una orden de compra.
3. Una orden de compra tiene flujo de envío a autorización; solo puede autorizarse/rechazarse cuando está en el estado requerido.
4. La orden autorizada puede enviarse al proveedor y sus recepciones se registran contra sus partidas.
5. Una orden puede recibirse parcialmente; cada recepción registra cantidades y queda vinculada a la orden y a la obra.
6. El proceso documental contempla el paso posterior a Cuentas por pagar y Tesorería. La existencia de funciones no significa que todas las rutas administrativas de compras estén disponibles en la interfaz.

## 4. Almacén y periodos

1. Las recepciones se vinculan con órdenes de compra y sus partidas.
2. El almacén de obra trabaja con periodos semanales para capturar consumos y consultar históricos.
3. Al cerrar/bloquear una semana, sus datos quedan protegidos contra cambios ordinarios; la corrección requiere el flujo de solicitud de desbloqueo y resolución habilitado para usuarios autorizados.
4. El módulo operativo disponible es el de almacén de obra. La ruta llamada “Almacén central” aparece como marcador en la documentación de procesos consultada.

## 5. Estimaciones, destajos y subcontratos

1. Las estimaciones de obra se capturan por periodo y renglones del presupuesto; pueden guardarse como borrador y cerrarse/enviarse según el flujo de la entidad.
2. Destajos y subcontratos se relacionan con obra, tercero y alcance basado en renglones presupuestales.
3. Sus órdenes de cambio y estimaciones semanales tienen estados y operaciones de envío, autorización/rechazo y reapertura condicionadas por estado y permiso.
4. Las asignaciones de trabajadores a destajos tienen controles de asignación activa y disponibilidad; el sistema puede impedir asignaciones incompatibles.
5. Anticipos y estimaciones autorizadas pueden incorporarse a las obligaciones por pagar conforme a las funciones de pago.

## 6. Nómina y trabajadores

1. La nómina de obra se organiza por semana y obra. Se asignan trabajadores y se captura asistencia para el periodo.
2. El cierre de nómina consolida el periodo para revisión y pago; las funciones de pago trabajan con semanas y saldos pendientes.
3. El alta de trabajadores puede quedar autorizada directamente para perfiles con capacidad de administración o pendiente de autorización para otros usuarios.
4. Solo trabajadores autorizados quedan disponibles para asignación a nómina, conforme a las consultas del módulo.
5. Nómina de obra y personal/nómina de oficina son procesos separados.

## 7. Gastos, caja chica, rentas y gasolina

### Gastos de obra y oficina

1. Un gasto de obra se registra relacionado con una obra; su envío, aprobación/rechazo y cancelación dependen del estado y permiso.
2. Los gastos autorizados pueden aparecer como obligaciones pendientes de pago.
3. Gastos de oficina y su personal se gestionan en el contexto administrativo de empresa, no como gastos propios de una obra.

### Caja chica

1. La operación distingue asignación/entrega de fondos, captura de gastos y solicitud/revisión/reposición de reembolso.
2. El gasto requiere los datos y comprobantes solicitados por el formulario. La aprobación, revisión y pago dependen del estado y del permiso.
3. Las operaciones de fondos y gastos actualizan el saldo conforme a los movimientos registrados; no se documentan topes universales de gasto en el código revisado.

### Rentas

1. Una renta se solicita para una obra, puede cotizarse y requiere autorización según su flujo.
2. Llegada, devolución, renovaciones y eventos son operaciones diferenciadas asociadas al registro de renta.
3. Renovaciones, pagos, eliminaciones y cambios de estado se aceptan solo cuando la función correspondiente lo permite.

### Vales de gasolina

1. El vale se asocia a una obra y empieza pendiente de autorización.
2. Solo un vale pendiente puede autorizarse o rechazarse; la autorización registra autorizador, fecha y monto autorizado.
3. Solo un vale autorizado puede ligarse a un código/folio; la entrega/recepción sigue estados posteriores específicos.
4. Para pagar, los vales deben estar entregados o confirmados y conservar saldo pendiente. El pago valida que el total no exceda el saldo de la cuenta de tesorería y actualiza pagos, movimientos y saldo.

## 8. Cuentas por pagar, tesorería y contabilidad

1. Cuentas por pagar reúne obligaciones originadas en distintos módulos cuando existe integración implementada.
2. Los pagos se registran vinculados a la obligación y a una cuenta de salida, con monto, fecha y datos de referencia disponibles en el formulario/API.
3. Las funciones de pago validan estado/saldo de la obligación y saldo disponible de la cuenta cuando aplica; un pago ya cubierto no debe volver a pagarse.
4. Registrar un pago actualiza los movimientos y saldos relacionados en los flujos que implementan esa integración. Cancelación/reversión depende de la operación específica de cada módulo.
5. La contabilidad recibe asientos de ciertos eventos financieros. No se infieren de esta integración reglas fiscales, tratamiento contable integral ni cierre formal de periodo.
6. El condensado semanal y los reportes financieros son agregados de datos de operación. Sus cifras no deben considerarse estados financieros oficiales sin validar fórmulas y políticas contables con Administración.

## 9. Catálogos, terceros y tareas

1. Las altas de proveedores/terceros y trabajadores pueden requerir autorización. Solo se autoriza o rechaza una solicitud que siga pendiente.
2. Los insumos se administran en catálogos de empresa; algunas solicitudes de alta/cambio pasan por propuesta y autorización.
3. Las tareas se relacionan con una obra, tienen responsable/creador y estado. Las transiciones disponibles son las definidas por el catálogo del módulo.
4. Cada usuario consulta las tareas que tiene asignadas en las obras a las que tiene acceso. Dirección puede consultar todas las tareas de su empresa. El historial y las fotos siguen al responsable actual, incluso cuando quien creó la tarea se la asigna a otra persona.

## 10. Límites conocidos

- Los permisos base son configurables: esta lista no garantiza que un rol específico conserve permiso en todas las empresas.
- La UI puede exponer menos operaciones que las funciones del servidor. En particular, la documentación de procesos identifica rutas administrativas que aún son marcadores.
- No se establecen aquí topes monetarios generales, políticas fiscales, plazos de comprobación ni reglas contables que no se hayan encontrado codificadas.
- La fuente de mayor detalle para un comportamiento es la validación del servidor y la restricción de base de datos del flujo correspondiente.

## Fuentes principales

- `PRODUCT.md` — propósito, perfiles y reglas de producto.
- `docs/procesos-modulos.md` y `docs/proceso-requisiciones.md` — flujos funcionales observados y límites de pantallas.
- `src/lib/api/*.functions.ts` — validaciones y transiciones en servidor.
- `supabase/migrations/` — esquema, restricciones, políticas RLS y triggers.
