# Gestión comercial: presupuesto comercial y maestro de vendedores

La sección «Gestión comercial» se agregó el 2026-11-26. Las reglas de cada cifra, el cierre y la copia de ventas están en el API (`docs/presupuesto-comercial.md`, JDH-INTERNAL-PLATFORM-API #138). Aquí se explica cómo lo muestra la UI.

- **Código:** `src/features/commercial-budget/`.
- **Rutas:** `/{área}/presupuesto-comercial` y `/{área}/maestro-vendedores`, cada una con su `requireModule`.

## Presupuesto comercial

1. **Permisos** (`GET /commercial-budget/permissions`).
   - Sin `can_read`, o con `scope = none`, la pantalla explica por qué y no pide nada más.
   - El API filtra los vendedores por el alcance de cada persona:
     - BI, los directores y los líderes ven todo;
     - un coordinador ve su equipo;
     - un vendedor se ve a sí mismo.
2. **Mes.** La lista sale de `GET /periods` y abre en el mes en curso (`is_current`). Los filtros se conservan al cambiar de mes.
3. **Avisos.**
   - **Mes cerrado:** «Mes cerrado por X el Y: la asignación de clientes y equipos quedó congelada».
   - **Mes en curso:** se recalcula con el vendedor que cada cliente tiene hoy.
   - **`missing_months`:** meses de la ventana cuyas ventas aún no se copiaron del DWH, así que salen en cero.
4. **Un solo bloque de cifras,** tomadas de `totals` y filtradas:
   - venta del mes;
   - cumplimiento;
   - margen contra presupuesto, en puntos;
   - clientes contra presupuesto;
   - presupuesto de recaudo;
   - % de variación contra el año anterior.
5. **Filtros.**
   - Regional, unidad, equipo y vendedor, de varios valores cada uno.
   - Una búsqueda que espera una pausa al escribir.
   - «Limpiar filtros».
6. **Tabla.**
   - **Agrupación:** regional → equipo → vendedor, con subtotales que se pueden contraer. El total de la compañía va al pie.
     - El subtotal de cada regional sale de `groups.regional`.
     - El de cada equipo sale de `team_groups`, que trae uno por (regional, equipo). No sale de `groups.team`, porque ese suma el mismo nombre de equipo en todas las regionales.
   - **Columnas:** el mismo mes del año anterior, el promedio de los tres meses anteriores y el mes (venta, margen y clientes de cada uno); después el presupuesto (venta, % de margen, # de clientes y recaudo), la variación contra el año anterior y el cumplimiento.
   - **Vendedor:** la columna queda fija al desplazarse hacia los lados. «Sin vendedor asignado» se muestra, pero nunca es editable.
7. **Edición** (`can_manage` y mes abierto).
   - Cada celda del presupuesto se guarda al salir de ella o con Enter; Escape devuelve el valor guardado.
   - Vacía, borra el campo.
   - Envía solo ese campo, con la `version` leída. Después el mes se vuelve a leer: un 409 (mes cerrado o presupuesto cambiado por otra persona) trae los valores vigentes.
   - El margen se escribe en puntos (18 o 18,5) y viaja como fracción.
   - Mientras carga otro mes u otro filtro, la tabla anterior queda atenuada y sin edición.
8. **Historial.** El reloj de cada vendedor abre sus cambios del mes: antes y después de cada campo, el origen (manual o archivo), la nota, quién y cuándo.
9. **Acciones.**
   - **«Sincronizar ventas»** (`can_manage`). Corre en segundo plano desde el API #139, porque dentro de la petición tardaba 46 s y el proxy corta a los 30 s.
     - **Cola:** `POST /sync` la encola (202). Un 409, porque ya hay una en curso o el worker está apagado, muestra el motivo.
     - **Estado:** el botón dice «En cola» o «Sincronizando…» y `GET /sync` se vuelve a leer cada 5 s mientras dure.
     - **Al terminar:** cuando termina una, iniciada aquí o automática, se vuelven a leer los meses y la tabla. La iniciada desde el botón avisa «Ventas sincronizadas: N meses» o el error.
     - **Junto al botón:** la última sincronización terminada, con la fecha y quién la corrió («automática» si fue `dwh`, `scheduled` o `startup`). Si falló, su error queda a la vista. Quien solo consulta ve la fecha sin el botón.
   - **Menú «Excel»:**
     - el mes con los filtros (`/export`);
     - la plantilla del mes;
     - «Cargar presupuesto» (`can_manage` y mes abierto): primero simula y después aplica, con una nota opcional.
   - **«Cerrar mes»:** solo un mes terminado y abierto.
   - **«Reabrir»:** un mes cerrado.
   - Cerrar y reabrir son de `can_close` y piden confirmación. Desde el API #237, cerrar también responde 422 si falta el detalle de ventas de alguno de los meses de sus cortes, y 409 si las ventas se estaban copiando. El aviso muestra el mensaje del API y se queda hasta cerrarlo.

## Maestro de vendedores

Se trajo de la plataforma de proveedores (`maestro-vendedores-card.tsx`).

1. **Estado** (`GET /vendor-master/status`).
   - Sin `can_read`, la pantalla explica por qué.
   - Con `configured = false`, dice «La carga no está configurada»; la plantilla se puede bajar igual.
2. **Pestañas** (API #145, 2026-11-27): «Carga» y «Equipos».
   - **Plantilla:** «Descargar plantilla con el maestro actual» (`GET /template`) baja vendedores, coordinadores y directores de hoy, con el EQUIPO como lista del maestro de equipos y la CLASE como fórmula. «Plantilla vacía» (`?empty=true`) trae solo los encabezados y las listas.
   - **Simular** (`POST /preview`, sin escribir nada):
     - los conteos;
     - las filas rechazadas, en rojo;
     - los cambios por campo, como «antes → después»;
     - los equipos nuevos, vaciados y con otro número de vendedores;
     - los vendedores con ventas que el archivo deja fuera;
     - los coordinadores cuyo vínculo se rompe;
     - las advertencias.
   - **Bloqueo:** una fila con un equipo fuera del maestro (su motivo dice «maestro de equipos») bloquea la carga. «Cargar al DWH» se habilita solo después de simular ese mismo archivo sin filas así.
   - **Equipos** (`/teams`):
     - la tabla tiene nombre, clase, origen (DWH o «Nueva») y vendedores activos;
     - un interruptor decide si la plantilla ofrece el equipo;
     - con `can_manage` se edita la clase en la celda (`PATCH`) y se crean equipos con «Nuevo equipo» (`POST`, 409 si ya existe).
     - **Escritura en el DWH** (API #146, `writes_teams` en `/status`).
       - **Con escritura:** crear un equipo o cambiarle la clase se guarda al instante en `externo.equipo`, y el equipo nuevo sale como «DWH». Los vendedores y reportes lo ven después de la siguiente actualización del DWH.
       - **Sin escritura (o antes del #146):** el cambio espera en la plataforma a la siguiente carga, y el equipo sale como «Plataforma».
       - **Apagar:** solo lo quita de la plantilla; nunca se borra del DWH.
       - **Errores:** un 409 dice «Ese equipo ya está en el maestro». Un 503 dice «No se pudo guardar en el DWH; intenta de nuevo en un momento. No se guardó ningún cambio», y el diálogo queda abierto con lo escrito.
3. **Carga** (`can_manage`).
   - Se elige un .xlsx de hasta 10 MB y se confirma: «Escribe directamente en el DWH; los vendedores que no vengan en el archivo no cambian».
   - La respuesta de dwh-platform se muestra tal cual:
     - los conteos;
     - el estado de la publicación (`transformacion`);
     - la tabla de filas rechazadas;
     - las advertencias.
   - Los errores 400 (archivo rechazado) y 503 (sin configurar o sin respuesta) muestran su motivo.
4. **Cargas anteriores** (`GET /uploads`): fecha, archivo y tamaño, estado, filas rechazadas, advertencias y quién. El archivo no se guarda porque trae datos personales.
