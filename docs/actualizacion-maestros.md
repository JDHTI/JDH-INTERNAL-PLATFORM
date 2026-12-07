# Actualización de maestros

`/{area}/actualizacion-maestros`, en Maestros generales. Lo pidió Daniel el 2026-12-07. Va con el API #180 (`/api/v1/masters-refresh`). El módulo es `actualizacion-maestros` y está encendido por defecto en BI.

Lanza a pedido la actualización en el DWH de **Clientes** (unos 15 min) y **Productos** (unos 6 min). Corre en segundo plano y, al terminar, la campana le avisa a quien la lanzó, con un enlace a esta página. Mientras corre, el portal sigue mostrando los datos anteriores. Solo se lanza a mano.

## Pantalla (`features/masters-refresh`)

- **Permisos:** `GET /permissions` da `can_read` y `can_manage`. Sin `can_manage`, el panel se ve sin botones.
- **Avisos arriba:**
  - DWH sin configurar (`configured: false`) o proceso apagado (`enabled: false`): no se puede lanzar nada.
  - `warning` en amarillo cuando la hora coincide con una carga programada. Es solo un aviso y no bloquea.
- **Una tarjeta por maestro:**
  - última actualización exitosa (`dwh.ultima_actualizacion_exitosa`, o la de `last_success`);
  - duración típica (`dwh.duracion_tipica_s`, o `typical_minutes`);
  - estado: el de `current`, con la fase del DWH mientras corre; si no hay `current`, el de `last`;
  - quién la lanzó, y si se unió a una corrida que ya iba en el DWH;
  - el último error, si falló;
  - `dwh_error`, si el DWH no respondió.
  - Botón «Actualizar {maestro}», deshabilitado mientras ese maestro tiene una actualización en curso.
- **«Actualizar ambos»:** solo cuando ninguno está en curso.
  - La API corre Clientes antes que Productos y deja a Productos esperando: la UI no encola nada.
  - Si Clientes ya corre, la tarjeta de Productos (`waits_for`) avisa que, si se lanza, espera a que termine.
- **Resultado del lanzamiento:** cada `outcome` sale como notificación. `message` es informativo («Ya hay una actualización en curso», «Se lanzará cuando termine Clientes»), no un error. El 409 (proceso apagado) y el 503 (DWH sin configurar o sin respuesta) salen como error.
- **Historial:** las últimas 20, con maestro, quién, cuándo, estado, duración y error.
- **Refresco:** mientras algún maestro tiene `current`, el panel vuelve a pedir el estado cada 15 s.
