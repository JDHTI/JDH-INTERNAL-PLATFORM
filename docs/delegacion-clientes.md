# Delegación de clientes

Supernumerarios, reemplazos y asesoras del call center: qué clientes de otros vendedores ve cada
persona en el cotizador y en Actualización de listas, y hasta cuándo. El contrato está en
`docs/contracts/customer-delegations.md` del API (2026-12-21). Antes de este módulo, la única forma
de cubrir a un vendedor era mover su código en TI › Vendedores, y el titular perdía su cartera.

- **Código:** `src/features/customer-delegations/`.
- **Ruta:** `/{área}/delegacion-clientes`, con `requireModule`. Clave `delegacion-clientes`, en
  «Gestión comercial», encendida por defecto en BI y Comercial.
- **Permisos:** `GET /customer-delegations/permissions` (`can_read`, `can_manage`). Sin
  `can_manage`, todo se ve y no sale ningún botón de cambio.

## El modelo

1. **Clasificación.** A una persona se le da una clasificación, con «Desde» y un «Hasta» opcional.
   Tiene una sola vigente.
2. **Nivel.** Lo fija la clasificación al crearla y no se cambia después:
   - `all`: todos los clientes, solo en el cotizador;
   - `assigned`: los clientes de los vendedores que se le asignen.
3. **Vendedores asignados.** Cada asignación tiene «Desde» y «Hasta» obligatorias, con el «Hasta»
   incluido.
   - Se permiten con cualquier clasificación vigente. Con `all`, sirven para Actualización de listas.
   - Terminar una asignación la cierra en el acto.
   - Quitar la clasificación termina todas las asignaciones de esa persona.
4. **Lo que tenía en curso.** Cuando termina la delegación, lo que el reemplazo tenía abierto pasa al
   titular y a quien lo hizo le queda en solo lectura. Lo que espera validación sigue su curso en BI.

Clasificar a alguien **no** le da el cotizador: eso lo da su rol en el área. `has_quoter_access`
falso se muestra con el badge «Sin cotizador» y con un aviso que no bloquea, al clasificar y en el
detalle.

## Pantallas

**Pestaña «Personas».** Una fila por persona clasificada:
- **Columnas:** Persona (nombre, correo y los badges «Inactiva» y «Sin cotizador»), Clasificación,
  Clientes que ve, Vigencia, Estado y Acciones.
- **Estado:** el API tiene dos (`vigente`, `vencido`) y manda `vigente` también para una
  clasificación que empieza después. La UI la muestra como «Programada» cuando `valid_from` es
  posterior a hoy (hora de Bogotá).
- **Clientes que ve:**
  - «Todos los clientes en el cotizador»;
  - el nombre del vendedor si es uno;
  - «Clientes de N vendedores», con la lista al pasar el cursor, enfocar o tocar.
- **Filtros:**
  - un buscador por persona, vendedor o código;
  - el estado, con «Vigentes» por defecto;
  - la clasificación.
- **Acciones de la fila:** asignar vendedores, cambiar la clasificación y quitarla.
- **La fila completa,** o el nombre con el teclado, abre el detalle.
- **En el teléfono:** son tarjetas.

**Clasificar persona** (`POST /users` por correo, `PUT /users/{id}` para cambiarla):
- la persona por su correo corporativo, con sugerencias del directorio visible
  (`EmployeeEmailField` con `directory="public"`, porque quien gestiona el módulo no siempre es
  administrador);
- la clasificación, y debajo, qué clientes abre;
- «Desde» (hoy por defecto), «Hasta» (opcional) y nota.

**Asignar vendedores** (`POST /users/{id}/delegations`):
- un buscador de vendedores (`GET /sellers`), con equipo, coordinador y quién más lo tiene
  delegado;
- selección múltiple (hasta 50), «Desde», «Hasta» y motivo;
- antes de guardar, una frase que resume lo que va a pasar.

**Detalle de la persona:**
- la clasificación;
- sus vendedores con su estado (Vigente, Programada, Vencida, Terminada), y «Ver vencidas y
  terminadas» para los pasados;
- en una asignación vigente o programada, cambiar la fecha de fin (`PATCH /delegations/{id}`) y
  terminarla (`DELETE`);
- debajo, la bitácora (`GET /history`).

**Pestaña «Clasificaciones»:**
- **Columnas:** nombre y descripción, nivel, personas vigentes y estado.
- **Con `manage`:**
  - crear, eligiendo el nivel;
  - editar el nombre y la descripción;
  - desactivar, con confirmación, y volver a activar.
- **Inactivas:** dejan de ofrecerse al clasificar.

Los errores del API (`detail`) salen tal cual dentro del diálogo que los causó.

## En el cotizador y en Actualización de listas

Ver `docs/workspace-access.md` §3b. En resumen:
- **«Nueva cotización» y «Asignar cliente»:** el chip «Clientes delegados» (`scope=delegated`) sale
  con `delegated_sellers` y dice de quién son y hasta cuándo.
- **La cotización abierta:**
  - la cabecera dice «Por delegación: cliente de {vendedor}»;
  - si la delegación terminó, el reemplazo la ve en solo lectura (`can_edit: false`) y con el texto
    de `read_only_reason` tal como llega del API.
- **El listado:** suma «Creada por» y «Vendedor del cliente» cuando se ven cotizaciones de otros,
  también en «Mis cotizaciones» de un vendedor que tiene ahí lo que un reemplazo hizo por sus
  clientes. «Vendedor del cliente» sale además cuando la persona tiene vendedores delegados.
- **Actualización de listas · Por cliente:** el selector muestra el vendedor de cada cliente.
