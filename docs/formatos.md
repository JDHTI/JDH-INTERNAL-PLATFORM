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

- **Pasos.** El primero son los datos generales, luego uno por sección y al final el cierre. Arriba
  queda fija una barra con el paso y el cumplimiento en vivo: `ok / (ok + bad)`, igual que el API.
  Los números de los pasos saltan entre ellos; uno con algo pendiente queda marcado en rojo después
  del primer intento de registrar.
- **Datos generales.** La fecha (hoy por defecto, nunca futura), quién inspeccionó (opcional; vacío
  queda quien registra) y los campos de `header` por tipo:
  - `site`: las sedes de `GET /formats/sites`, y acepta texto libre;
  - `month`: los meses de un año atrás a dos adelante;
  - `select`: un desplegable;
  - `choice`: los botones de su escala.
- **checklist.** Una tarjeta por ítem, con número, texto y ayuda, y la escala como botones de 44 px
  coloreados por tono una vez elegidos, con chulo. Un segundo toque quita la respuesta. Un ítem
  `number` es un campo numérico (el horómetro del F.05). Los `item_fields` quedan plegados y se
  abren solos cuando la respuesta es un hallazgo (tono `bad`). Si la sección no es obligatoria, lo
  dice una vez arriba.
- **table.** Una tarjeta plegable por fila («Extintor 1», con su ubicación y sus hallazgos cuando
  está cerrada) y «+ Extintor» hasta `max_rows`. Las columnas con `group` van bajo su encabezado.
- **fields.** Áreas de texto.
- **Envío.** La UI revisa lo que revisa el API (obligatorios, fecha, números) y lleva al primer paso
  con faltantes. Lo que el API responda con 422 se muestra completo. El 201 lleva al detalle con
  `?registrada=1`, que confirma el consecutivo e invita a adjuntar fotos.
- **Salir.** Con algo diligenciado, el navegador pregunta antes de cerrar o recargar la pestaña.

## Detalle

Las respuestas se pintan con la `definition` de la versión de la inspección, no con la vigente.
Además:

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
