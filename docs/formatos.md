# Formatos del SIG (SST y Ambiental)

Los formatos del SIG de SST (procedimiento P.26) y de Ambiental (P.26 y P.31 a P.35) se diligencian
en la plataforma, sobre todo desde el celular. El contrato es el `docs/formatos.md` del API (PR #184
y #253): las definiciones, las reglas y los endpoints de `/formats` viven allá. Este documento
cuenta cómo los usa la UI.

- Áreas: SST (`/sst`) y Ambiental (`/ambiental`). El módulo es `formatos` y su código está en
  `src/features/sig-formats`.
- Permisos: `can_register` y `can_manage` vienen con cada formato (`GET /formats/{slug}`). La UI no
  los deduce del área.

## Separación por área

Cada formato es de un área, y la UI siempre dice desde cuál pregunta:

- `GET /formats` y `GET /formats/inspections` llevan `?area=` con el área de la ruta, y sus llaves
  de React Query también. Sin eso, un administrador vería mezclados los menús de SST y Ambiental.
- La UI no filtra por `area_slug`: muestra lo que el API responde. Un área sin formatos propios
  donde se encienda `formatos` (Logística) recibe los de SST.
- `useAreaFormat` busca el formato en el menú del área. Si no está, la página dice que no existe,
  aunque el API se lo responda a un administrador. El detalle de una inspección hace lo mismo.
- Sin acceso al área, el API responde 403 y la UI dice a quién pedir el permiso.

## Menú

`Formatos` es una plantilla de `MODULE_TEMPLATES` con `dynamicPages: "sig-formats"`. Sus páginas no
están en `areas.config.ts`: `useFormatPages` las llena con `GET /formats?area=`, cada formato bajo su
`category_label`, y el desplegable pone un encabezado donde cambia la categoría. Se agrupa por
categoría y no por proceso: «Limpieza y desinfección» reúne formatos del P.32 y del P.35. Así se ve
**Sistema de gestión › Formatos › Inspecciones › Extintores**, y otro proceso del SIG entra al menú
cuando el API publique sus formatos, sin tocar la UI. Las mismas páginas salen en el buscador del
menú. Mientras `GET /formats` no responde, la fila es un enlace a `/{área}/formatos`, que también
lista los formatos.

## Rutas

| Ruta | Qué muestra |
| --- | --- |
| `/{área}/formatos` | Los formatos por categoría, con su código, versión, inspecciones y la última fecha |
| `/{área}/formatos/inspecciones` | Las inspecciones de todos los formatos del área (`GET /formats/inspections?area=`) |
| `/{área}/formatos/{slug}` | El formato: código, versión, instrucciones, «Nueva inspección» si `can_register`, «Descargar formato original» y la lista con sus filtros. Si es un indicador, su pantalla |
| `/{área}/formatos/{slug}/nueva` | El formulario de una inspección |
| `/{área}/formatos/{slug}/historicos` | Carga de históricos y Excel original, solo con `can_manage` |
| `/{área}/formatos/inspecciones/{id}` | El detalle: respuestas, Excel, adjuntos y «Anular» |

Cada página llama a `requireModule(área, "formatos")`. El segmento fijo `inspecciones` gana sobre
`[slug]`, y ningún formato se llama así.

## Nueva inspección

El formulario se arma con la `definition` vigente (`GET /formats/{slug}`):

- **Pasos.** El primero son los datos generales, luego uno por sección y al final «Observaciones y
  registro» (no «Cierre», que es el nombre de una sección del F.06). Un paso con algo pendiente queda
  marcado en rojo después del primer intento de registrar.
- **Cumplimiento en vivo.** `ok / (ok + bad)`, igual que el API. Por debajo de 1280 px va en una
  barra fija arriba, con los números de los pasos para saltar entre ellos.
- **Escritorio (desde 1280 px).** Al lado del formulario queda fija una columna con:
  - el cumplimiento y sus conteos;
  - cada paso con su avance («3/12», «2 extintores») y su marca de completo o pendiente;
  - los hallazgos, que llevan a su paso;
  - «Registrar inspección», siempre a la mano.
- **Ancho del formulario.** El formulario es un *container* (`@container/form`): sus secciones se
  acomodan por el ancho que de verdad tienen (cambia con el menú abierto o colapsado), no por el de
  la pantalla.
- **Datos generales.** La fecha (hoy por defecto, nunca futura), quién inspeccionó (opcional; vacío
  queda quien registra) y los campos de `header` por tipo:
  - `site`: las sedes de `GET /formats/sites`, y acepta texto libre;
  - `month`: los meses de un año atrás a dos adelante;
  - `time`: el campo de hora del navegador (`HH:MM`);
  - `number`: con `min`, no baja de ahí (los kg pesados, desde 0);
  - `select`: un desplegable;
  - `choice`: los botones de su escala.

  Van de 1 a 4 campos por línea según el ancho: los 8 del F.05 caben en dos líneas.
- **checklist.**
  - En el celular, una tarjeta por ítem con número, texto y ayuda.
  - Desde 36 rem de formulario, una fila por ítem: el texto a la izquierda y la escala a la derecha,
    alineada en una columna.
  - Desde 72 rem, dos columnas de filas: una sección de 12 ítems cabe en una pantalla.
  - La escala son botones coloreados por tono una vez elegidos, con chulo. Miden 44 px con el dedo
    (también en una tablet) y 36 px con mouse (`pointer-fine`). Un segundo toque quita la respuesta.
  - Un ítem `number` es un campo numérico (el horómetro del F.05).
  - Los `item_fields` quedan plegados tras «Agregar detalle» y se abren solos ante un hallazgo
    (tono `bad`), en 2 o 4 columnas.
  - Si la sección no es obligatoria, lo dice una vez arriba, con cuántos ítems van calificados (el
    P.32.F.01 tiene 66).
  - El `hint` se ve siempre, también en el detalle: en un ítem escrito en negativo («Se evidencian
    fugas») dice qué es cumplir.
- **table.**
  - Una tarjeta plegable por fila («Extintor 1», con sus dos primeros datos y sus hallazgos cuando
    está cerrada) y «+ Extintor» hasta `max_rows`.
  - Un grupo sin columnas obligatorias empieza plegado y dice cuánto se calificó en él: un lote del
    P.35.F.02 tiene 19 elecciones en cuatro grupos, y solo aplican las de su tipo de estiba.
  - Abierta, los datos van en hasta 4 columnas, y cada grupo de escalas (`group`) bajo su encabezado
    en hasta 3: así las 4 opciones del F.01 conservan sus palabras.
  - En esas celdas la opción elegida lleva un borde doble en vez del chulo.
- **fields.** Áreas de texto, dos por línea cuando hay ancho.
- **Aforos (P.34.F.01 y P.34.F.02).** No tienen respuestas de escala, así que no hay cumplimiento:
  el formulario y el detalle muestran el total de kg (suma de `peso_kg`), y su lista no trae las
  columnas de cumplimiento y hallazgos.
- **Envío.** La UI revisa lo que revisa el API (obligatorios, fecha, números) y lleva al primer paso
  con faltantes. Lo que el API responda con 422 se muestra completo. El 201 lleva al detalle con
  `?registrada=1`, que confirma el consecutivo e invita a adjuntar fotos.
- **Salir.** Con algo diligenciado, el navegador pregunta antes de cerrar o recargar la pestaña.

## Detalle

Las respuestas se pintan con la `definition` de la versión de la inspección, no con la vigente.

- **Distribución.** Desde 1280 px, el resumen y los adjuntos quedan fijos en una columna al lado de
  las respuestas. Los checklists pasan a dos columnas, y los datos a hasta cuatro pares por línea,
  según el ancho de su columna (`@container/answers`).

- **Excel.** «Descargar Excel» baja `GET /formats/inspections/{id}/workbook`.
- **Adjuntos.** Con `can_attach`, el celular ofrece «Tomar foto» (abre la cámara) y «Subir archivo».
  Cada archivo se abre con el enlace temporal de `…/link?inline=true`. Con `can_manage`, un soporte
  se quita; el Excel histórico no.
- **Anular.** Con `can_manage`, pide un motivo de al menos 3 caracteres. La inspección anulada se
  sigue viendo, con el motivo.

## Indicador de residuos (P.34.F.03)

Un formato con `kind: "indicador"` no se diligencia: el API lo calcula con los dos aforos. No tiene
«Nueva inspección», lista ni históricos, y su pantalla (`indicator-screen.tsx`) muestra
`GET /formats/{slug}/indicator`, filtrado por periodo y sede (sin fechas, el año en curso):

- **En qué terminan los residuos.** El total de kg y los cuatro indicadores de la hoja como barras
  de 0 a 100 %. Los especiales y químicos van aparte: ningún indicador de la hoja los toma, y por
  eso los cuatro no suman 100.
- **Mes a mes.** Una barra por mes con su parte aprovechable, y la tabla con todas las cifras. Un mes
  sin aforos conserva su lugar, vacío.
- **Por sede y día a día.** Tablas; en el celular, tarjetas. «Por sede» no sale con una sede elegida.
- **De dónde sale.** Cada aforo con su enlace y «Registrar aforo» para quien puede registrar en él.
- **Aviso.** Con `unclassified_kg` mayor que 0, los kg de históricos cuyo residuo no se pudo leer.
- **Descargar Excel.** Baja `…/indicator/workbook` con los mismos filtros. Si el periodo no cabe en la
  hoja, el 422 del API se muestra arriba de los filtros.

Registrar, anular o cargar un aforo invalida la consulta del indicador.

Las gráficas no usan colores de categoría: el sistema es monocromo, y cada destino va con su nombre
y su cifra al lado.

## Históricos y original

- **Cargar.** Se elige el Excel y la UI lo lee con `POST …/imports/preview`: una fila por inspección
  que crearía, con las que se omiten y por qué. Si hay filas sin fecha, pide la fecha por defecto y
  se lee de nuevo. «Cargar N inspecciones» confirma con `POST …/imports`; un 409 dice que ese
  archivo ya se cargó. Debajo, las cargas anteriores.
- **Fecha por defecto en una planilla de varios días.** No es la fecha de la fila. En el P.26.F.05 y
  el P.32.F.01 es el primer día de la semana de la planilla, y en el P.33.F.01, el lunes de la semana
  1: el API cuenta desde ahí. El campo lo dice (`SHEET_START` en `imports-screen.tsx`).
- **Original.** `PUT …/template?version=` guarda otro Excel original para una versión; desde
  entonces las descargas lo usan.

## Las dos claves

`gestion-formatos` complementa a `formatos`, no lo reemplaza (decidido con el API el 2026-12-10):
quien gestiona recibe las dos. Por eso el menú y `requireModule` piden `formatos`, y quien tiene
solo `gestion-formatos` no entra. Los líderes de SST y Ambiental tienen las dos por `*`.
