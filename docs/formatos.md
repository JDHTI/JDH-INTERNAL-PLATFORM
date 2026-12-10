# Formatos del SIG (SST)

Los formatos de inspección del procedimiento **P.26 Gestión de inspecciones** se diligencian en la
plataforma, sobre todo desde el celular. El contrato es el `docs/formatos.md` del API (PR #184): las
definiciones, las reglas y los endpoints de `/formats` viven allá. Este documento cuenta cómo los
usa la UI.

- Área: SST (`/sst`). El módulo es `formatos` y su código está en `src/features/sig-formats`.
- Permisos: `GET /formats/permissions` responde `can_read`, `can_register` y `can_manage`, nunca
  un 403. La UI no los deduce del área.

## Menú

`Formatos` es una plantilla de `MODULE_TEMPLATES` con `dynamicPages: "sig-formats"`. Sus páginas no
están en `areas.config.ts`: `useFormatPages` las llena con `GET /formats`, cada formato bajo su
`category_label`, y el desplegable pone un encabezado donde cambia la categoría. Así se ve
**Sistema de gestión › Formatos › Inspecciones › Extintores**, y otro proceso del SIG entra al menú
cuando el API publique sus formatos, sin tocar la UI. Las mismas páginas salen en el buscador del
menú. Mientras `GET /formats` no responde, la fila es un enlace a `/{área}/formatos`, que también
lista los formatos.

## Rutas

| Ruta | Qué muestra |
| --- | --- |
| `/{área}/formatos` | Los formatos por proceso y categoría, con su código, versión, inspecciones y la última fecha |
| `/{área}/formatos/inspecciones` | Las inspecciones de todos los formatos (`GET /formats/inspections`) |
| `/{área}/formatos/{slug}` | El formato: código, versión, instrucciones, «Nueva inspección» si `can_register`, «Descargar formato original» y la lista con sus filtros |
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
  - Si la sección no es obligatoria, lo dice una vez arriba.
- **table.**
  - Una tarjeta plegable por fila («Extintor 1», con su ubicación y sus hallazgos cuando está
    cerrada) y «+ Extintor» hasta `max_rows`.
  - Abierta, los datos van en hasta 4 columnas, y cada grupo de escalas (`group`) bajo su encabezado
    en hasta 3: así las 4 opciones del F.01 conservan sus palabras.
  - En esas celdas la opción elegida lleva un borde doble en vez del chulo.
- **fields.** Áreas de texto, dos por línea cuando hay ancho.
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

## Históricos y original

- **Cargar.** Se elige el Excel y la UI lo lee con `POST …/imports/preview`: una fila por inspección
  que crearía, con las que se omiten y por qué. Si hay filas sin fecha, pide la fecha por defecto y
  se lee de nuevo. «Cargar N inspecciones» confirma con `POST …/imports`; un 409 dice que ese
  archivo ya se cargó. Debajo, las cargas anteriores.
- **Original.** `PUT …/template?version=` guarda otro Excel original para una versión; desde
  entonces las descargas lo usan.

## Las dos claves

`gestion-formatos` complementa a `formatos`, no lo reemplaza (decidido con el API el 2026-12-10):
quien gestiona recibe las dos. Por eso el menú y `requireModule` piden `formatos`, y quien tiene
solo `gestion-formatos` no entra. El líder de SST tiene las dos por `*`.
