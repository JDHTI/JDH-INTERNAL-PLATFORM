# Acceso al espacio de trabajo

Quién entra a qué lo decide la API (`internal-platform-api`, `docs/permissions.md`). Esta UI lo
respeta en tres capas y nunca inventa un permiso que el API no haya dado.

## 1. Entrada: `/workspace` y el área predeterminada

Todos los accesos de la vista general apuntan a `/workspace`: «Entrar a DATTA GO» en el menú de la
cuenta, «Entrar a mi área» en el menú DATTA GO y en «Explorar todo», y el logo de DATTA GO en las
migas del encabezado. `/workspace` no es una página: el servidor
(`src/app/(app)/(workspace)/workspace/page.tsx`) manda a cada persona a su **área predeterminada**.
`pickDefaultArea` (`src/features/areas/server/default-area.ts`) la elige entre las que devuelve
`GET /areas`, ya filtradas por acceso y en `sort_order`:

1. La que un administrador fijó en TI › Usuarios (`users.area_id`, `PATCH /users/{id}`), si la
   persona todavía puede abrirla. La columna no da acceso: puede apuntar a un área de la que la
   persona ya salió, y en ese caso se ignora.
2. Si no, la primera área de la que es miembro o responsable. Para quien tiene una sola área, esa.
3. Si no, la primera área (administradores y moderadores ven todas sin ser miembros).

`/workspace` solo se ve cuando no hay a dónde mandar (`workspace-unavailable.tsx`): la persona no
participa en ningún área (dice a quién pedir acceso) o `GET /areas` falló (con «Reintentar»).

**Quién fija el área predeterminada:** solo los administradores, en `/ti/administracion/usuarios`.
Por fila, el lápiz de «Área predeterminada» abre un diálogo con las áreas de la persona
(`GET /permissions/users/{id}`; para administradores y moderadores, todas las áreas) y «Sin definir»,
que vuelve a la regla 2. Si el área guardada ya no es una de las suyas, el diálogo lo dice.

Qué es DATTA GO, qué reúne y hacia dónde va se explica en un solo lugar: `/datta-go`, con su texto
en `src/shared/config/datta-go.ts`. Dentro de un área se cambia a las demás con el selector de la
barra lateral. «Volver a PIPOL», en el pie de la barra, lleva a `/`. El slug de cada área (`/bi`)
sigue siendo el segmento de la URL, pero no se muestra en ningún panel: el admin escribe el nombre
y la UI deriva el slug (`src/features/admin/lib/area-slug.ts`).

## 2. Guardias

| Dónde | Qué comprueba | Resultado |
| --- | --- | --- |
| `src/app/(app)/(workspace)/layout.tsx` (servidor) | `requireUser()` | Sin sesión: `/login` |
| `src/app/(app)/(workspace)/[area]/layout.tsx` (servidor) | `GET /areas/{slug}` con las cookies de la persona | 401: `/login`. 403: `/workspace?sin-acceso=area`, que sigue al área predeterminada con el aviso «No tienes acceso al área que intentaste abrir». 404: página no encontrada. Otro error: lo muestra `AreaGate` con reintento |
| Cada página de módulo (servidor) | `requireModule(área, segmento)` (`src/features/areas/server/area-access.ts`): la ruta debe ser de un módulo del catálogo y su clave estar en `my_modules` del área. Reusa la respuesta de `GET /areas/{slug}` del layout (`cache` por request) | Ruta sin módulo: 404. Módulo apagado o sin permiso: `/{area}?sin-acceso=modulo` |
| `src/features/areas/components/area-gate.tsx` (cliente) | El módulo al que pertenece la ruta (`activeModuleId`) contra `my_modules` del área | Sin permiso: `/{area}?sin-acceso=modulo` |
| `AdminGate` | Rol global `owner` o `admin` | Pantalla «sin permisos» |

El layout de `[area]` no ve la ruta completa y no vuelve a correr al navegar entre módulos de la
misma área, por eso el chequeo por módulo vive en `AreaGate`, que sí sigue el `pathname`.

## 3. Módulos por área y por rol

`GET /areas` trae `my_modules` por área: `{ clave: "read" | "manage" }`, solo con los módulos
**encendidos en esa área**. Dentro de ellos, los administradores reciben todo como `manage`; los
moderadores todo como `read`; el responsable y el líder del área todo como `manage` en la suya; el
resto, lo que concede su rol de área (`area_role_permissions`, comodín `*`).

Cualquier módulo se puede encender en cualquier área (sección «Módulos por área» del panel). Por eso
`src/shared/config/areas.config.ts` no declara módulos por área: `MODULE_TEMPLATES` describe cada
módulo del API una vez y `getModulesByArea(slug)` lo genera para cualquier slug, con la ruta
`/{área}/{segmento}`. `visibleModules(area, isAdmin)` deja los que están en `my_modules`. Lo que sí es de
un área fija vive en `AREA_ROWS`: «Solicitudes de soporte» y Administración en TI, y los
`Próximamente`; esas filas no llevan clave y se muestran a todo miembro del área.

**Secciones del menú** (`MODULE_CATEGORIES`, reordenadas el 2026-11-25):
- **Operación**
- **Sistema de gestión** (2026-12-10): Formatos, cuyas páginas son los formatos de `GET /formats?area=` agrupados por categoría (Formatos › Inspecciones › Extintores).
- **Cotización y pedidos:** Cotizador y Validador de pedidos.
- **Listas de precios:** Actualización de listas y Listas principales.
- **Solicitudes y costos:** Excepciones de margen y Ajuste de criterios.
- **Gestión comercial** (2026-11-26): Presupuesto comercial, Maestro de vendedores y Delegación de clientes (2026-12-21).
- **Costos**, **Reportes**, **Monitoreo**, **Apoyos proveedores**, **Maestros generales**, **Administración** y **Documentación**.

La categoría va en la plantilla, y el menú solo arma las secciones que tienen al menos un módulo visible. Por eso una sección aparece en un área en cuanto se le enciende uno de sus módulos; por ejemplo, Actualización de listas trae «Listas de precios».

**Favoritos.** La estrella al final de la ruta del encabezado (`favorite-toggle.tsx`) fija el módulo actual en la sección «Favoritos», arriba del menú (`sidebar-favorites.tsx`).
- **Dónde se guardan:** en el navegador (`localStorage`, llave `jdh-favorites:{id del usuario}`), como `{área, segmento}`, en el orden en que se fijaron y hasta 8.
- **Pestañas:** se sincronizan con el evento `storage`. Sin storage, el menú funciona igual, solo sin favoritos.
- **Otras áreas:** un módulo de otra área a la que se tiene acceso también se puede fijar, y su fila dice el área.
- **Poda:** al leer las áreas, `useFavorites` borra del storage los favoritos cuyo módulo ya no es visible (apagado, desvinculado o sin permiso). Si la lectura de las áreas falla, no borra nada.
- **Sin favoritos:** la sección no existe.

Lo que cada persona hace dentro de un módulo no depende del área en la UI: lo responde el API por
quien llama. Apoyos usa `GET /supplier-supports/permissions` (`can_manage` abre la escritura;
`can_review` convierte `/{área}/solicitudes-apoyos` en la bandeja de revisión, y si no, son las
solicitudes propias; `can_request` deja pedir desde el maestro). El cotizador usa
`GET /quotations/permissions` y el validador `GET /order-validations/permissions`. Los maestros
generales (márgenes, edición de productos) son tablas tipadas bajo `/{área}/maestros/{maestro}`; cuáles
ve cada área se explica en **Maestros**, más abajo. En el cotizador, Comercial y BI crean cotizaciones; quien no valida ve solo
las que creó (`docs/cotizador.md`).

| Módulo de la UI | Clave del API |
| --- | --- |
| Gestor documental (toda área) | `documentos` |
| Proyectos | `proyectos` |
| Tablero general, Aplicativos | `monitoreo` |
| Datawarehouse | `datawarehouse` |
| PQRSF | `pqrsf` |
| Cotizador | `cotizador` |
| Actualización de listas | `actualizacion-listas` |
| Listas principales (bloqueado a BI) | `listas-principales`; validar ítems pide además `validacion-listas`, y cambiar el impuesto licor y generar su plano, `impuesto-licor` (los dos sin pantalla) |
| Validador de pedidos | `validador-pedidos` |
| Maestro de apoyos | `apoyos` |
| Ajuste de criterios de BI (antes Ajuste de costos; encendido por defecto en BI) | `ajuste-costos`; `read` consulta los parámetros del costo, las reglas de sucursal por C.O. y el historial, `manage` los cambia (`GET /cost-settings/permissions`) |
| Liquidación de apoyos (bloqueado a BI) | `liquidacion-apoyos`; `read` consulta y descarga, `manage` recalcula y cierra el mes; reabrir un mes cerrado es del líder de BI o de un administrador (`GET /support-settlements/permissions`) |
| Excepciones de margen (antes Solicitudes de apoyo; apoyo interno: pedir y revisar) | `solicitudes-apoyos`; la clave y la ruta no cambian |
| Presupuesto comercial (encendido por defecto en BI y Comercial) | `presupuesto-comercial`; `read` consulta el mes, el historial, la plantilla y el Excel, `manage` diligencia y carga el presupuesto y sincroniza las ventas; cerrar y reabrir es de los líderes de BI y Comercial (`GET /commercial-budget/permissions`, `docs/presupuesto-comercial.md`) |
| Seguimiento de ventas (encendido por defecto en BI y Comercial) | `seguimiento-ventas`; solo lectura para todo miembro con rol, sin pedir `presupuesto-comercial`. Cada persona ve sus vendedores (`GET /sales-tracking/permissions`, `docs/seguimiento-ventas.md`) |
| Maestro de vendedores (encendido por defecto en BI) | `maestro-vendedores`; `read` baja la plantilla y ve las cargas, `manage` sube el maestro al DWH (`GET /vendor-master/status`) |
| Mapa comercial | `mapa-comercial`; `read` ve mapa, zonas y rutas, `manage` importa, corrige ubicaciones y edita zonas y rutas (`GET /territory/permissions`, `docs/mapa-comercial.md`) |
| Gestión comercial · Delegación de clientes (encendido por defecto en BI y Comercial) | `delegacion-clientes`; `read` ve las personas clasificadas, sus vendedores asignados, las clasificaciones y la bitácora, `manage` clasifica, asigna y termina, y edita las clasificaciones (`GET /customer-delegations/permissions`, `docs/delegacion-clientes.md`) |
| Maestros (`/{área}/maestros`) | `maestros`; en Productos solo da el catálogo (ver «Maestro de productos») |
| Maestros · Productos: márgenes | `productos-margenes` (sin pantalla); columnas, filtros y sección de márgenes e impuesto al licor (`can_see_margins` de `GET /commercial/permissions`) |
| Maestros · Productos: histórico, análisis y lotes de alzas | `productos-alzas`, `productos-analisis-alzas` y `productos-lotes-alzas` (sin pantalla); cada una abre su vista (`my_modules` del área) |
| Costos · Análisis de entradas | `analisis-entradas`; `manage` (o el de `novedades-compras`) pone el motivo de una línea (`GET /costs/permissions`, `docs/costos.md`) |
| Costos · Novedades y notas crédito | `novedades-compras`; `manage` registra y quita notas crédito |
| Costos · Alzas de proveedor | `alzas-proveedor`; `read` consulta y descarga la MAESTRA y el libro, `manage` carga, digita, corrige, aprueba y rechaza |
| Costos · Acumulado de alzas | `acumulado-alzas`; las mismas vistas que Maestros > Productos de BI, `can_manage` lo responde `/commercial/price-increases`. Desde el análisis, el comunicado lo genera quien lo lee y el plano de cargue solo quien gestiona |
| Costos · Ajuste de criterios (Abastecimiento) | `configuracion-costos`; `read` consulta el umbral de novedad de las entradas y su historial, `manage` lo cambia (`modules["configuracion-costos"]` de `GET /costs/permissions`) |
| Ventas e inventarios · Inventarios (encendido por defecto en BI y Abastecimiento) | `inventarios`; solo lectura, sin `GET /permissions`: quien lo lee lo ve completo, y abre el buscador de proveedores (`docs/inventarios.md`) |
| Ventas e inventarios · ODC pendientes y Compras ingresadas (encendidos por defecto en BI y Abastecimiento) | `odc-pendientes` y `compras-ingresadas`; solo lectura, sin `GET /permissions`; cada una abre también las opciones de Inventarios y el buscador de proveedores (`docs/compras.md`) |
| Ventas e inventarios · Ventas y márgenes (encendido por defecto en BI y Abastecimiento) | `ventas-margenes`; solo lectura, sin `GET /permissions`; abre también las opciones de Inventarios y el buscador de proveedores (`docs/ventas-margenes.md`) |
| Sistema de gestión · Formatos (SST, API #184; Ambiental, API #253; cada área ve los suyos) | `formatos`; `read` ve los formatos, sus inspecciones y su Excel, `manage` registra inspecciones. `gestion-formatos` (sin fila propia) carga históricos, cambia el Excel original, anula y quita adjuntos; abre «Históricos y original» desde cada formato. Los permisos dentro del módulo vienen con cada formato, `can_register` y `can_manage` de `GET /formats/{slug}` (`docs/formatos.md`) |
| Resumen 360 (encendido por defecto en BI y Abastecimiento) | `resumen-360`; solo lectura, sin `GET /permissions`. En la barra lateral va justo debajo de «Resumen del área» (`pinned` en `areas.config.ts`), no en su grupo. Abre también las opciones de Inventarios y el buscador de proveedores (`docs/resumen-360.md` del API) |
| Maestros generales · Actualización de maestros (encendido por defecto en BI) | `actualizacion-maestros`; `read` ve el panel y `manage` lanza, según `GET /masters-refresh/permissions` (`docs/actualizacion-maestros.md`) |

Si el API suma un módulo al catálogo (`app/modules/areas/domain/catalog.py`), se agrega su plantilla
a `MODULE_TEMPLATES` y sus páginas bajo `[area]/`, cada una con `requireModule`. La lista completa de
pasos, en el API y en la UI, es la skill `modulo-con-permisos` del repositorio del API
(`.claude/skills/modulo-con-permisos/SKILL.md`).

**Actualización de listas** reutiliza las pantallas del cotizador: sus páginas envuelven el listado,
el editor y las reglas en `QuotationKindProvider kind="lista"` (`src/features/quotations/lib/kind.tsx`).
Los permisos salen de `GET /quotations/permissions?kind=lista` y el listado de `?kind=lista`; dentro del
editor manda el `kind` de la cotización abierta. **Listas principales** hace lo mismo con
`kind="principal"`.

**Módulo bloqueado.** `listas-principales`, `validacion-listas`, `impuesto-licor` y `liquidacion-apoyos` tienen `locked` en el catálogo del API:
solo viven en BI. En `/ti/administracion/modulos` las demás áreas muestran «Bloqueado» en lugar del
interruptor, y el API rechaza encenderlo. Un comercial con `actualizacion-listas` nunca los recibe.

**Maestros.** El módulo `maestros` lista los maestros generales del estándar: Proveedores comerciales,
Proveedores legales, Clientes y Productos, en ese orden (`COMMERCIAL_MASTERS` en
`src/features/commercial-masters/config/masters.config.ts`, las mismas claves que `GENERAL_MASTERS` del
API). No tiene pantalla propia: su fila del menú abre los maestros del área.
- Cuáles ve cada área se elige en Módulos por área (más abajo). El API los devuelve en `masters` de
  `GET /areas` y `GET /areas/{slug}`, en orden de menú.
- `visibleModules` deja en el menú solo esos, y quita la fila si no queda ninguno.
- `[area]/maestros/[master]` responde 404 si el área no lista ese maestro (`requireGeneralMaster`).
- Un maestro general nuevo se agrega al estándar del API y a `COMMERCIAL_MASTERS`. Las áreas con
  «Todos los maestros» lo reciben de una vez.

**Maestro de productos** (API #165, 2026-12-04): el maestro da solo el catálogo. Los comerciales
veían el histórico de alzas con sus costos.
- **Vistas de alzas:** cada una pide su clave, que la página lee de `my_modules` del área
  (`areaPermissions` en `src/features/areas/server/area-access.ts`, `PRODUCTS_VIEW_PERMISSIONS` en
  `products-views.ts`).
  - Una vista sin permiso no sale en el encabezado, y su `?vista=` abre el catálogo.
  - Con solo el catálogo, el encabezado es el título del maestro, sin pestañas.
- **Márgenes e impuesto al licor:** van con `productos-margenes`, leído de `can_see_margins` de
  `GET /commercial/permissions`. Sin ella, la tabla quita esas columnas y los filtros «Margen» e
  «Impuesto al consumo», y el detalle quita la sección de márgenes. El API ya los manda vacíos.
- **«Actualizar productos»** (API #238): copia a la plataforma lo que el DWH tiene ahora, en segundo
  plano. El botón sale con `can_manage` de `GET /commercial/permissions`; los demás ven solo la fecha.
  Comparte el control con «Sincronizar ventas» (`shared/components/sync-control.tsx`,
  `shared/hooks/use-sync-run.ts`). La ayuda enlaza a Actualización de maestros solo si el área le da
  esa clave a la persona.
- **En Comercial:** Director y Coordinador tienen las cuatro claves; los asesores, solo el
  catálogo. BI y el líder de Abastecimiento las tienen por `*`.

El navegador de vistas del DWH es otra cosa: Administración → Maestros (`/ti/administracion/maestros`,
`GET /masters`). Cada vista se busca y se ve registro por registro; no hay descarga. El API las lee del
DWH en vivo, con caché por corrida:
- «Publicado por el DWH» es `last_synced_at`, la fecha en que el DWH publicó lo que se ve.
- Con `is_stale` en la página de registros, un aviso dice «Datos del {fecha}; el DWH se está
  actualizando».
- `record_count` nulo se muestra como «—»: el DWH no respondió.
- Un 503 (DWH caído y sin copia) muestra el `detail` del API con «Reintentar».
- La primera página va con `limit=50`, la que el API deja precalentada.

Los campos personales solo llegan a quien gestiona el módulo.

**Márgenes a mano.** En `/bi/maestros/productos`, quien puede cargar el archivo de márgenes también
tiene «Editar márgenes» por fila (`margin-edit-dialog.tsx`, `PUT /commercial/products/{sku}/margins`):
- Pide los cinco márgenes en porcentaje y los envía como fracción.
- Las notas son opcionales.
- El interruptor «Paga impuesto licor» abre Nacional, Costa (pesos por unidad) y el grupo impositivo
  (0503 vino, 0509 licores). Si el producto ya lo paga, arranca encendido y bloqueado.
- Se envía todo en cada guardado, y un 422 se muestra tal cual.

## 3b. Alcance comercial

Además del permiso de módulo, el cotizador filtra por cartera **los clientes que se pueden
cotizar**. El API decide el alcance de cada persona (`sales_scope` en `GET /quotations/permissions`,
o `GET /salespeople/me`) y rechaza cotizar fuera de él (403 «fuera de tu cartera»). Las cotizaciones
guardadas no dependen del alcance: cada quien ve las que creó, y quien valida, todas.

| Alcance | Quién | Qué ve la UI |
| --- | --- | --- |
| `all` | admin, owner, moderador, BI, líder o responsable de Comercial | El selector «Mis clientes / Todos los clientes» |
| `team` | supervisor vinculado | Los clientes de su equipo, sin selector |
| `mine` | vendedor vinculado | Su cartera, sin selector |
| `none` | cualquier otro, incluso miembros de Comercial sin vínculo | «Nueva cotización» explica que TI debe vincularlo |

**Delegación de clientes** (`docs/delegacion-clientes.md`). Un supernumerario, un reemplazo o una
asesora del call center ve clientes de otros vendedores sin que nadie mueva códigos en TI ›
Vendedores:
- **Vendedores asignados:** `delegated_sellers` de `GET /quotations/permissions` abre el chip
  «Clientes delegados» (`scope=delegated`) en «Nueva cotización» y en «Asignar cliente», con de
  quién son y hasta cuándo. Valen en el cotizador y en Actualización de listas. `sales_scope`
  conserva sus cuatro valores.
- **Clasificación con nivel `all`:** el API responde `sales_scope = all` solo en el cotizador, y sale
  el chip «Todos los clientes» de siempre. En Actualización de listas no cuenta.
- **Lo hecho por delegación:** la cotización trae `delegated_from` y la cabecera dice «Por
  delegación: cliente de {vendedor} ({código})». El titular y su coordinador la ven y la editan.
  Cuando la delegación termina, el reemplazo la abre en solo lectura (`can_edit: false`) con el
  aviso de `read_only_reason` («La delegación terminó: la cotización pasó a {titular}»).
- **Listado:** «Creada por» y «Vendedor del cliente» salen cuando alguna fila es de otra persona,
  también en «Mis cotizaciones» del titular, que tiene ahí lo que el reemplazo hizo por sus
  clientes. «Vendedor del cliente» sale además cuando la persona tiene vendedores delegados.
- **Presupuesto comercial:** no recibe la delegación.

## 4. Panel de administración (`/ti/administracion/areas`)

- **Rol líder:** cada área tiene un rol líder fijo (`is_leader`; «Líder de área» en las áreas
  nuevas, «Director BI» en BI) con todos los permisos del área. El API lo lista primero, responde
  409 si se intenta eliminar o cambiar sus permisos, y deja renombrarlo. En el panel lleva la
  etiqueta «Líder», no tiene botón de eliminar y su botón «Permisos» abre el detalle en solo
  lectura. Al agregar un miembro, el rol preseleccionado es el primero que no es líder, para que
  dar el área completa sea siempre una elección explícita.
- **Roles:** los demás roles admiten cualquier permiso. Cada uno tiene el botón «Permisos», que abre el editor
  (`src/features/admin/components/role-permissions-dialog.tsx`): «Toda el área» (sin acceso,
  lectura o gestión) y una fila por módulo del catálogo (`GET /permissions/catalog`). Se guarda
  completo con `PUT /areas/{slug}/roles/{id}/permissions`. Un rol recién creado no concede nada,
  así que el editor se abre solo al crearlo.
- **Miembros:** se asignan por correo corporativo
  (`src/features/admin/components/employee-email-field.tsx`). El campo sugiere personas del
  directorio completo (`GET /directory/admin/employees?q=`, ocultas incluidas) y acepta cualquier
  correo `@jdh.com.co` escrito a mano; si solo se escribe la parte local se completa el dominio.
  El API resuelve el correo contra `users`, que la sincronización nocturna llena con toda cuenta
  de Entra, y responde con un mensaje claro si la persona aún no está sincronizada.
- **Responsable del área:** el mismo campo.
- **Módulos por área (`/ti/administracion/modulos`):** matriz de `GET /permissions/modules`, un
  interruptor por área y módulo (`PUT /areas/{slug}/modules/{clave}`). Encender es inmediato; apagar
  pide confirmación porque saca el módulo a todos los miembros, también al líder (los permisos de los
  roles se conservan). En Maestros, el enlace bajo el interruptor elige «Todos los maestros» o una
  lista de los maestros generales (`general_masters` de la misma respuesta, con nombre y descripción).
  Se guarda en `config.masters`, en orden de menú. Un valor viejo que no sea del estándar se descarta
  al abrir el diálogo, porque el API responde 422 a cualquier otro. Cada cambio invalida `["areas"]`,
  el catálogo de permisos y los maestros.
  En el teléfono se elige un área y se ven sus módulos en lista. Un moderador vería la matriz sin
  interruptores, pero hoy `AdminGate` solo deja entrar a owner y admin.
- **Maestros (`/ti/administracion/maestros`):** el bloque «Sincronización con el DWH» (`GET /jobs`;
  las tareas de maestros ahora calientan la caché del API, no copian) muestra cada tarea con su
  última ejecución, la próxima actualización del DWH (`next_expected_at`) y
  el historial (`GET /jobs/runs`). «Sincronizar ahora» (`POST /jobs/{clave}/run`) es solo de admin y
  no está disponible con `JOBS_ENABLED` apagado o con una corrida abierta; mientras una corre, el
  bloque se refresca cada 5 segundos. Debajo, todos los maestros con sus registros.
- **Vendedores (`/ti/administracion/vendedores`):** quién es cada vendedor y supervisor de SIESA
  (`/salespeople`, `src/features/salespeople`). Pestañas Vendedores y Supervisores, búsqueda por
  código o nombre y el filtro «Sin vincular» (por defecto). Por fila: «Vincular» o «Cambiar» a un
  correo corporativo (mismo campo con sugerencias del directorio) y «Desvincular». El vínculo
  manual gana sobre el del correo; desvincular deja el código `excluded` y «Vincular por correo»
  (`POST /salespeople/sync`) no lo devuelve. Los supervisores siempre se vinculan a mano: en SIESA
  no tienen correo. «Consultar una persona» muestra los códigos de un correo.
- **Cuándo se nota un cambio:** el API aplica permisos y membresías en la siguiente petición. En la
  UI, `["areas"]` vive un minuto en caché y se refresca al volver a la pestaña; cada cambio hecho
  desde el panel la invalida en el acto para quien lo hizo. Quien recibe el cambio lo ve en su menú
  al volver a la pestaña o al minuto.
