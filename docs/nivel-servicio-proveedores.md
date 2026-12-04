# Nivel de servicio de proveedores

Tres vistas del grupo «Nivel de servicio», pensadas para Abastecimiento. Reemplazan el aplicativo
propio del área. El contrato del API (reglas de la fecha que cuenta, fecha límite, estados, jobs)
está en `docs/nivel-servicio-proveedores.md` del repositorio del API (PR #161 y, el tablero, #164).
Las reglas finas se revisan con el área, así que la UI no fija ninguna: muestra lo que el API
responde. Desde el 2026-12-04, una línea está «a tiempo» si su **primera** entrada llegó hasta la
fecha límite, aunque trajera solo una parte.

| Ruta | Clave | Pantalla |
| --- | --- | --- |
| `/{área}/nivel-servicio-proveedores` | `nivel-servicio-proveedores` | `SupplierLinesView` (por ítem) |
| `/{área}/novedades-entrega-proveedores` | `novedades-entrega-proveedores` | `SupplierOrdersView` (por orden) |
| `/{área}/tablero-proveedores` | `tablero-proveedores` (solo lectura) | `SupplierBoard` |

Código: `src/features/supplier-service-level/`. Cada página llama a `requireModule` y monta
`SupplierLevelScreen`, que consulta `GET /supplier-service-level/permissions`:
- `can_manage` habilita, en la vista por ítem, los motivos por línea, las observaciones, la corrección
  de la orden original, el catálogo y los tiempos de entrega;
- `can_manage_novelties` habilita el motivo por orden.

## Por ítem (Nivel de servicio)

- **Filtros:**
  - «Fecha de cumplido», el mes actual por defecto, igual que en el nivel de servicio de pedidos;
  - C.O. y proveedor (por NIT), que salen de `GET /options` del periodo;
  - número de orden exacto;
  - búsqueda;
  - cumplimiento.
- **Chips:**
  - «Incumplidas sin motivo» (`delay_reason=none`);
  - «Faltantes sin motivo» (`shortage_reason=none`);
  - «Fechas por revisar» (`dates_to_review=true`).
  - Cada uno lleva su contador de `kpis`.
- **Tarjetas:**
  - Líneas: `lines_ratio` grande; debajo totales, cumplidas, incumplidas, sin entrada y sin tiempo.
  - Valor: `value_ratio` grande; debajo el total y el pendiente.
  - Fechas de orden: corregidas automáticamente, a mano y por revisar. «Por revisar» es un botón
    que filtra esas líneas.
- **Tabla** (`SupplierLinesTable`, compacta como la del cotizador). Las celdas:
  - Orden: número, C.O., proveedor y «Docto. referencia», con «Corregir orden original».
  - Ítem: referencia, descripción y bodega.
  - Fechas: fecha de la orden y fecha original que cuenta. La original lleva una marca según
    `date_source` (Automática, Manual o Por revisar), y la orden original va en el tooltip.
  - Entrega real: de la primera a la última entrada, con las EA en el tooltip. Al final, el día de
    cumplido.
  - Cantidad: ordenada, entrada al inventario y pendiente.
  - Valor: ordenado y pendiente.
  - Cumplimiento: el chip de `status` y los días de atraso. El tooltip trae la fecha límite, los
    días de entrega y el tipo.
  - Motivos: el de incumplimiento solo se edita si la línea está incumplida, y el de faltante solo si
    tiene cantidad pendiente (`PUT /lines/reason`). Si la línea ya tiene un motivo, se muestra
    aunque ya no aplique.
  - Observaciones: se editan en un diálogo (`PUT /lines/{key}/note`); vacías, se borran.
- **Orden de la tabla:** desde los encabezados; por defecto, por días de atraso.
- **Selección múltiple:**
  - Se marcan las líneas, aun en varias páginas, y se elige «Motivo de incumplimiento» o «Motivo de
    faltante». Un solo motivo va a todas, hasta 500 a la vez.
  - El API no aplica a medias: si una línea no admite el tipo, responde 422 para toda la petición. Por
    eso la UI manda solo las elegibles: las incumplidas para incumplimiento y las que tienen cantidad
    pendiente para faltante.
  - El diálogo y el aviso dicen cuántas de las marcadas quedaron por fuera, y un 422 que llegue se
    muestra.
- **Corregir orden original** (`PUT /orders/original`):
  - Aplica a toda la orden.
  - El API valida que la orden original sea del mismo proveedor, otra orden y no posterior, y la UI
    muestra su error.
  - Con una corrección manual aparece «Volver a la regla automática» (`original: null`).
- **Catálogo** («Motivos»): dos pestañas, incumplimiento y faltante. Se puede crear con
  responsable, renombrar, cambiar el responsable y activar o desactivar.
- **«Tiempos de entrega»:**
  - Lista por C.O. y NIT, con edición de días y tipo, y quitar con confirmación.
  - Se puede agregar uno a mano.
  - También se carga el libro «Tiempos de entrega Proveedor» (`POST /lead-times/upload`, con la
    opción de reemplazar todo). Muestra cuántos guardó y las filas que no tomó.

## Por orden (Novedades de entrega)

- **Arriba:**
  - «Fecha de cumplido» y «Trabajar solo lo que no tiene motivo» (`without_reason=true`).
  - «Actualizar».
  - El resumen: líneas incumplidas, sin motivo, órdenes y visibles.
- **Tabla** (`GET /orders`), una fila por C.O. y orden:
  - Bajo los títulos de C.O., proveedor (NIT) y número de documento hay un filtro.
  - Las demás columnas: líneas incumplidas, valor de las incumplidas y de toda la orden, fecha de la
    orden que cuenta, entrega real y motivo asignado («Varios» si difieren, «Sin motivo» si no hay).
  - Las órdenes con líneas incumplidas sin motivo van resaltadas.
- **Motivo:**
  - En cada fila, un desplegable con los motivos de incumplimiento y «Aplicar a todas»
    (`PUT /orders/reason`), que lo asigna a todas las líneas incumplidas de la orden.
  - Todas las órdenes tienen casilla. Al marcar varias, una barra aplica un mismo motivo a todas, hasta
    200, o lo quita (`reason_id: null`). Sirve también para cambiar el motivo de órdenes que ya lo tienen.
- **«Ver líneas»:** abre las líneas de la orden en el periodo de la vista
  (`GET /lines?co=&document=`), con la misma tabla de la vista por ítem.

## Tablero de proveedores

Igual en forma al tablero de Nivel de servicio de pedidos. Lee `GET /dashboard` y
`GET /dashboard/breakdown`. Las otras dos claves también lo abren en el API, pero el menú solo lo
muestra con la suya.

- **Filtros:**
  - fecha de cumplido, el mes actual por defecto;
  - búsqueda, C.O. y proveedor (por NIT, de `/options`);
  - clase ABCD del proveedor y de la referencia;
  - cumplimiento;
  - motivo y responsable, de incumplimiento y de faltante.
  - Cada filtro en uso es un chip que lo quita. La referencia (`sku`) no tiene campo: la pone un clic
    en una tabla.
- **Seis tarjetas** de `kpis`, en el orden de la captura del área: Cantidades (`qty_ratio`), Órdenes
  de compra (`in_full_ratio`), Tiempo de entrega (`on_time_ratio`), OTIF (`otif_ratio`), Valor
  (`value_ratio`) y Líneas (`lines_ratio`). Cada una lleva el indicador, su barra, la fórmula y las
  cifras de las que sale.
  - La barra es neutra: el API no manda bandas para proveedores, y un color diría un umbral que nadie
    ha fijado.
- **OTIF por C.O.** (`by_co`): barras del OTIF de mayor a menor, con on time e in full debajo.
- **Detalle por C.O.:** la misma lista en tabla, con todos los indicadores. Un clic en el C.O.
  filtra el tablero.
- **Tablas**, con pestañas, orden desde los encabezados y páginas de 20:
  - Arriba: valor por proveedor, proveedores por ABCD (`totals.suppliers`), referencias por ABCD
    (`totals.items`), proveedor × clase ABCD de sus referencias, y los motivos de incumplimiento y de
    faltante, con su responsable. Un motivo sin `key` es «Sin motivo».
  - Abajo: referencias con su clase, proveedor × referencia y C.O. × proveedor.
  - Columnas: valor solicitado y pendiente, líneas (o el recuento de proveedores o referencias en las
    clases), a tiempo, in full y OTIF.
- **Filtro jerárquico:**
  - Un clic en el nombre de una fila pone los filtros que dice `filters` de la respuesta: `key` va al
    primero y `detail_key` al segundo.
  - Un motivo sin `key` filtra `none`.
  - El filtro aplica a todo el tablero: tarjetas, barras y tablas.
- **«Restablecer filtros»** (arriba de cada tabla) y «Limpiar filtros» (en el panel) quitan todos los
  filtros menos el periodo, que solo cambia a mano.

Mientras el DWH no publique su vista (PR #174) y no corra el job, el API responde vacío con `as_of`
en null, y las tres vistas dicen que todavía no hay órdenes copiadas.
