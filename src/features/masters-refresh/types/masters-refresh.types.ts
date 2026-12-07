/**
 * `/masters-refresh` (API #180): Clientes and Productos rebuilt in the DWH on demand, in the
 * background; the bell tells whoever launched it when it ends.
 */

export type MasterKey = "clientes" | "productos";

/**
 * `esperando`: Productos waits for Clientes to end. `en_cola`: the DWH has it behind another
 * sequence.
 */
export type RefreshStatus = "esperando" | "en_cola" | "corriendo" | "exitosa" | "fallida";

export type DwhState = "inactiva" | "en_cola" | "corriendo" | "exitosa" | "fallida";

export interface MastersRefreshPermissions {
  can_read: boolean;
  can_manage: boolean;
}

export interface MasterRefresh {
  id: string;
  master: string;
  master_label: string;
  status: RefreshStatus;
  requested_by: string;
  requested_at: string;
  launched_at: string | null;
  /** It joined a run of the same sequence already going in the DWH. */
  joined: boolean;
  started_at: string | null;
  data_ready_at: string | null;
  finished_at: string | null;
  duration_s: number | null;
  error: string | null;
  follow_up_jobs: string[];
}

/** The sequence as the DWH tells it; Spanish names, as the dwh-api sends them. */
export interface DwhSequence {
  estado: DwhState;
  /** extraccion | transformacion | publicacion | cierre */
  fase: string | null;
  detalle: string | null;
  solicitada_at: string | null;
  inicio: string | null;
  datos_listos: string | null;
  fin: string | null;
  duracion_s: number | null;
  codigo_salida: number | null;
  ultima_actualizacion_exitosa: string | null;
  duracion_tipica_s: number | null;
}

export interface MasterCard {
  key: MasterKey;
  label: string;
  description: string;
  sequence: string;
  typical_minutes: number;
  current: MasterRefresh | null;
  last: MasterRefresh | null;
  last_success: MasterRefresh | null;
  /** Null when the DWH did not answer; `dwh_error` says why. */
  dwh: DwhSequence | null;
  dwh_error: string | null;
  /** «clientes» on Productos while Clientes is going: launching it then leaves it waiting. */
  waits_for: string | null;
}

export interface MastersRefreshOverview {
  configured: boolean;
  enabled: boolean;
  /** The hour falls on a scheduled load; it does not block. */
  warning: string | null;
  masters: MasterCard[];
  history: MasterRefresh[];
}

export interface RunOutcome {
  master: string;
  refresh: MasterRefresh | null;
  /** Informative, not an error: «Ya hay una actualización en curso», «Se lanzará cuando termine Clientes». */
  message: string | null;
}

export interface RunResult {
  outcomes: RunOutcome[];
  warning: string | null;
}
