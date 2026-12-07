# Inventarios

Primer módulo de la sección «Ventas e inventarios» del menú (2026-12-07). La sección queda lista para
«Ventas y márgenes», que llega después. Muestra el inventario de hoy de cada C.O. contra la venta a
costo de una ventana de días.

- **Contrato del API:** las reglas (segmentos de bodega, C.O. de la bodega, costo, días hábiles,
  estados) están en `docs/inventarios.md` del repositorio del API (PR #174). Este documento cubre la UI.
- **Ruta y clave:** `/{área}/inventarios`, clave `inventarios`, encendida por defecto en BI y
  Abastecimiento.
- **Permisos:** es de solo lectura y no tiene `GET /permissions`; la página solo llama a
  `requireModule`.
- **Código:** `src/features/inventory/`.

## Filtros

- **Producto** (primera fila, en el orden de la captura del área):
  - Subcategoría, Línea y Categoría salen de `options.groups`. Cada lista muestra solo lo que cabe con
    las otras dos, en las dos direcciones. Si un valor nuevo no cabe con otro ya elegido, ese otro se
    quita.
  - Fabricante (`options.manufacturers`).
  - Proveedor: el buscador de `/commercial/suppliers`, que manda el código.
  - Canal (`options.channels`). Solo filtra la venta, y la pantalla lo dice con un texto debajo de
    los filtros.
- **Segunda fila:**
  - C.O.: «Nacional» o uno de `options.centers`.
  - Ventana de venta: 1 a 365 días, con atajos de 30, 60, 90 y 180.
  - Sobreinventario desde: en días.
  - Segmentos de bodega: BP, BSP, Promocionales y Otras. Por defecto van todos menos
    Promocionales, y siempre queda al menos uno.
  - Días: calendario o hábiles.
- **«Limpiar filtros»:** vuelve a Nacional, 90 días, sobreinventario desde 60, sin promocionales y
  días calendario.
- **Cuándo pregunta al API:** la consulta espera 350 ms a que el valor se asiente. Un número de días
  fuera de rango no se manda.

## Tabla por C.O. (`GET /inventory/summary`)

- **Filas:** una por C.O. y la Nacional al final.
- **Columnas:**
  - inventario vendible (`stock`, los segmentos elegidos);
  - venta a costo, con la ventana en el encabezado;
  - días de inventario (`days` o `working_days` según el selector);
  - agotadas con venta;
  - sobreinventario y sin venta, cada una con su conteo y su valor.
- **Valores:** en millones, como el tablero del área ($9.714 M).
- **«Inventario por segmento»:** agrega una columna por segmento. Los no elegidos se marcan «no
  cuenta».
- **Debajo de la tabla:** la ventana (fechas, días calendario y hábiles) y la hora de la foto de
  inventario de SIESA.
- **Error:** si el DWH no responde (503), la pantalla lo dice y ofrece reintentar. Si falla con
  filtros nuevos, la tabla anterior queda a la vista con el aviso.

## Referencias (`GET /inventory/items`)

- **Cómo se abre:** un clic en un C.O. (o en Nacional) o en una de sus cifras abre, debajo de la
  tabla, las referencias de ese C.O. con los mismos filtros, en la pestaña del estado de la cifra.
- **Pestañas:** todas, agotadas con venta, sobreinventario, sin venta y normales.
- **Búsqueda:** referencia o descripción.
- **Orden:** desde los encabezados (referencia, descripción, C.O., unidades, inventario, venta a
  costo y días). Las agotadas abren por venta a costo y las demás por inventario.
- **Columnas:**
  - C.O., solo en Nacional;
  - referencia y descripción, con el fabricante;
  - proveedor;
  - categoría, subcategoría y línea;
  - unidades, inventario, venta a costo y unidades vendidas; aquí los valores van en pesos, porque
    una referencia suele valer menos de un millón;
  - días, en la base elegida;
  - estado, con su regla en el tooltip;
  - última venta.
