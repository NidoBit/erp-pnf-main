# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui-hardening.spec.ts >> los filtros y categorías caben en móvil y tableta
- Location: tests\e2e\ui-hardening.spec.ts:184:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 768
Received: 813
```

# Page snapshot

```yaml
- generic [active] [ref=f3e1]:
  - generic [ref=f3e2]:
    - link "Saltar al contenido" [ref=f3e3] [cursor=pointer]:
      - /url: "#contenido"
    - complementary [ref=f3e4]:
      - generic [ref=f3e5]:
        - img "Logo ERP PNF" [ref=f3e6]
        - generic [ref=f3e7]:
          - paragraph [ref=f3e8]: ERP PNF
          - paragraph [ref=f3e9]: Constructora
      - generic [ref=f3e10]:
        - searchbox "Buscar módulo" [ref=f3e13]
        - navigation "Navegación principal" [ref=f3e14]:
          - generic [ref=f3e15]:
            - paragraph [ref=f3e16]: Corporativo
            - link "Dashboard" [ref=f3e17] [cursor=pointer]:
              - /url: /app/dashboard
            - link "Obras" [ref=f3e24] [cursor=pointer]:
              - /url: /app/obras
            - link "Catálogos" [ref=f3e31] [cursor=pointer]:
              - /url: /app/catalogos
            - link "Nueva obra" [ref=f3e35] [cursor=pointer]:
              - /url: /app/obras/nueva
            - link "Configuración" [ref=f3e42] [cursor=pointer]:
              - /url: /app/configuracion
            - link "Auditoría" [ref=f3e47] [cursor=pointer]:
              - /url: /app/auditoria
          - generic [ref=f3e55]:
            - paragraph [ref=f3e56]: Compras
            - link "Requisiciones" [ref=f3e57] [cursor=pointer]:
              - /url: /app/admin/requisiciones
            - link "Almacén central" [ref=f3e62] [cursor=pointer]:
              - /url: /app/admin/almacen-central
          - generic [ref=f3e67]:
            - paragraph [ref=f3e68]: Dinero
            - link "Cuentas por pagar" [ref=f3e69] [cursor=pointer]:
              - /url: /app/admin/cuentas-por-pagar
            - link "Tesorería" [ref=f3e74] [cursor=pointer]:
              - /url: /app/admin/tesoreria
            - link "Contabilidad" [ref=f3e79] [cursor=pointer]:
              - /url: /app/admin/contabilidad
            - link "Condensado semanal" [ref=f3e85] [cursor=pointer]:
              - /url: /app/admin/condensado-semanal
          - generic [ref=f3e89]:
            - paragraph [ref=f3e90]: Obra
            - link "Nómina" [ref=f3e91] [cursor=pointer]:
              - /url: /app/admin/nomina
            - link "Destajos" [ref=f3e98] [cursor=pointer]:
              - /url: /app/admin/destajos
            - link "Subcontratos" [ref=f3e104] [cursor=pointer]:
              - /url: /app/admin/subcontratos
            - link "Rentas" [ref=f3e111] [cursor=pointer]:
              - /url: /app/admin/rentas
            - link "Gasolinas" [ref=f3e118] [cursor=pointer]:
              - /url: /app/admin/gasolinas
          - generic [ref=f3e123]:
            - paragraph [ref=f3e124]: Operación
            - link "Caja chica" [ref=f3e125] [cursor=pointer]:
              - /url: /app/admin/caja-chica
            - link "Gastos de oficina" [ref=f3e132] [cursor=pointer]:
              - /url: /app/admin/gastos-oficina
            - link "Tareas" [ref=f3e137] [cursor=pointer]:
              - /url: /app/admin/tareas
    - generic [ref=f3e142]:
      - banner [ref=f3e143]:
        - generic [ref=f3e144]:
          - link "ERP PNF" [ref=f3e146] [cursor=pointer]:
            - /url: /app/dashboard
          - generic [ref=f3e153]:
            - button "Notificaciones, ninguna sin leer" [ref=f3e154] [cursor=pointer]
            - time [ref=f3e155]: miércoles 9 de diciembre de 2026
            - button "Cuenta de RN Ricardo Naranja Salazar" [ref=f3e156] [cursor=pointer]:
              - generic [ref=f3e157]: Cuenta de
              - generic [ref=f3e158]: RN
              - generic [ref=f3e160]: Ricardo Naranja Salazar
      - main [ref=f3e161]:
        - generic [ref=f3e162]:
          - heading "Catálogos" [level=1] [ref=f3e164]
          - generic [ref=f3e165]:
            - link "Clientes" [ref=f3e166] [cursor=pointer]:
              - /url: /app/catalogos/clientes
            - link "Insumos" [ref=f3e167] [cursor=pointer]:
              - /url: /app/catalogos/insumos
            - link "Trabajadores" [ref=f3e168] [cursor=pointer]:
              - /url: /app/catalogos/trabajadores
            - link "Proveedores/Contratistas" [ref=f3e169] [cursor=pointer]:
              - /url: /app/catalogos/proveedores
          - generic [ref=f3e170]:
            - generic [ref=f3e171]:
              - heading "Proveedores y Contratistas" [level=2] [ref=f3e173]
              - generic [ref=f3e174]:
                - radiogroup "Filtrar proveedores y contratistas por autorización" [ref=f3e175]:
                  - radio "Todos" [checked] [ref=f3e176] [cursor=pointer]
                  - radio "Pendientes" [ref=f3e177] [cursor=pointer]
                - button "Nuevo" [ref=f3e178] [cursor=pointer]
            - generic [ref=f3e179]:
              - textbox "Buscar proveedores y contratistas por nombre o RFC" [ref=f3e184]:
                - /placeholder: Buscar por nombre o RFC…
              - combobox "Categoría de proveedor o contratista" [ref=f3e185] [cursor=pointer]:
                - generic: Todas las categorías
              - combobox "Tipo de persona" [ref=f3e188] [cursor=pointer]:
                - generic: Todas las personas
              - combobox "Estado de documentos" [ref=f3e191] [cursor=pointer]:
                - generic: Todos los documentos
            - table [ref=f3e196]:
              - rowgroup [ref=f3e197]:
                - row [ref=f3e198]:
                  - columnheader "Nombre" [ref=f3e199]
                  - columnheader "RFC" [ref=f3e200]
                  - columnheader "Tipo" [ref=f3e201]
                  - columnheader "Categoría" [ref=f3e202]
                  - columnheader "Días crédito" [ref=f3e203]
                  - columnheader "Documentos" [ref=f3e204]
                  - columnheader "Estatus" [ref=f3e205]
                  - columnheader "Acciones" [ref=f3e206]
              - rowgroup [ref=f3e207]:
                - row [ref=f3e208]:
                  - cell "Cargando…" [ref=f3e209]
  - region "Notifications alt+T"
  - alert [ref=f3e210]
```

# Test source

```ts
  97  |     .analyze();
  98  |   expect(results.violations).toEqual([]);
  99  | });
  100 | 
  101 | test("la carga respeta cambios de movimiento reducido sin perder su estado", async ({ page }) => {
  102 |   await login(page, DEMO_USERS.director);
  103 |   await page.emulateMedia({ reducedMotion: "reduce" });
  104 |   let release!: () => void;
  105 |   const pending = new Promise<void>((resolve) => {
  106 |     release = resolve;
  107 |   });
  108 |   await page.route("**/api/rpc/**", async (route) => {
  109 |     if (decodeURIComponent(route.request().url()).endsWith("auth.functions.getSessionContext")) {
  110 |       await pending;
  111 |     }
  112 |     await route.continue();
  113 |   });
  114 |   try {
  115 |     await page.reload({ waitUntil: "domcontentloaded" });
  116 |     const loading = page.getByRole("status", { name: "Cargando información", exact: true });
  117 |     await expect(loading.getByText("Cargando información…")).toBeVisible();
  118 |     await expect(loading.locator("svg")).toHaveCount(0);
  119 |     await page.emulateMedia({ reducedMotion: "no-preference" });
  120 |     await expect(loading.locator("svg")).toBeVisible();
  121 |     await page.emulateMedia({ reducedMotion: "reduce" });
  122 |     await expect(loading.locator("svg")).toHaveCount(0);
  123 |     await expect(loading.getByText("Cargando información…")).toBeVisible();
  124 |     release();
  125 |     await expect(loading).not.toBeVisible();
  126 |   } finally {
  127 |     release();
  128 |   }
  129 | });
  130 | 
  131 | test("el menú y la ficha del trabajador funcionan por teclado sin acciones anidadas", async ({
  132 |   page,
  133 | }) => {
  134 |   await login(page, DEMO_USERS.director);
  135 |   await page.goto("/app/catalogos/trabajadores");
  136 |   const menuButton = page
  137 |     .getByRole("button", { name: "Más acciones del trabajador", exact: true })
  138 |     .first();
  139 |   await menuButton.focus();
  140 |   await page.keyboard.press("Space");
  141 |   await expect(page.getByRole("menu")).toBeVisible();
  142 |   await expect(page.getByRole("dialog")).not.toBeVisible();
  143 |   await page.keyboard.press("Escape");
  144 |   await expect(menuButton).toBeFocused();
  145 |   const row = page.locator("main ul > li").first();
  146 |   const open = row.getByRole("button").first();
  147 |   await open.focus();
  148 |   await page.keyboard.press("Enter");
  149 |   await expect(page.getByRole("dialog")).toBeVisible();
  150 |   await page.keyboard.press("Escape");
  151 |   await expect(open).toBeFocused();
  152 |   const result = await new AxeBuilder({ page }).withRules(["list", "nested-interactive"]).analyze();
  153 |   expect(result.violations).toEqual([]);
  154 | });
  155 | 
  156 | test("logo y edición de unidad de negocio tienen un nombre accesible", async ({ page }) => {
  157 |   await login(page, DEMO_USERS.director);
  158 |   await page.goto("/app/configuracion?tab=identidad");
  159 |   await expect(page.getByLabel("Logo de la empresa", { exact: true })).toHaveAttribute(
  160 |     "type",
  161 |     "file",
  162 |   );
  163 |   await page.goto("/app/configuracion?tab=configuracion");
  164 |   await page
  165 |     .getByRole("button", { name: /^Editar / })
  166 |     .first()
  167 |     .click();
  168 |   await expect(
  169 |     page.getByRole("textbox", { name: "Nombre de la unidad de negocio", exact: true }),
  170 |   ).toBeFocused();
  171 |   const result = await new AxeBuilder({ page }).withRules(["label", "button-name"]).analyze();
  172 |   expect(result.violations).toEqual([]);
  173 |   await page.getByRole("button", { name: "Cancelar edición", exact: true }).click();
  174 | });
  175 | 
  176 | test("las categorías de proveedores conservan contraste AA", async ({ page }) => {
  177 |   await login(page, DEMO_USERS.director);
  178 |   await page.goto("/app/catalogos/proveedores");
  179 |   await expect(page.getByRole("cell", { name: "Contratista", exact: true }).first()).toBeVisible();
  180 |   const result = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  181 |   expect(result.violations).toEqual([]);
  182 | });
  183 | 
  184 | test("los filtros y categorías caben en móvil y tableta", async ({ page }) => {
  185 |   await login(page, DEMO_USERS.director);
  186 |   for (const width of [360, 768]) {
  187 |     await page.setViewportSize({ width, height: 900 });
  188 |     for (const section of ["proveedores", "insumos"]) {
  189 |       await page.goto(`/app/catalogos/${section}`);
  190 |       await expect(
  191 |         page.getByRole("combobox", {
  192 |           name:
  193 |             section === "insumos" ? "Categoría de insumo" : "Categoría de proveedor o contratista",
  194 |           exact: true,
  195 |         }),
  196 |       ).toBeVisible();
> 197 |       expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      |                                                                               ^ Error: expect(received).toBe(expected) // Object.is equality
  198 |     }
  199 |     await page.getByRole("button", { name: "Categorías", exact: true }).click();
  200 |     const dialog = page.getByRole("dialog");
  201 |     const list = dialog.locator(".max-h-80");
  202 |     await expect(list).toBeVisible();
  203 |     const dimensions = await list.evaluate((el) => ({
  204 |       client: el.clientWidth,
  205 |       scroll: el.scrollWidth,
  206 |     }));
  207 |     expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.client);
  208 |     await page.keyboard.press("Escape");
  209 |   }
  210 | });
  211 | 
  212 | test("el ciclo semanal conserva etiquetas legibles y cabe en cada ancho", async ({ page }) => {
  213 |   await page.emulateMedia({ reducedMotion: "reduce" });
  214 |   await page.goto("/");
  215 |   const drawing = page.getByRole("img", {
  216 |     name: "Ciclo semanal: nómina, almacén y caja chica se reúnen en un resumen por obra",
  217 |     exact: true,
  218 |   });
  219 |   for (const width of [320, 360, 768, 1440]) {
  220 |     await page.setViewportSize({ width, height: 900 });
  221 |     await drawing.scrollIntoViewIfNeeded();
  222 |     const layout = await drawing.evaluate((el) => ({
  223 |       width: el.clientWidth,
  224 |       scroll: el.scrollWidth,
  225 |       labels: [
  226 |         ...el.querySelectorAll(
  227 |           ".landing-drawing-top span, .landing-structure-node, .landing-drawing-bottom",
  228 |         ),
  229 |       ].map((label) => parseFloat(getComputedStyle(label).fontSize)),
  230 |     }));
  231 |     expect(layout.labels).toHaveLength(7);
  232 |     expect(Math.min(...layout.labels)).toBeGreaterThanOrEqual(12);
  233 |     expect(layout.scroll).toBeLessThanOrEqual(layout.width);
  234 |   }
  235 | });
  236 | 
```