# Ventas y márgenes

Módulo de la sección «Ventas e inventarios» (2026-12-07). Muestra la venta, la venta a costo y el
margen bruto antes de IVA.

- **Contrato del API:** `docs/ventas-margenes.md` del repositorio del API (rama
  `feat/sales-margins`). Ahí están de dónde sale la venta, la copia por mes y los descuentos
  comerciales. Este documento cubre la UI.
- **Ruta y clave:** `/{área}/ventas-margenes`, clave `ventas-margenes`. Es de solo lectura, sin
  `GET /permissions`, y está encendida por defecto en BI y Abastecimiento.
- **Código:** `src/features/sales/`.

## Filtros

- **Primera fila:** `ProductFilterFields` (en `src/features/inventory/components/`), que las pantallas
  de la sección pueden compartir.
  - Subcategoría, Línea y Categoría van en cascada en las dos direcciones.
  - Fabricante y Canal salen de `GET /inventory/options`.
  - El proveedor se busca en `/commercial/suppliers`.
- **Segunda fila:**
  - C.O. (Nacional);
  - Desde / Hasta, en días. Sin elegir, el API lee del 1 de enero a hoy y los campos muestran lo que
    respondió. Un rango al revés se vuelve un solo día;
  - «Incluir descuentos comerciales (NC530535)», apagado por defecto. Con él cuadra con el tablero
    del área; el tooltip explica por qué no es venta comercial;
  - Bodegas: el mismo `WarehousePicker` de Inventarios. Aquí arranca con todos los grupos, porque el
    API cuenta todas las bodegas por defecto.
- **Referencia:** no tiene campo. La pone un clic en una fila «por referencia» y se muestra como chip.
- **«Limpiar filtros»:** vuelve al año en curso, Nacional, todas las bodegas y sin descuentos.

## Pantalla

- **Avisos:**
  - Si `missing_months` trae meses, se avisa: «Meses sin copiar todavía: …».
  - Debajo de los filtros: antes de IVA, con o sin descuentos, y hasta qué día hay datos copiados
    (`copied_until`).
- **Tarjetas** (`GET /sales/summary`): Venta, Venta a costo y Margen bruto, con el % sobre la venta.
  Las de gasto logístico y margen después de logística entran cuando el API las tenga; hoy no se
  muestran.
- **Por período:** Día / Mes / Año (`grain`, por defecto mes).
  - Columnas: venta, venta a costo, margen bruto y % margen, con el total al final.
  - La tabla tiene altura fija y encabezado fijo, para el desglose por día.
- **«Ver por»** (`GET /sales/breakdown`): C.O., bodega, categoría, subcategoría, línea, fabricante,
  proveedor, canal o referencia.
  - Columnas: venta, venta a costo, margen, % margen y participación, con orden por columnas y
    páginas de 50.
  - Por referencia también van las unidades, y los valores en pesos.
  - Un clic en el nombre suma su filtro a toda la pantalla, y así las tarjetas y la serie muestran
    solo esa fila.
    - Una bodega cuenta sola: `warehouses`, sin `segments`.
    - Una fila sin valor («Sin canal») o ya filtrada no se puede pulsar.
- **«Descargar Excel (CSV)»** (`/sales/breakdown/export`): el desglose en pantalla con su orden.
