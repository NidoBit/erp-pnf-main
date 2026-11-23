# Guía de migración de ERP PNF a Supabase y Vercel

Fecha de revisión: 20 de noviembre de 2026. Esta guía describe el repositorio revisado y debe actualizarse cuando cambien el código o las plataformas. No implica que se haya desplegado o validado ningún entorno.

## 1. Objetivo y situación actual

El ERP ya usa Next.js 16, Supabase Auth, PostgreSQL y Storage. El cambio consiste en publicar la aplicación en Vercel y crear proyectos Supabase alojados para pruebas y producción. Según `PRODUCT.md`, los datos actuales son demostraciones locales y no hay clientes reales en producción. Si esto cambió, aplicar también el apartado de migración de datos.

Arquitectura prevista: navegador → aplicación Next.js en Vercel → API/Auth/Storage de Supabase. El navegador usa la URL y llave pública; las operaciones privilegiadas del servidor usan `SUPABASE_SERVICE_ROLE_KEY`. RLS y la autorización de negocio deben mantenerse activas en todas las rutas.

**Estado de salida:** el [plan de seguridad](PLAN-CORRECCION-SEGURIDAD.md) mantiene la salida a producción en **NO-GO** hasta verificar sus hallazgos y evidencias. No se ha comprobado aquí el estado efectivo de ningún proyecto alojado. Asimismo, resolver o aceptar expresamente las limitaciones de archivos y del proceso de rentas descritas abajo.

## 2. Preparación

1. Designar responsables de infraestructura, base de datos, seguridad y validación funcional; habilitar MFA en las cuentas con acceso administrativo.
2. Tener un repositorio Git accesible desde Vercel, Node.js compatible con el `package-lock.json`, npm, Docker para Supabase local y acceso a los paneles de Supabase y Vercel. Reservar un dominio y definir quién administrará su DNS.
3. Crear **dos proyectos Supabase independientes**, uno para staging y otro para producción, con contraseñas distintas. Crear un proyecto Vercel conectado al repositorio con variables separadas por entorno. Development puede seguir usando Supabase local. Preview debe apuntar a staging, nunca a producción; para pruebas paralelas que modifiquen datos, usar entornos aislados adicionales.
4. Elegir regiones cercanas entre sí y a los usuarios, considerando disponibilidad, latencia, residencia de datos y costos. Revisar planes, límites, respaldos, correo y consumo antes de contratar; no asumir que los planes gratuitos cubren operación empresarial. [Lista de producción de Supabase](https://supabase.com/docs/guides/deployment/going-into-prod).
5. Registrar en un inventario privado proyecto, región, URL, responsable, dominio y entorno; guardar contraseñas y llaves en un gestor de secretos, no en Git ni en capturas compartidas.

En este repositorio hay 102 archivos de migración al momento de la revisión. `supabase/seed.sql` contiene solo `select 1`; `scripts/seed-demo.mjs` y `verify-demo.mjs` se restringen a Supabase local. No copiar sus credenciales ni usar datos demo en producción. Los archivos `datos_locales.sql` y `auth_data.sql` no deben ejecutarse por defecto: su origen, contenido y seguridad deben revisarse primero.

## 3. Inventario y decisiones técnicas antes de publicar

- El archivo `.env.example` contiene definiciones duplicadas de `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`, junto con valores antiguos `VITE_*`. No copiarlo directamente: construir las variables desde la tabla de esta guía y limpiar ese ejemplo en un cambio independiente.
- `supabase/config.toml` describe el stack local, con `site_url` localhost y confirmación de correo desactivada. Configurar explícitamente Auth en cada proyecto alojado; no asumir que `db push` aplica esta configuración ni subir todo el config local al remoto sin revisar diferencias.
- Las migraciones crean buckets y políticas, pero hay que verificar el estado final y los archivos reales. No inferir permisos vigentes leyendo solo una migración histórica: las posteriores pueden modificarlos.
- La aplicación conserva sesión de Supabase en el navegador y envía el token para autenticar funciones de servidor. No presupone una integración SSR por cookies; no reemplazarla durante el despliegue sin diseñar y probar la migración de autenticación.
- El alta de integrantes en `src/lib/api/team.functions.ts` utiliza `auth.admin.createUser` con `email_confirm: true`. Activar confirmación global de correo no modifica automáticamente esa ruta privilegiada: decidir y probar cómo se verifica la identidad y se entrega la contraseña de forma segura.
- La extracción de presupuesto PDF usa `LOVABLE_API_KEY` y `https://ai.gateway.lovable.dev`. Es una dependencia externa opcional solo si se prescinde de esa función; confirmar disponibilidad, costos y tratamiento de documentos antes de activarla.

## 4. Preparar Supabase staging

### 4.1 Crear el proyecto

En el panel de Supabase, crear el proyecto de staging con PostgreSQL compatible; el stack local declara versión mayor 17. Anotar el **Project Reference**, la URL del proyecto, la llave pública compatible y la llave `service_role` heredada que espera actualmente el código. No confundir la contraseña de PostgreSQL con las llaves de API. Verificar compatibilidad si se cambia a llaves modernas: no sustituir la service role a ciegas sin probar los clientes y operaciones privilegiadas. [Llaves de API](https://supabase.com/docs/guides/api/api-keys).

### 4.2 Validar localmente y aplicar migraciones

Desde PowerShell, en la raíz del repositorio, con Docker en ejecución:

```powershell
npm ci
npm run db:start
npm run db:reset
npm run demo:seed
npm run demo:verify
npm run typecheck
npm run test:unit
```

`db:reset` destruye y reconstruye la **base local**. Respaldar primero cualquier información local que se quiera conservar. Registrar resultado y versión de Node y CLI. La CLI de Supabase incluida en el lockfile es la referencia; comprobar sus opciones con `npx supabase --version` y `npx supabase db push --help` porque la sintaxis cambia entre versiones.

Enlazar exclusivamente el proyecto de staging recién creado. En la versión 2 de la CLI, el destino remoto enlazado se selecciona con `--linked`; confirmar con la ayuda instalada. La documentación de CLI más reciente puede usar `--remote` en versiones posteriores.

```powershell
npx supabase login
npx supabase link --project-ref <REF_STAGING>
npx supabase migration list --linked
npx supabase db push --linked --dry-run
```

Verificar visualmente que la referencia sea staging y que la lista contenga las migraciones esperadas. Una vez revisado el plan:

```powershell
npx supabase db push --linked
npx supabase migration list --linked
```

Anotar los identificadores aplicados y resolver errores antes de continuar. Si el proyecto remoto ya contiene esquema o historial, detenerse y reconciliarlo con un DBA: no ejecutar `migration repair`, `--include-all` o un reset para forzar coincidencia. Nunca editar migraciones ya aplicadas en ambientes compartidos; crear una nueva. No usar `db reset --linked` ni comandos de reset remoto en producción. [Flujo de migraciones](https://supabase.com/docs/guides/local-development/cli-workflows).

### 4.3 Auth, correo y archivos

1. En **Authentication → URL Configuration**, establecer Site URL de staging y permitir exactamente las URL de retorno necesarias. Al añadir producción, repetir en su proyecto con el dominio definitivo. Si los previews usan dominios variables, limitar los patrones y revisar los riesgos; no autorizar dominios genéricos. [Redirecciones](https://supabase.com/docs/guides/auth/redirect-urls).
2. Configurar SMTP propio, remitente verificado, límites y plantillas. Decidir confirmación, recuperación y política de contraseñas, y probar el onboarding y el alta administrativa con esos ajustes. El mínimo local de seis caracteres y confirmación desactivada no son una configuración de producción aprobada. [SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
3. Revisar en Storage los buckets creados por migración, privacidad, tamaños, MIME y políticas `storage.objects`. Probar subida, descarga y URL firmada con usuarios de dos empresas; un usuario de A no debe acceder a B ni adivinar rutas. Las migraciones crean metadatos y reglas, no copian archivos existentes. [Control de acceso a Storage](https://supabase.com/docs/guides/storage/security/access-control).
4. Revisar Security Advisor, RLS, privilegios efectivos y políticas de RPC, tanto por empresa como por obra. La clave de servicio omite RLS: las operaciones que la usan deben validar identidad y permisos en el servidor. [Seguridad de producción](https://supabase.com/docs/guides/security/production-checklist).

## 5. Preparar y desplegar Vercel

1. Importar el repositorio en Vercel. Seleccionar el directorio raíz y el framework Next.js; usar instalación con el lockfile y el comando de compilación `npm run build`. Fijar una versión de Node compatible y aplicar la misma en CI. Revisar la región de ejecución y su cercanía a Supabase. [Despliegue de Next.js](https://vercel.com/docs/frameworks/full-stack/nextjs).
2. En Settings → Environment Variables, registrar lo siguiente para **Preview** con valores de staging y, después, para **Production** con valores de producción. Development puede usar `.env.local` localmente. Comprobar que cada par URL/llave pertenezca al mismo proyecto Supabase.

| Variable | Contenido | Visibilidad |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto del entorno | Pública en navegador |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Llave pública publishable o anon compatible | Pública en navegador |
| `SUPABASE_URL` | Misma URL del proyecto | Servidor |
| `SUPABASE_PUBLISHABLE_KEY` | Misma llave pública | Servidor |
| `SUPABASE_SERVICE_ROLE_KEY` | Llave privilegiada de ese proyecto | Secreto, solo servidor |
| `RENTAS_CRON_SECRET` | Secreto aleatorio de al menos 32 caracteres | Secreto, solo servidor |
| `LOVABLE_API_KEY` | Llave del proveedor, si se usa extracción de PDF | Secreto, solo servidor |

Nunca anteponer `NEXT_PUBLIC_` a secretos. El cliente público se incorpora al bundle durante la compilación; cambiar variables requiere un despliegue nuevo. No promover un mismo artefacto compilado con URL pública de staging hacia producción. La integración automática de proveedores puede crear variables con otros nombres: comprobar los nombres exactos anteriores. [Variables de Vercel](https://vercel.com/docs/environment-variables).

3. Desplegar una rama de prueba como Preview. Si falla el build, revisar logs sin publicar secretos. Acceder al dominio de preview y confirmar en las herramientas de red que usa staging.
4. Agregar el dominio de producción en Vercel y seguir las instrucciones DNS mostradas para ese dominio; esperar verificación y HTTPS. Configurar la Site URL y redirecciones correspondientes en Supabase producción. Probar cabeceras y CSP sobre HTTPS, incluyendo inicio de sesión, archivos y reportes. [Dominios](https://vercel.com/docs/domains/working-with-domains/add-a-domain).

## 6. Adaptaciones que deben resolverse

### Archivos y límite de Vercel

El endpoint de extracción de PDF recibe `fileBase64` y admite hasta 30 millones de caracteres según el validador. Vercel limita el cuerpo de entrada y salida de una Function a **4.5 MB**, y base64 aumenta el tamaño; archivos permitidos por el validador pueden fallar con 413 antes de llegar a la aplicación. El límite local de Storage de 50 MiB no cambia ese límite. [Límites de Vercel Functions](https://vercel.com/docs/functions/limitations).

Para soportar archivos grandes, diseñar carga directa autenticada a un bucket privado de Supabase y enviar al servidor una referencia validada; comprobar empresa, obra, permisos, MIME y tamaño antes del procesamiento, gestionar borrado y expiración, y evitar descargar el archivo a través de una Function que supere límites. Comprobar también duración y memoria de procesamiento y tamaño de respuestas. Hasta implementar y probar el flujo, definir un límite efectivo conservador y comunicar la restricción a usuarios. Las cargas que ya van directamente a Storage deben probarse por separado.

### Devengo de rentas

`POST /api/public/hooks/devengar-rentas` exige `Authorization: Bearer <RENTAS_CRON_SECRET>`, de al menos 32 caracteres. **Vercel Cron hace peticiones GET**, por lo que configurar ese endpoint directamente como cron no funciona. No se encontró una programación en el repositorio. Opciones: un programador externo que envíe el POST y cabecera, o implementar y revisar una ruta GET específica compatible con la autenticación de Vercel Cron, compartiendo la lógica segura. No poner el secreto en la URL. Confirmar frecuencia y zona horaria con negocio; Vercel Cron usa UTC. Configurar rate limiting en la plataforma, probar autenticación, concurrencia, idempotencia y alertas de fallos. [Cron de Vercel](https://vercel.com/docs/cron-jobs) y [seguridad de cron](https://vercel.com/docs/cron-jobs/manage-cron-jobs).

## 7. Pruebas de aceptación en staging

No apuntar la suite actual a producción: `tests/security/rls.test.ts` usa service role y crea, modifica y elimina datos. Además, los tests esperan usuarios, contraseñas e identificadores demo fijos, mientras los scripts demo se bloquean ante hosts remotos. Para staging preparar por separado datos sintéticos y un mecanismo explícito de pruebas aisladas; no quitar la protección local de los scripts como atajo.

- Ejecutar `npm run typecheck`, `npm run build` y las suites aplicables. `npm test` incluye suites que necesitan base, servidor y datos; preparar las dependencias antes de interpretarlo como verificación completa. Ejecutar integración, seguridad y E2E contra un entorno aislado y documentar sus resultados.
- Crear dos empresas ficticias con dos obras y usuarios de los cinco perfiles; probar acceso legítimo y denegado entre empresas y entre obras, por interfaz, API, RPC y Storage. Verificar roles personalizados, excepciones por obra, imposibilidad de autoasignarse dirección y de cambiar `company_id`.
- Probar alta de empresa y director, acceso, cierre de sesión, recuperación y correo real; alta y baja de integrantes; autorización y revocación de permisos; navegación y sesión después de recargar.
- Recorrer el ciclo requisición → autorizaciones → cotización → orden de compra → recepción → cuenta por pagar → pago, además de presupuesto Excel/PDF, nómina, caja chica, documentos y rentas. Validar totales y auditoría con el responsable de negocio.
- Verificar aislamiento de buckets y enlaces firmados, archivos pequeños y grandes, MIME no permitido, 413, fallos del proveedor de IA, concurrencia y reintentos del hook. Medir límites efectivos.
- Revisar logs de Vercel y Supabase, cabeceras, CSP, alertas y consumo. Ejecutar las evidencias SEC-01/03/04/05/06/07/08 del [plan de seguridad](PLAN-CORRECCION-SEGURIDAD.md). Registrar responsables, fecha, despliegue, migraciones y resultado.

## 8. Preparar producción y salida

1. Crear Supabase producción vacío y repetir configuración de seguridad, Auth, correo, buckets y respaldos con secretos independientes. Enlazar la CLI a `<REF_PRODUCCION>` solo durante la ventana de aplicación, revisar dos veces referencia y organización, listar migraciones y ejecutar primero `db push --linked --dry-run`. Si la CLI instalada no acepta `--linked`, consultar su ayuda y utilizar el equivalente explícito remoto.
2. Una vez revisado el plan y con respaldo cuando corresponda, aplicar migraciones de producción con `npx supabase db push --linked` y comprobar historial. No cargar seed demo ni SQL local por defecto. Registrar la salida sin secretos.
3. Configurar variables Production y el dominio en Vercel. Desplegar el commit validado en staging. Verificar que las URL públicas apunten al proyecto correcto y que los secretos privados no aparezcan en HTML, JavaScript o logs.
4. Crear la primera empresa y director mediante el onboarding previsto, con datos reales proporcionados por sus responsables. Comprobar acceso, correo, aislamiento, archivos y operación básica usando cuentas autorizadas. No crear usuarios ficticios persistentes en producción.
5. Habilitar a los usuarios solo tras cerrar el plan de seguridad, validar los flujos y aceptar el plan de recuperación. Documentar fecha, responsables, versión desplegada y estado GO/NO-GO.

## 9. Si se necesitan migrar datos existentes

La ruta recomendada para la situación descrita en `PRODUCT.md` es comenzar producción vacía. Si se descubre información real que deba conservarse, hacer primero un inventario y ensayo completo en staging:

1. Identificar origen, titularidad, volumen, esquema, versión de migraciones, tablas, usuarios Auth, archivos y dependencias; decidir qué datos se migran y evitar importar demostraciones. Definir ventana, responsable, tiempo de indisponibilidad, RPO y RTO.
2. Respaldar y probar restauración independiente de base, usuarios y archivos. Los respaldos de base incluyen metadatos de Storage pero **no los objetos**; copiar objetos por los mecanismos compatibles de Storage, manteniendo rutas y permisos. [Respaldos de Supabase](https://supabase.com/docs/guides/platform/backups).
3. Diseñar la transferencia conservando UUID y relaciones entre `auth.users`, perfiles, empresas, obras y rutas de archivos. No ejecutar volcados Auth locales sin revisar triggers, proveedores, hashes, llaves de firma y compatibilidad: planear si corresponde migrar cuentas o invitar usuarios y restablecer contraseñas. No prometer conservar sesiones activas.
4. Ensayar primero con datos autorizados en entorno aislado; conciliar conteos por tabla y empresa, saldos y totales financieros, referencias huérfanas, documentos y hashes/tamaños de archivos. Validar usuarios, RLS y auditoría con responsables funcionales.
5. Para el corte definitivo, detener escrituras en origen, tomar respaldo y copia final, importar siguiendo el orden ensayado y repetir conciliación antes de abrir destino. Registrar hora de corte y quién valida. Si falla, mantener bloqueadas las escrituras, aplicar el plan de regreso y comunicar el estado. Evitar escrituras simultáneas en ambos sistemas sin un plan explícito de sincronización.

## 10. Operación, respaldo y recuperación

- Definir monitoreo de disponibilidad, errores 4xx/5xx, 413, correo, consumo, capacidad de base, Storage y cron; asignar responsables y alertas. Revisar permisos y rotar secretos cuando corresponda.
- Elegir frecuencia, retención y recuperación acordes al negocio. Verificar si el plan incluye backups o PITR; respaldar objetos Storage por separado y ensayar restauración de base y archivos en un proyecto aislado. Registrar RPO/RTO reales, no supuestos. [Respaldos](https://supabase.com/docs/guides/platform/backups).
- Ante un fallo solo de aplicación, volver al despliegue Vercel anterior si es compatible con la base actual. El rollback de Vercel no revierte migraciones, datos, correos ni archivos; planear migraciones compatibles y, si hace falta, una migración correctiva o restauración coordinada de base y objetos. [Instant Rollback](https://vercel.com/docs/instant-rollback).
- Tras rotar una llave privilegiada, actualizar el entorno afectado, redesplegar y verificar las operaciones autorizadas sin registrar el valor. El acceso público del navegador solo debe usar llaves públicas y políticas RLS.

## 11. Lista de salida

- [ ] Staging y producción separados; DNS, HTTPS, regiones y responsables definidos.
- [ ] Migraciones verificadas en cada destino; sin datos demo en producción.
- [ ] Auth, SMTP, onboarding y alta administrativa probados con política acordada.
- [ ] Variables correctas por entorno y secretos solo en servidor.
- [ ] Archivos, límite de Vercel, proveedor de IA y proceso programado resueltos o expresamente aceptados.
- [ ] Pruebas de permisos y aislamiento por empresa/obra aprobadas y evidencias del plan de seguridad cerradas.
- [ ] Recorridos de negocio, monitoreo, respaldos de base y archivos, restauración y rollback ensayados.
- [ ] Responsable de negocio y responsables técnicos aceptan la salida.
