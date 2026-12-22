# Seguimiento de ventas

Extensión de [Presupuesto comercial](presupuesto-comercial.md): el mismo mes, los mismos cortes y el mismo alcance, con el detalle de la venta (2026-12-22, API #237). Las reglas de cada cifra, la copia de las ventas y el cierre están en el API (`docs/seguimiento-ventas.md`). Aquí se explica cómo lo muestra la UI.

- **Código:** `src/features/sales-tracking/`. Usa de `commercial-budget` las tarjetas (`budget-kpis.tsx`), los formatos y el ritmo (`lib/pace.ts`).
- **Ruta:** `/{área}/seguimiento-ventas`, con su `requireModule`.
- **Endpoints:** solo `/sales-tracking/*`. Los de `/commercial-budget` responden 403 a un asesor.

## Pantalla

1. **Permisos** (`GET /permissions`). Sin `can_read`, o con `scope = none`, la pantalla dice por qué.
2. **Mes.** Abre en el mes en curso. Al lado va su estado: «Cerrado el …» o la fecha de la última copia.
3. **Tarjetas.** Venta, margen y clientes contra el presupuesto (`GET /{mes}/summary`). Solo cambian con los filtros de vendedor, equipo y regional. Con cualquier otro, una nota dice que el presupuesto no se reparte por ese campo.
4. **Niveles.** De uno a tres campos, en orden. Si se elige un campo que ya está en otro nivel, los dos cambian de lugar. Hay dos atajos: «Por proveedor» (proveedor, grupo, producto) y «Por cliente» (cliente, sucursal, proveedor).
5. **Filtros.** Cualquier campo, varios valores, con búsqueda en el servidor. Las marcas esperan a «Aplicar», porque cada cambio vuelve a consultar el mes.
6. **Tabla.** Cada fila se abre en el nivel siguiente y ahí se piden sus datos. El total va primero. «Ver más» trae otras 100 filas.
   - Las columnas se eligen en «Columnas» y quedan guardadas en el navegador.
   - En el teléfono son tarjetas con venta, variación y margen.

## Detalles que conviene saber

- **URL.** Mes, niveles, filtros y orden viven en la dirección: `?mes=2026-11&nivel=canal&orden=margin.asc&f.marca=`. Solo se escribe lo que difiere de la vista inicial. Se cambia con `history.replaceState`, para no volver a pedir la página al servidor.
- **«(sin dato)»** es el valor vacío (`f.marca=`). Es un valor más: no se descarta.
- **Consulta por nivel.** Se envían solo los niveles hasta el que se pide. Cambiar el segundo no vuelve a pedir el primero, y las filas abiertas de arriba siguen abiertas.
- **Promedio día.** Lo calcula la UI: venta entre días hábiles transcurridos. Ordenar por él pide `sort: "net"`, porque el divisor es el mismo en todas las filas.
- **Meses sin copiar** (`missing_months`). Las cifras que dependen de ellos salen con «—»; el cero que manda el API significa que faltan.
- **Caché.** Las consultas cuelgan de las llaves del presupuesto (`budgetKeys`): cerrar o reabrir un mes, cargar un presupuesto o sincronizar ventas también las refresca.
- **Encabezado fijo.** Se queda arriba mientras la tabla cabe en su caja (`shared/hooks/use-sticky-head.ts`, el mismo del validador). Con más columnas de las que caben, la tabla se desplaza hacia los lados y el encabezado sube con las filas.
