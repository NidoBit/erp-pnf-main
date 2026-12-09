# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth.spec.ts >> autenticación y navegación por rol >> credenciales inválidas muestran un error y no navegan
- Location: tests\e2e\auth.spec.ts:5:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('[data-sonner-toast]').first()
Expected: visible
Timeout: 15000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('[data-sonner-toast]').first() with timeout 15000ms
  - waiting for locator('[data-sonner-toast]').first()

```

```yaml
- main:
  - link "Volver al inicio":
    - /url: /
  - img "Logotipo de ERP PNF"
  - heading "Iniciar sesión" [level=1]
  - text: Accede a tu cuenta de ERP PNF. Correo electrónico
  - textbox "Correo electrónico": nadie@demo.pnf
  - text: Contraseña
  - textbox "Contraseña": ContraseñaIncorrecta1!
  - button "Mostrar contraseña"
  - checkbox "Recuerda mi cuenta"
  - text: Recuerda mi cuenta
  - checkbox "Mantén mi sesión abierta" [checked]
  - text: Mantén mi sesión abierta
  - status: El correo o la contraseña son incorrectos.
  - button "Ingresar"
  - paragraph:
    - text: ¿No tienes cuenta?
    - link "Registra tu empresa":
      - /url: /onboarding
- region "Notifications alt+T"
- alert
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | import { DEMO_USERS, login, logout } from "./helpers";
  3  | 
  4  | test.describe("autenticación y navegación por rol", () => {
  5  |   test("credenciales inválidas muestran un error y no navegan", async ({ page }) => {
  6  |     await page.goto("/login");
  7  |     await page.getByLabel("Correo electrónico", { exact: true }).fill("nadie@demo.pnf");
  8  |     await page.getByLabel("Contraseña", { exact: true }).fill("ContraseñaIncorrecta1!");
  9  |     await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  10 | 
> 11 |     await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
     |                                                               ^ Error: expect(locator).toBeVisible() failed
  12 |     await expect(page).toHaveURL(/\/login$/);
  13 |   });
  14 | 
  15 |   test("el director entra, ve ambas obras y su configuración", async ({ page }) => {
  16 |     await login(page, DEMO_USERS.director);
  17 | 
  18 |     await expect(page.getByRole("link", { name: "Configuración", exact: true })).toBeVisible();
  19 | 
  20 |     await page.goto("/app/obras");
  21 |     await expect(page.getByRole("heading", { name: "Obras", level: 1 })).toBeVisible();
  22 |     await expect(page.getByText("Residencial Los Encinos — Torre A")).toBeVisible();
  23 |     await expect(page.getByText("Ampliación Nave Industrial Bajío")).toBeVisible();
  24 |     await expect(
  25 |       page.locator("#contenido").getByRole("link", { name: "Nueva obra", exact: true }),
  26 |     ).toBeVisible();
  27 |   });
  28 | 
  29 |   test("el residente solo ve su obra y no ve configuración de empresa", async ({ page }) => {
  30 |     await login(page, DEMO_USERS.residente);
  31 | 
  32 |     await expect(page.getByRole("link", { name: "Configuración", exact: true })).toHaveCount(0);
  33 | 
  34 |     await page.goto("/app/obras");
  35 |     await expect(page.getByRole("heading", { name: "Obras", level: 1 })).toBeVisible();
  36 |     await expect(page.getByText("Residencial Los Encinos — Torre A")).toBeVisible();
  37 |     await expect(page.getByText("Ampliación Nave Industrial Bajío")).toHaveCount(0);
  38 |   });
  39 | 
  40 |   test("el residente recibe 'Sin acceso' en contabilidad", async ({ page }) => {
  41 |     await login(page, DEMO_USERS.residente);
  42 |     await page.goto("/app/admin/contabilidad");
  43 | 
  44 |     await expect(page.getByText("Sin acceso", { exact: true })).toBeVisible();
  45 |     await expect(page.getByText(/no tiene permiso para ver contabilidad/i)).toBeVisible();
  46 |   });
  47 | 
  48 |   test("el director sí entra a contabilidad", async ({ page }) => {
  49 |     await login(page, DEMO_USERS.director);
  50 |     await page.goto("/app/admin/contabilidad");
  51 | 
  52 |     await expect(page.getByRole("heading", { name: "Contabilidad", level: 1 })).toBeVisible();
  53 |     await expect(page.getByText("Sin acceso", { exact: true })).toHaveCount(0);
  54 |   });
  55 | 
  56 |   test("cerrar sesión vuelve al login y bloquea rutas privadas", async ({ page }) => {
  57 |     await login(page, DEMO_USERS.director);
  58 |     await logout(page);
  59 | 
  60 |     await expect(page.getByText("Iniciar sesión", { exact: true })).toBeVisible();
  61 |     await page.goto("/app/dashboard");
  62 |     await page.waitForURL("**/login", { timeout: 30_000 });
  63 |   });
  64 | 
  65 |   test("recuperar una sesión al volver a la ventana no refresca la ruta", async ({ page }) => {
  66 |     await login(page, DEMO_USERS.director);
  67 | 
  68 |     const routeRefresh = page.waitForRequest(
  69 |       (request) => request.headers()["rsc"] === "1" && !request.headers()["next-router-prefetch"],
  70 |       { timeout: 3_000 },
  71 |     );
  72 |     await page.evaluate(() => {
  73 |       let visibilityState: DocumentVisibilityState = "hidden";
  74 |       Object.defineProperty(document, "visibilityState", {
  75 |         configurable: true,
  76 |         get: () => visibilityState,
  77 |       });
  78 |       document.dispatchEvent(new Event("visibilitychange"));
  79 |       visibilityState = "visible";
  80 |       document.dispatchEvent(new Event("visibilitychange"));
  81 |     });
  82 | 
  83 |     await expect(routeRefresh).rejects.toThrow();
  84 |     await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  85 |   });
  86 | });
  87 | 
```