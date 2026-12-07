# ODC pendientes y Compras ingresadas

Dos módulos de la sección «Ventas e inventarios» (2026-12-07), junto a Inventarios.

- **Contrato del API:** las reglas están en `docs/compras.md` del repositorio del API (PR #176):
  - el valor antes de IVA;
  - el lead time pactado y el real;
  - qué documentos cuentan como entrada y como devolución.
  Este documento cubre la UI.
- **Fuente:** las vistas del DWH `consumo.ordenes_compra_pendientes` y `consumo.entradas_compras`.

| Ruta | Clave | Pantalla |
| --- | --- | --- |
| `/{área}/odc-pendientes` | `odc-pendientes` | `PendingOrdersView` |
| `/{área}/compras-ingresadas` | `compras-ingresadas` | `ReceivedPurchasesView` |

- **Permisos:** los dos son de solo lectura y no tienen `GET /permissions`; la página solo llama a
  `requireModule`. Están encendidos por defecto en BI y Abastecimiento.
- **Código:** `src/features/purchases/`.

## Filtros (las dos)

`PurchaseFilterPanel`:
- **Primera fila, en el orden de las capturas del área:** Subcategoría, Línea, Fabricante, Categoría
  y Proveedor.
  - Las opciones salen de `GET /inventory/options`. Los tres grupos se acotan entre sí, como en
    Inventarios.
  - El proveedor se busca en `/commercial/suppliers` y se manda su código.
  - No hay canal: las compras no tienen canal de cliente.
- **NIT, bodega y orden** (`nit`, `warehouse` y `document`, exactos): no tienen campo. Los pone un
  clic en una fila «por NIT», «por bodega» u «por orden», y cada uno se muestra como un chip que se
  quita.
- **Segunda fila:** es de cada vista.
- **«Limpiar filtros»:** vuelve a los valores por defecto.

## ODC pendientes (`/purchases/pending`)

- **Segunda fila:** C.O. (Nacional por defecto) y búsqueda (`q`) por proveedor, NIT, razón social,
  orden, referencia o descripción.
- **Encabezado:** la hora de la foto (`read_at`) y «valores antes de IVA».
- **Cuatro tarjetas** de antigüedad (`buckets`): 0–15, 16–30, 31–60 y más de 60 días.
  - Cada una trae el valor pendiente, las líneas y el % del total.
  - Desde 31 días, las líneas van en rojo.
  - Un clic abre las líneas de esa antigüedad.
- **«Ver por»:** proveedor (por defecto), NIT de la orden, C.O., bodega, categoría, subcategoría,
  línea, fabricante u orden. El texto bajo el selector explica los dos lead times.
- **Columnas:**
  - pendiente, órdenes y líneas;
  - más de 30 días, en rojo si hay;
  - orden más antigua, con sus días;
  - lead time pactado y real.
  - El total va al final.
- **Líneas** (`/pending/lines`, `PendingLines`):
  - Un clic en una fila abre sus líneas debajo, con los filtros más el de la fila: una bodega con
    `warehouse` y una orden con `document`, exacto. No va por `q`, porque `q=ODC-1` también trae
    ODC-10. El total también abre sus líneas.
  - Pestañas por antigüedad, orden por columnas (por defecto, días de mayor a menor) y páginas de 50.
  - El valor con IVA va en el tooltip del valor pendiente.
- **«Descargar Excel (CSV)»** (`/pending/export`): todas las líneas del filtro, la más antigua
  primero.

## Compras ingresadas (`/purchases/received`)

- **Segunda fila:** C.O. y Fecha, con el `DateRangePicker` compartido (API #179, días `AAAA-MM-DD`).
  - Sirve para hoy, un día suelto o cualquier rango.
  - Sin elegir, o al quitar el rango, el API lee del 1 de enero a hoy, y el selector muestra lo que
    respondió.
  - Un clic en un mes lo deja como rango del primer al último día.
  - Más de 24 meses: el API responde 422 y la pantalla muestra su mensaje.
- **Encabezado:** «Entradas de almacén de SIESA (EA) menos devoluciones a proveedor (DE), antes de
  IVA» y el último día con datos (`data_until`).
- **Cuatro tarjetas** del total:
  - compras netas, con las entradas y las devoluciones;
  - documentos de entrada, con las órdenes de compra;
  - referencias compradas, con los proveedores;
  - lead time real promedio.
- **«Ver por»:** mes (por defecto), proveedor, NIT del documento, C.O., bodega, categoría,
  subcategoría, línea o fabricante.
- **Columnas:** entradas, devoluciones, neto, documentos y una barra con el neto. El total va al
  final.
- **Jerarquía:**
  - Un clic en un mes lo deja como rango y pasa a ver por proveedor.
  - Un clic en cualquier otra fila, bodega incluida, la pone como filtro y pasa a ver por mes.
- **«Descargar Excel (CSV)»** (`/received/export`): el desglose en pantalla, con el total al final.

Los CSV llegan con «;», coma decimal y UTF-8 con BOM, para que Excel en español los abra tal cual.
Se descargan con `apiDownload`, así un error del API se ve en pantalla.
