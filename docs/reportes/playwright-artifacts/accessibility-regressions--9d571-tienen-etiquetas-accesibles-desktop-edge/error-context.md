# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: accessibility-regressions.spec.ts >> los formularios de fondos de caja chica tienen etiquetas accesibles
- Location: tests\e2e\accessibility-regressions.spec.ts:71:1

# Error details

```
TimeoutError: locator.click: Timeout 15000ms exceeded.
Call log:
  - waiting for getByRole('tab', { name: 'Fondos', exact: true })

```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]:
  - generic [ref=f1e2]:
    - link "Saltar al contenido" [ref=f1e3] [cursor=pointer]:
      - /url: "#contenido"
    - complementary [ref=f1e4]:
      - generic [ref=f1e5]:
        - img "Logo ERP PNF" [ref=f1e6]
        - generic [ref=f1e7]:
          - paragraph [ref=f1e8]: ERP PNF
          - paragraph [ref=f1e9]: Constructora Naranja del Bajío, S.A. de C.V.
      - generic [ref=f1e10]:
        - searchbox "Buscar módulo" [ref=f1e13]
        - navigation "Navegación principal" [ref=f1e14]:
          - generic [ref=f1e15]:
            - paragraph [ref=f1e16]: Ampliación Nave Industrial Bajío
            - link "Requisiciones" [ref=f1e17] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/requisiciones
            - link "Almacén" [ref=f1e22] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/almacen-obra
            - link "Gastos 2 pendientes" [ref=f1e27] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/gastos-obra
              - generic [ref=f1e31]: Gastos
              - generic [ref=f1e32]:
                - generic [aria-hidden] [ref=f1e33]: "2"
                - generic [ref=f1e34]: 2 pendientes
            - link "Tareas" [ref=f1e35] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/tareas
            - link "Presupuesto" [ref=f1e40] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/presupuesto
            - link "Estimaciones 5 pendientes" [ref=f1e45] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/estimaciones
              - generic [ref=f1e48]: Estimaciones
              - generic [ref=f1e49]:
                - generic [aria-hidden] [ref=f1e50]: "5"
                - generic [ref=f1e51]: 5 pendientes
            - link "Nómina 1 pendiente" [ref=f1e52] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/nomina
              - generic [ref=f1e58]: Nómina
              - generic [ref=f1e59]:
                - generic [aria-hidden] [ref=f1e60]: "1"
                - generic [ref=f1e61]: 1 pendiente
            - link "Destajos" [ref=f1e62] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/destajos
            - link "Subcontratos" [ref=f1e68] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/subcontratos
            - link "Rentas" [ref=f1e75] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/rentas
            - link "Gasolinas 1 pendiente" [ref=f1e82] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/gasolinas
              - generic [ref=f1e86]: Gasolinas
              - generic [ref=f1e87]:
                - generic [aria-hidden] [ref=f1e88]: "1"
                - generic [ref=f1e89]: 1 pendiente
            - link "Caja chica 3 pendientes" [ref=f1e90] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/caja-chica
              - generic [ref=f1e96]: Caja chica
              - generic [ref=f1e97]:
                - generic [aria-hidden] [ref=f1e98]: "3"
                - generic [ref=f1e99]: 3 pendientes
            - link "Configuración" [ref=f1e100] [cursor=pointer]:
              - /url: /app/obras/03f8c174-6bfc-5e77-802f-65470a4a1d1d/configuracion
          - generic [ref=f1e105]:
            - paragraph [ref=f1e106]: Corporativo
            - link "Dashboard" [ref=f1e107] [cursor=pointer]:
              - /url: /app/dashboard
            - link "Obras" [ref=f1e114] [cursor=pointer]:
              - /url: /app/obras
            - link "Catálogos" [ref=f1e121] [cursor=pointer]:
              - /url: /app/catalogos
            - link "Nueva obra" [ref=f1e125] [cursor=pointer]:
              - /url: /app/obras/nueva
            - link "Configuración" [ref=f1e132] [cursor=pointer]:
              - /url: /app/configuracion
            - link "Auditoría" [ref=f1e137] [cursor=pointer]:
              - /url: /app/auditoria
          - generic [ref=f1e145]:
            - paragraph [ref=f1e146]: Compras
            - link "Requisiciones 9 pendientes" [ref=f1e147] [cursor=pointer]:
              - /url: /app/admin/requisiciones
              - generic [ref=f1e151]: Requisiciones
              - generic [ref=f1e152]:
                - generic [aria-hidden] [ref=f1e153]: "9"
                - generic [ref=f1e154]: 9 pendientes
            - link "Almacén central" [ref=f1e155] [cursor=pointer]:
              - /url: /app/admin/almacen-central
          - generic [ref=f1e160]:
            - paragraph [ref=f1e161]: Dinero
            - link "Cuentas por pagar 13 pendientes" [ref=f1e162] [cursor=pointer]:
              - /url: /app/admin/cuentas-por-pagar
              - generic [ref=f1e166]: Cuentas por pagar
              - generic [ref=f1e167]:
                - generic [aria-hidden] [ref=f1e168]: 9+
                - generic [ref=f1e169]: 13 pendientes
            - link "Tesorería" [ref=f1e170] [cursor=pointer]:
              - /url: /app/admin/tesoreria
            - link "Contabilidad" [ref=f1e175] [cursor=pointer]:
              - /url: /app/admin/contabilidad
            - link "Condensado semanal" [ref=f1e181] [cursor=pointer]:
              - /url: /app/admin/condensado-semanal
          - generic [ref=f1e185]:
            - paragraph [ref=f1e186]: Obra
            - link "Nómina 2 pendientes" [ref=f1e187] [cursor=pointer]:
              - /url: /app/admin/nomina
              - generic [ref=f1e193]: Nómina
              - generic [ref=f1e194]:
                - generic [aria-hidden] [ref=f1e195]: "2"
                - generic [ref=f1e196]: 2 pendientes
            - link "Destajos" [ref=f1e197] [cursor=pointer]:
              - /url: /app/admin/destajos
            - link "Subcontratos" [ref=f1e203] [cursor=pointer]:
              - /url: /app/admin/subcontratos
            - link "Rentas 1 pendiente" [ref=f1e210] [cursor=pointer]:
              - /url: /app/admin/rentas
              - generic [ref=f1e216]: Rentas
              - generic [ref=f1e217]:
                - generic [aria-hidden] [ref=f1e218]: "1"
                - generic [ref=f1e219]: 1 pendiente
            - link "Gasolinas 3 pendientes" [ref=f1e220] [cursor=pointer]:
              - /url: /app/admin/gasolinas
              - generic [ref=f1e224]: Gasolinas
              - generic [ref=f1e225]:
                - generic [aria-hidden] [ref=f1e226]: "3"
                - generic [ref=f1e227]: 3 pendientes
          - generic [ref=f1e228]:
            - paragraph [ref=f1e229]: Operación
            - link "Caja chica 2 pendientes" [ref=f1e230] [cursor=pointer]:
              - /url: /app/admin/caja-chica
              - generic [ref=f1e236]: Caja chica
              - generic [ref=f1e237]:
                - generic [aria-hidden] [ref=f1e238]: "2"
                - generic [ref=f1e239]: 2 pendientes
            - link "Gastos de oficina 3 pendientes" [ref=f1e240] [cursor=pointer]:
              - /url: /app/admin/gastos-oficina
              - generic [ref=f1e244]: Gastos de oficina
              - generic [ref=f1e245]:
                - generic [aria-hidden] [ref=f1e246]: "3"
                - generic [ref=f1e247]: 3 pendientes
            - link "Tareas" [ref=f1e248] [cursor=pointer]:
              - /url: /app/admin/tareas
    - generic [ref=f1e253]:
      - banner [ref=f1e254]:
        - generic [ref=f1e255]:
          - link "ERP PNF" [ref=f1e257] [cursor=pointer]:
            - /url: /app/dashboard
          - generic [ref=f1e264]:
            - button "Notificaciones, ninguna sin leer" [ref=f1e265] [cursor=pointer]
            - time [ref=f1e266]: miércoles 9 de diciembre de 2026
            - button "Cuenta de RN Ricardo Naranja Salazar" [ref=f1e267] [cursor=pointer]:
              - generic [ref=f1e268]: Cuenta de
              - generic [ref=f1e269]: RN
              - generic [ref=f1e271]: Ricardo Naranja Salazar
      - main [ref=f1e272]:
        - generic [ref=f1e273]:
          - generic [ref=f1e275]:
            - link "Volver a obras" [ref=f1e276] [cursor=pointer]:
              - /url: /app/obras
            - paragraph [ref=f1e281]: Ampliación Nave Industrial Bajío
          - generic [ref=f1e283]:
            - generic [ref=f1e285]:
              - heading "Caja Chica" [level=2] [ref=f1e286]
              - paragraph [ref=f1e290]: Control del efectivo y gastos de la obra
            - generic [ref=f1e291]:
              - generic [ref=f1e292]: Disponible estimado
              - generic [ref=f1e293]: $0.00
              - paragraph [ref=f1e294]: Entregado menos gastos pendientes
              - generic [ref=f1e295]:
                - generic [ref=f1e296]:
                  - generic [ref=f1e297]: Monto base
                  - generic [ref=f1e298]: $0.00
                - generic [ref=f1e299]:
                  - generic [ref=f1e300]: Entregado
                  - generic [ref=f1e301]: $0.00
                - generic [ref=f1e302]:
                  - generic [ref=f1e303]: Gastos pendientes
                  - generic [ref=f1e304]: $0.00
            - generic [ref=f1e305]:
              - heading "¿Qué quieres revisar?" [level=3] [ref=f1e306]
              - tablist "Secciones de caja chica" [ref=f1e307]:
                - tab "Reembolsos 3 en proceso · 4 en total" [selected] [ref=f1e308] [cursor=pointer]:
                  - generic [ref=f1e315]: Reembolsos
                  - generic [ref=f1e316]: 3 en proceso · 4 en total
                - tab "Fondos 0 en proceso · 2 solicitudes" [ref=f1e317] [cursor=pointer]:
                  - generic [ref=f1e324]: Fondos
                  - generic [ref=f1e325]: 0 en proceso · 2 solicitudes
                - tab "Asignaciones 1 asignaciones" [ref=f1e326] [cursor=pointer]:
                  - generic [ref=f1e335]: Asignaciones
                  - generic [ref=f1e336]: 1 asignaciones
              - tabpanel "Reembolsos 3 en proceso · 4 en total" [ref=f1e337]:
                - generic [ref=f1e338]:
                  - generic [ref=f1e339]:
                    - generic [ref=f1e340]:
                      - generic [ref=f1e341]:
                        - generic [ref=f1e342]: CC-2026-0008
                        - generic [ref=f1e343]: Solicitado
                      - generic [ref=f1e344]: "Semana 25 oct 2026 — 31 oct 2026 · Residente: Ing. Jorge Luis Mendoza Ríos"
                    - generic [ref=f1e345]:
                      - generic [ref=f1e346]: Aprobado
                      - generic [ref=f1e347]: $0.00
                  - button "Ver" [ref=f1e349] [cursor=pointer]
                - generic [ref=f1e350]:
                  - generic [ref=f1e351]:
                    - generic [ref=f1e352]:
                      - generic [ref=f1e353]:
                        - generic [ref=f1e354]: CC-2026-0007
                        - generic [ref=f1e355]: En revisión
                      - generic [ref=f1e356]: "Semana 18 oct 2026 — 24 oct 2026 · Residente: Ing. Jorge Luis Mendoza Ríos"
                    - generic [ref=f1e357]:
                      - generic [ref=f1e358]: Aprobado
                      - generic [ref=f1e359]: $0.00
                  - button "Ver" [ref=f1e361] [cursor=pointer]
                - generic [ref=f1e362]:
                  - generic [ref=f1e363]:
                    - generic [ref=f1e364]:
                      - generic [ref=f1e365]:
                        - generic [ref=f1e366]: CC-2026-0006
                        - generic [ref=f1e367]: Por reponer
                      - generic [ref=f1e368]: "Semana 4 oct 2026 — 10 oct 2026 · Residente: Ing. Jorge Luis Mendoza Ríos"
                    - generic [ref=f1e369]:
                      - generic [ref=f1e370]: Aprobado
                      - generic [ref=f1e371]: $10,650.00
                  - generic [ref=f1e372]:
                    - button "Ver" [ref=f1e373] [cursor=pointer]
                    - button "Reponer efectivo" [ref=f1e374] [cursor=pointer]
                - generic [ref=f1e375]:
                  - generic [ref=f1e376]:
                    - generic [ref=f1e377]:
                      - generic [ref=f1e378]:
                        - generic [ref=f1e379]: CC-2026-0005
                        - generic [ref=f1e380]: Repuesto
                      - generic [ref=f1e381]: "Semana 20 sep 2026 — 26 sep 2026 · Residente: Ing. Jorge Luis Mendoza Ríos"
                    - generic [ref=f1e382]:
                      - generic [ref=f1e383]: Aprobado
                      - generic [ref=f1e384]: $9,190.00
                  - button "Ver" [ref=f1e386] [cursor=pointer]
  - region "Notifications alt+T"
  - alert [ref=f1e387]
```

# Test source

```ts
  1   | import { expect, test } from "@playwright/test";
  2   | import { DEMO_OBRAS } from "../helpers/env";
  3   | import { DEMO_USERS, login } from "./helpers";
  4   | 
  5   | test("el formulario de clientes identifica sus campos", async ({ page }) => {
  6   |   await login(page, DEMO_USERS.director);
  7   |   await page.goto("/app/catalogos");
  8   |   await page.getByRole("button", { name: "Nuevo cliente", exact: true }).click();
  9   |   const dialog = page.getByRole("dialog", { name: "Nuevo cliente" });
  10  |   for (const name of ["RFC", "Razón social", "Calle", "Correo", "CLABE (18 dígitos)"]) {
  11  |     await expect(dialog.getByLabel(name, { exact: true })).toBeVisible();
  12  |   }
  13  |   for (const name of ["Tipo de persona", "Régimen fiscal", "Estado"]) {
  14  |     await expect(dialog.getByRole("combobox", { name, exact: true })).toBeVisible();
  15  |   }
  16  |   await dialog.getByRole("combobox", { name: "Tipo de persona" }).click();
  17  |   await page.getByRole("option", { name: "Persona física" }).click();
  18  |   await expect(dialog.getByLabel("Nombre completo", { exact: true })).toBeVisible();
  19  |   await expect(dialog.getByLabel("CURP", { exact: true })).toBeVisible();
  20  | });
  21  | 
  22  | test("los campos de caja chica tienen nombres accesibles", async ({ page }) => {
  23  |   await login(page, DEMO_USERS.residente2);
  24  |   await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/caja-chica`);
  25  |   await page.getByRole("tab", { name: "Mis gastos" }).click();
  26  |   await page.getByRole("button", { name: "Nuevo gasto", exact: true }).click();
  27  |   const dialog = page.getByRole("dialog", { name: "Nuevo gasto de caja chica" });
  28  |   for (const name of [
  29  |     "Fecha",
  30  |     "Monto (MXN)",
  31  |     "Concepto",
  32  |     "Descripción / ¿En qué se usó?",
  33  |     "Evidencia (foto)",
  34  |   ]) {
  35  |     await expect(dialog.getByLabel(name, { exact: true })).toBeVisible();
  36  |   }
  37  |   await expect(dialog.getByRole("combobox", { name: "Tipo de comprobante" })).toBeVisible();
  38  |   await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
  39  |   const gasto = page.getByRole("checkbox", { name: /^Seleccionar gasto .+, .+, / }).first();
  40  |   await expect(gasto).toBeVisible();
  41  |   await gasto.check();
  42  |   await expect(gasto).toBeChecked();
  43  |   await page.getByRole("button", { name: /^Solicitar reembolso \(/ }).click();
  44  |   const reembolso = page.getByRole("dialog", { name: "Solicitar reembolso" });
  45  |   await expect(reembolso.getByLabel("Semana inicio", { exact: true })).toBeVisible();
  46  |   await expect(reembolso.getByLabel("Semana fin", { exact: true })).toBeVisible();
  47  | });
  48  | 
  49  | test("los campos de gastos de obra y sus partidas tienen nombres accesibles", async ({ page }) => {
  50  |   await login(page, DEMO_USERS.director);
  51  |   await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/gastos-obra`);
  52  |   await page.getByRole("button", { name: "Nuevo gasto", exact: true }).click();
  53  |   const dialog = page.getByRole("dialog", { name: "Nuevo gasto de obra" });
  54  |   for (const name of [
  55  |     "Fecha *",
  56  |     "Concepto *",
  57  |     "Monto total *",
  58  |     "Archivo del comprobante *",
  59  |     "Notas",
  60  |   ]) {
  61  |     await expect(dialog.getByLabel(name, { exact: true })).toBeVisible();
  62  |   }
  63  |   await expect(dialog.getByRole("button", { name: /Proveedor/ })).toBeVisible();
  64  |   await dialog.getByRole("combobox", { name: "Tipo de gasto *" }).click();
  65  |   await page.getByRole("option", { name: "Material (entra a almacén)" }).click();
  66  |   await expect(dialog.getByRole("combobox", { name: "Insumo de la partida 1" })).toBeVisible();
  67  |   await expect(dialog.getByLabel("Cantidad de la partida 1")).toBeVisible();
  68  |   await expect(dialog.getByLabel("Precio unitario de la partida 1")).toBeVisible();
  69  | });
  70  | 
  71  | test("los formularios de fondos de caja chica tienen etiquetas accesibles", async ({ page }) => {
  72  |   await login(page, DEMO_USERS.director);
  73  |   await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/caja-chica`);
> 74  |   await page.getByRole("tab", { name: "Fondos", exact: true }).click();
      |                                                                ^ TimeoutError: locator.click: Timeout 15000ms exceeded.
  75  |   await page.getByRole("button", { name: "Solicitar fondo", exact: true }).click();
  76  |   const solicitud = page.getByRole("dialog", { name: "Solicitar fondo de caja chica" });
  77  |   await expect(solicitud.getByLabel("Monto solicitado (MXN)")).toBeVisible();
  78  |   await expect(solicitud.getByLabel("Notas (opcional)")).toBeVisible();
  79  |   await solicitud.getByRole("button", { name: "Cerrar", exact: true }).click();
  80  | 
  81  |   await page.getByRole("tab", { name: "Asignaciones", exact: true }).click();
  82  |   await page.getByRole("button", { name: "Asignar / actualizar" }).click();
  83  |   const asignacion = page.getByRole("dialog", { name: "Asignar monto base de caja chica" });
  84  |   await expect(asignacion.getByRole("combobox", { name: "Residente" })).toBeVisible();
  85  |   await expect(asignacion.getByLabel("Monto base (MXN)")).toBeVisible();
  86  | });
  87  | 
  88  | test("los formularios de vales de gasolina tienen etiquetas accesibles", async ({ page }) => {
  89  |   await login(page, DEMO_USERS.director);
  90  |   await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/gasolinas`);
  91  |   await page.getByRole("button", { name: "Nuevo vale", exact: true }).click();
  92  |   const solicitud = page.getByRole("dialog", { name: "Solicitar vale de gasolina" });
  93  |   await expect(solicitud.getByRole("combobox", { name: "Tipo de combustible" })).toBeVisible();
  94  |   await expect(solicitud.getByLabel("Monto solicitado (MXN)")).toBeVisible();
  95  |   await expect(solicitud.getByLabel("Descripción del uso")).toBeVisible();
  96  |   await solicitud.getByRole("button", { name: "Cerrar", exact: true }).click();
  97  |   await page.getByRole("button", { name: "Revisar", exact: true }).first().click();
  98  |   const revision = page.getByRole("dialog", { name: /^Revisar vale/ });
  99  |   await expect(revision.getByLabel("Monto autorizado (MXN)")).toBeVisible();
  100 |   await revision.getByRole("button", { name: "Rechazar", exact: true }).click();
  101 |   await expect(revision.getByLabel("Motivo de rechazo")).toBeVisible();
  102 | });
  103 | 
  104 | test("gastos y nómina de oficina tienen campos identificables", async ({ page }) => {
  105 |   await login(page, DEMO_USERS.director);
  106 |   await page.goto("/app/admin/gastos-oficina");
  107 |   await page.getByRole("button", { name: "Nuevo gasto", exact: true }).click();
  108 |   const gasto = page.getByRole("dialog", { name: "Nuevo gasto de oficina" });
  109 |   for (const name of ["Monto", "Concepto", "Fecha del gasto", "Fecha requerida de pago", "Notas"]) {
  110 |     await expect(gasto.getByLabel(name, { exact: true })).toBeVisible();
  111 |   }
  112 |   for (const name of ["Tipo", "Proveedor"]) {
  113 |     await expect(gasto.getByRole("combobox", { name, exact: true })).toBeVisible();
  114 |   }
  115 |   await gasto.getByRole("button", { name: "Cerrar", exact: true }).click();
  116 |   await page.getByRole("tab", { name: "Personal de oficina" }).click();
  117 |   await page.getByRole("button", { name: "Generar nómina semanal" }).click();
  118 |   const nomina = page.getByRole("dialog", { name: "Generar nómina semanal" });
  119 |   await expect(nomina.getByLabel("Inicio", { exact: true })).toBeVisible();
  120 |   await expect(nomina.getByLabel("Fin", { exact: true })).toBeVisible();
  121 | });
  122 | 
  123 | test("las fichas de clientes y cuentas se abren con teclado", async ({ page }) => {
  124 |   await login(page, DEMO_USERS.director);
  125 |   for (const route of ["/app/catalogos", "/app/configuracion?tab=cuentas"]) {
  126 |     await page.goto(route);
  127 |     const button = page.locator("main tbody tr:visible > td:first-child > button").first();
  128 |     await expect(button).toBeVisible();
  129 |     await button.focus();
  130 |     await page.keyboard.press("Enter");
  131 |     await expect(page.getByRole("dialog")).toBeVisible();
  132 |     await page.keyboard.press("Escape");
  133 |     await expect(page.getByRole("dialog")).not.toBeVisible();
  134 |   }
  135 | });
  136 | 
  137 | test("la tabla de rentas conserva filas y abre el detalle con teclado", async ({ page }) => {
  138 |   await login(page, DEMO_USERS.director);
  139 |   await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/rentas`);
  140 |   const row = page
  141 |     .getByRole("row")
  142 |     .filter({ has: page.locator("td button") })
  143 |     .first();
  144 |   const button = row.getByRole("button").first();
  145 |   await expect(button).toBeVisible();
  146 |   await button.focus();
  147 |   await page.keyboard.press("Enter");
  148 |   await expect(page.getByRole("dialog")).toBeVisible();
  149 | });
  150 | 
  151 | test("la solicitud de renta identifica sus campos", async ({ page }) => {
  152 |   await login(page, DEMO_USERS.director);
  153 |   await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/rentas`);
  154 |   await page.getByRole("button", { name: "Nueva solicitud" }).click();
  155 |   const dialog = page.getByRole("dialog");
  156 |   for (const name of ["Equipo", "Periodicidad sugerida"]) {
  157 |     await expect(dialog.getByRole("combobox", { name, exact: true })).toBeVisible();
  158 |   }
  159 |   for (const name of [
  160 |     "Cantidad",
  161 |     "Cantidad de periodos a ocupar",
  162 |     "Fecha estimada de inicio",
  163 |     "Días de aviso antes de vencer",
  164 |     "Notas (opcional)",
  165 |   ]) {
  166 |     await expect(dialog.getByLabel(name, { exact: true })).toBeVisible();
  167 |   }
  168 | });
  169 | 
  170 | test("el nuevo destajo identifica campos y términos económicos", async ({ page }) => {
  171 |   await login(page, DEMO_USERS.director);
  172 |   await page.goto(`/app/obras/${DEMO_OBRAS.ampliacion}/destajos`);
  173 |   await page.getByRole("button", { name: "Nuevo destajo", exact: true }).click();
  174 |   const dialog = page.getByRole("dialog", { name: "Nuevo destajo" });
```