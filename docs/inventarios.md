# Inventarios

Primer módulo de la sección «Ventas e inventarios» del menú (2026-12-07). La sección queda lista para
«Ventas y márgenes», que llega después. Muestra el inventario de hoy de cada C.O. contra la venta a
costo de una ventana de días.

- **Contrato del API:** las reglas (segmentos de bodega, C.O. de la bodega, costo, días hábiles,
  estados) están en `docs/inventarios.md` del repositorio del API (PR #174; bodegas sueltas y
  desgloses, PR #175). Este documento cubre la UI.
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
  - Ventana de venta: 1 a 365 días, con atajos de 30, 60, 90 y 180 en un selector segmentado.
  - Sobreinventario desde: en días.
  - Días: calendario o hábiles, en un selector segmentado.
  - Cada campo lleva su etiqueta arriba y un control de 36 px, para que la fila quede alineada.
  - **Bodegas** (`WarehousePicker`):
    - Los chips BP, BSP, Promocionales y Otras toman el grupo completo (`segments`). Por defecto van
      todos menos Promocionales.
    - «Elegir bodegas» abre la lista de `options.warehouses` por grupo, solo las del C.O. si se eligió
      uno, con su C.O., si no tiene inventario hoy y si está inactiva.
    - Una bodega marcada fuera de un grupo completo va en `warehouses`, con el código tal como lo
      escribe SIESA.
    - Desmarcar una de un grupo completo deja las demás del grupo como bodegas sueltas. Marcar todas
      las de un grupo lo vuelve completo.
    - El chip de un grupo con bodegas sueltas muestra cuántas.
    - Siempre queda algo elegido; con solo bodegas sueltas no se manda `segments`.
    - La venta es la que despacharon las bodegas elegidas.
- **«Limpiar filtros»:** vuelve a Nacional, 90 días, sobreinventario desde 60, todos los grupos menos
  Promocionales y días calendario.
- **Cuándo pregunta al API:** la consulta espera 350 ms a que el valor se asiente. Un número de días
  fuera de rango no se manda.

## Tabla (`GET /inventory/summary?by=`)

- **«Ver por»:** C.O. (por defecto), Bodega, Categoría, Subcategoría, Línea, Fabricante o Proveedor
  (`by`).
- **Filas:** una por valor y el total al final, que se llama «Nacional», o el C.O. si se eligió uno.
  - Por bodega, cada fila dice su C.O. y su grupo. Una referencia está agotada en la bodega que la
    vendió, así que las agotadas pueden sumar más que por C.O., y la pantalla lo advierte.
  - Una fila sin valor («Sin categoría»…) no abre detalle: no hay filtro que la nombre.
- **Columnas:**
  - inventario vendible (`stock`, las bodegas elegidas);
  - venta a costo; la ventana va en el tooltip y en la línea bajo la tabla;
  - días de inventario (`days` o `working_days` según el selector). Calendario o hábiles se ve en el
    filtro y en el tooltip, no en el encabezado.
  - Los encabezados van en una línea y centrados en la fila.
  - agotadas con venta;
  - sobreinventario y sin venta, cada una con su conteo y su valor.
- **Valores:** en millones, como el tablero del área ($9.714 M).
- **«Inventario por segmento»:** agrega una columna por segmento.
- **Debajo de la tabla:** la ventana (fechas, días calendario y hábiles) y la hora de la foto de
  inventario de SIESA.
- **Error:** si el DWH no responde (503), la pantalla lo dice y ofrece reintentar.

## Referencias (`GET /inventory/items`)

- **Cómo se abre:**
  - Bajo el puntero, toda la fila de la tabla de arriba se resalta y el cursor cambia, para que se
    note que filtra.
  - Un clic en cualquier parte de la fila (o en el total) abre, debajo, todas sus referencias con
    los mismos filtros.
  - Un clic en una de sus cifras las abre en la pestaña de ese estado.
  - Con el teclado, el nombre y las cifras siguen siendo botones.
- **Filtro de la fila:**
  - un C.O. pone `co`;
  - una bodega cuenta solo esa bodega (`warehouses`, sin `segments`) con `grain=bodega`;
  - un valor de producto pone `category`, `subcategory`, `line`, `manufacturer` o `supplier`;
  - el total deja los filtros como están, por bodega con `grain=bodega`.
- **El detalle sigue los filtros:** si cambian después de abrirlo, se vuelve a pedir con los nuevos.
- **Por bodega:** cada fila es una referencia en una bodega, con la columna Bodega, que también
  ordena.
- **Pestañas:** todas, agotadas con venta, sobreinventario, sin venta y normales.
- **Búsqueda:** referencia o descripción.
- **Orden:** desde los encabezados (referencia, descripción, C.O., unidades, inventario, venta a
  costo y días). Las agotadas abren por venta a costo y las demás por inventario.
- **Columnas** (antes eran trece; desde el 2026-12-07 son seis y caben sin scroll lateral):
  - **C.O. o bodega:** solo si las filas pueden venir de más de un lugar.
  - **Producto:** referencia · descripción y el fabricante.
  - **Proveedor y grupo:** el proveedor con su código, y categoría · subcategoría · línea. Por debajo
    de 1.280 px esta columna se oculta y el proveedor va bajo el producto.
  - **Inventario:** valor y unidades.
  - **Venta a costo:** valor y unidades vendidas.
  - **Estado y días:** el badge, los días de inventario y la última venta.
  - Por debajo de 768 px, la tabla pasa a una tarjeta por referencia.
- **Contenido** (el mismo de antes):
  - C.O., solo en Nacional;
  - referencia y descripción, con el fabricante;
  - proveedor;
  - categoría, subcategoría y línea;
  - unidades, inventario, venta a costo y unidades vendidas; aquí los valores van en pesos, porque
    una referencia suele valer menos de un millón;
  - días, en la base elegida;
  - estado, con su regla en el tooltip;
  - última venta.
