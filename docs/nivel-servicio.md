# Nivel de servicio

Grupo «Nivel de servicio» del menú, pensado para Abastecimiento. Reemplaza el tablero de Power BI. El
contrato del API (de dónde salen las líneas, el job, los KPIs, la ABCD) está en `docs/nivel-servicio.md`
del repositorio del API (PR #141); este documento cubre la UI.

Son dos plantillas de `MODULE_TEMPLATES`, cada una con su clave:

| Ruta | Clave | Pantalla |
| --- | --- | --- |
| `/{área}/pendientes-pedidos` | `pendientes-pedidos` | `PendingOrdersView` |
| `/{área}/nivel-servicio` | `nivel-servicio` | `ServiceLevelDashboard` |

Código: `src/features/service-level/`. Cada página llama a `requireModule` y monta
`ServiceLevelScreen`, que consulta `GET /service-level/permissions` antes de abrir la vista.
`can_manage` (de `pendientes-pedidos`) habilita los motivos y el recálculo de la ABCD.

## Filtros (las dos vistas)

`ServiceLevelFilterPanel`:
- **Periodo:** la «Fecha de cumplido», el día en que SIESA cerró el pedido como Cumplido (desde el
  PR #153 del API; antes era la fecha del pedido). Por ella cuentan los KPIs, el NS día a día, las
  opciones, el Pareto y la ABCD. Sin elegir, el API lee el mes actual y el selector muestra el periodo
  que respondió. Limpiar el selector vuelve al mes actual.
- **Desplegables del periodo:** C.O., bodega, proveedor y vendedor salen de `GET /options`, y cambiar
  el periodo los limpia.
- **Cliente:** el buscador de `/commercial/customers`; manda el NIT.
- **Motivo:** incluye «Sin motivo» (`reason=none`).
- **Responsable:** sale de `responsibles` de `/options`.
- **Clases:** clase del producto y del cliente, A a D. Lo que el ranking no alcanzó es D, así que
  no hay «sin clase».
- **Búsqueda:** referencia, descripción o documento.
- **Referencia exacta** (`sku`): no tiene campo; la pone un clic en una fila de producto o de motivo
  por ítem.
- **Chips:** cada filtro en uso, salvo la búsqueda, es un chip que lo quita. Los valores puestos
  desde una tabla llevan el nombre de la fila.

## Pendientes de pedidos

- **Tarjetas:** las cinco de KPI (`KpiCards`) con los totales de todo el filtro, no solo de la
  página.
- **Tabla:** compacta como la del cotizador, y en el teléfono una tarjeta por línea. Las columnas:
  - Pedido: documento, fecha del pedido (`order_date`), fecha de cumplido (`fulfilled_on`), C.O. y
    última modificación en SIESA.
  - Producto: referencia, proveedor, bodega y clase.
  - Cliente: razón social, NIT, vendedor y clase.
  - Cantidad: pedida, despachada y pendiente.
  - Valor: subtotal y pendiente.
  - Motivo: el motivo, su responsable y la nota.
- **Orden:** desde los encabezados, como en Costos. En «Pedido», `date` ordena por la fecha de cumplido
  y `order_date` por la del pedido.
- **«Solo líneas con pendiente»:** abre encendido (`pending=true`). Apagado, la tabla muestra también
  las líneas despachadas completas, que no llevan motivo.
- **«Descargar Excel»** (`LinesReportDialog`): para cualquiera con `pendientes-pedidos`. Un lector de
  `nivel-servicio` recibe 403.
  - Pide el reporte con los filtros de la pantalla, `pending` incluido (`POST /lines/export`).
  - El API lo escribe en segundo plano, porque un mes son unas 190.000 líneas. El diálogo consulta
    `GET /lines/exports/{id}` cada 4 s, hasta 10 minutos, y dice cuánto lleva. Con «terminado»,
    «Descargar Excel» baja `GET /lines/exports/{id}/file` con el nombre que da el API.
  - El archivo trae dos hojas: «Resumen», con los KPIs y los KPIs por C.O., y «Detalle», con todas las
    líneas.
  - Un reporte fallido muestra su error; por encima de 400.000 líneas, el API pide acotar los filtros.
  - «Mis reportes de los últimos 7 días» (`GET /lines/exports`, los últimos 20) permite descargar uno
    listo o seguir uno en curso después de cerrar el diálogo.

### Motivos

Solo con `can_manage`:
- **En la fila:** el `ReasonPicker` compartido. Guarda al elegir (`PUT /lines/{line_key}/reason`) y
  conserva la nota. El lápiz abre el diálogo para escribir la nota.
- **En bloque:**
  - Se marcan líneas con pendiente (las demás no tienen casilla) y «Asignar motivo» les da el mismo
    motivo y nota (`PUT /lines/reason`).
  - En bloque el motivo es obligatorio; quitarlo es de una línea a la vez.
  - La selección se pierde al cambiar de filtro.
- **Catálogo** («Motivos»): crear con responsable, renombrar, cambiar responsable y activar o
  desactivar (`POST /reasons` y `PATCH /reasons/{id}`). Los motivos no se borran. El responsable
  sugiere los que ya existen.
- **«Carga histórica de motivos»** (`ReasonsUploadDialog`, también en el panel de filtros del
  tablero, con el mismo `can_manage`). No se llama «Cargar motivos» para que no se confunda con el
  catálogo («Motivos»). Carga el libro del área con los motivos históricos
  (`PEDIDOS 10-2026.xlsx`, unas 190.000 filas).
  - Interruptor Simular / Aplicar (Simular por defecto) y «Reemplazar motivos ya asignados»
    (`overwrite`).
  - `POST /reasons/upload` responde 202 con la carga «procesando». El diálogo consulta
    `GET /reasons/uploads/{id}` cada 4 s, hasta 10 minutos (el libro de un mes tarda unos 2), y dice
    cuánto lleva.
  - El reporte muestra cuántas líneas toman el motivo, ya lo tenían o conservan otro, los que no se
    aplicaron por causa, una tabla por mes y las filas con problema.
  - Los meses que la plataforma aún no copia del DWH salen en un aviso: el proceso diario los copiará y
    se puede volver a cargar.
  - Una carga aplicada que termina vuelve a leer las líneas, el tablero, los desgloses y el Pareto.
  - Las últimas 20 cargas (`GET /reasons/uploads`) se listan abajo y «Ver» abre su reporte.

## Tablero

- **Tarjetas:** las cinco de KPI. NS Total lleva la fórmula como subtítulo.
- **Bandas:** se colorean con `bands`, verde por encima de `green_above` y ámbar desde `amber_from`.
  El color siempre va con su texto («Entre 90,0 % y 96,0 %»).
- **NS Valor por C.O.:** un punto por C.O. sobre una escala que va de un piso redondo a 100 %. Las
  barras desde cero aplanarían diferencias de pocos puntos. Las líneas punteadas marcan las bandas.
- **NS Total día a día:** línea por fecha de cumplido, con las bandas punteadas. Al pasar sobre un día
  se ven sus niveles.
- **Niveles por C.O.:** tabla con los cinco niveles de cada C.O.
- **Valor pendiente por responsable:** barras horizontales ordenadas, con el valor y su participación.
  El brief pedía una dona, pero con más de cuatro o cinco responsables el ranking se lee mejor y no
  hace falta una paleta categórica nueva en DESIGN.md.
- **Desgloses** (`GET /dashboard/breakdown`), en dos tablas con pestañas y paginación de 20:
  - Arriba: clase de producto, clase de cliente, motivo, responsable y motivo por ítem.
  - Abajo: proveedor, vendedor, cliente, bodega y productos con pendiente.
  - Las dimensiones generales muestran solicitado, facturado, NS Valor (badge con la banda) y %
    pendiente. Responsable, motivo, productos y motivo por ítem cuentan solo lo pendiente: solicitado,
    cantidad pendiente, valor pendiente y % pendiente.
  - **Un clic en una fila filtra todo el tablero** (KPIs, gráficos, Pareto y las dos tablas):
    - una clase pone `product_class` o `customer_class`;
    - un motivo pone `reason`, y «Sin motivo» pone `reason=none`;
    - un responsable pone `responsible`; «Sin motivo» pone `reason=none`;
    - un motivo por ítem pone `reason` y `sku`;
    - proveedor, vendedor, cliente y bodega usan su código, y un producto pone `sku`.
  - **«Restablecer filtros»**, arriba a la derecha de cada tabla, quita todos los filtros. El periodo
    se queda: solo cambia a mano, en su selector. Sin filtros, el botón queda deshabilitado.
- **Clasificación ABCD:**
  - La curva de Pareto (`GET /pareto`) se ve por productos o por clientes y toma todos los filtros,
    periodo incluido. El C.O. sale del filtro común; la curva ya no tiene uno propio.
  - Al lado: el último cálculo (`GET /classes`), la ventana del próximo, los cortes y una tabla con
    ítems, valor y % de cada clase (`pareto.classes`), que cambia con los filtros.
  - «Recalcular» (`POST /classes/recompute`) aparece con `can_manage`.

Mientras el job no haya copiado nada, el API responde vacío con `as_of` en null, y las dos vistas
dicen que todavía no hay pedidos copiados. Un filtro sin resultados también trae los niveles en
null, pero con `as_of`. Ahí la vista dice que nada coincide y ofrece limpiar los filtros.

En los desgloses, las líneas pendientes sin motivo llegan con `key` en null y el «SIN MOTIVO» del
API; se muestran como «Sin motivo».
