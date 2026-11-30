/**
 * Training routes as the API returns them (`/areas/{slug}/training/*`, see
 * docs/rutas-formacion.md). The owner area builds them; the people of the
 * audience areas follow them at /induccion.
 */

export interface TrainingPermissions {
  can_read: boolean;
  can_manage: boolean;
}

export interface AreaRef {
  slug: string;
  name: string;
}

/** Every area with its roles: the audience and section pickers. */
export interface TrainingOptions {
  areas: (AreaRef & { roles: { id: string; name: string }[] })[];
}

export interface RouteAdmin {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  /** The area that edits it and whose repository its steps point to. */
  owner_area: AreaRef;
  published: boolean;
  audience: AreaRef[];
  section_count: number;
  step_count: number;
  /** People assigned one by one, on top of the audience areas. */
  assignee_count: number;
  updated_at: string;
}

/** Someone the route was assigned to directly: they see every section. */
export interface Assignee {
  user_id: string;
  name: string;
  email: string;
  /** Email of whoever assigned it. */
  assigned_by: string;
  assigned_at: string;
}

/** A platform user, as the assignee search returns them. */
export interface TrainingPerson {
  id: string;
  display_name: string | null;
  email: string | null;
}

export type StepKind = "documento" | "enlace";

export interface QuizQuestion {
  id?: string;
  text: string;
  options: string[];
  correct_index: number;
}

export interface StepAdmin {
  id: string;
  position: number;
  kind: StepKind;
  title: string;
  description: string | null;
  document: { id: string; name: string; extension: string } | null;
  url: string | null;
  /** Null without a quiz. */
  passing_score: number | null;
  questions: QuizQuestion[];
  /** People who confirmed it; a step with attendance can no longer be deleted. */
  attendance_count: number;
}

export interface SectionRole {
  id: string;
  name: string;
  area_slug: string;
  area_name: string;
}

export interface SectionAdmin {
  id: string;
  title: string;
  position: number;
  for_everyone: boolean;
  roles: SectionRole[];
  steps: StepAdmin[];
}

export interface RouteAdminDetail extends RouteAdmin {
  sections: SectionAdmin[];
}

export interface RouteInput {
  title: string;
  description: string | null;
  audience_area_slugs: string[];
}

/** Only the global scope picks the owner; inside an area it is that area. */
export interface NewRouteInput extends RouteInput {
  owner_area_slug: string;
}

export interface SectionInput {
  title: string;
  for_everyone: boolean;
  role_ids: string[];
}

export interface StepInput {
  kind: StepKind;
  title: string;
  description: string | null;
  document_id: string | null;
  url: string | null;
}

export interface QuizInput {
  passing_score: number | null;
  questions: Omit<QuizQuestion, "id">[];
}

export interface ReportCell {
  step_id: string;
  /** False when the person's role does not see the step's section. */
  assigned: boolean;
  attended_at: string | null;
  best_score: number | null;
  passed: boolean;
  attempts: number;
}

export interface ReportPerson {
  user_id: string;
  name: string;
  email: string;
  /** Empty when the person only has the route by direct assignment. */
  area_name: string;
  role_name: string | null;
  assigned_directly: boolean;
  hire_date: string | null;
  completed_steps: number;
  total_steps: number;
  cells: ReportCell[];
}

export interface RouteReport {
  steps: { id: string; title: string; section_title: string; has_quiz: boolean }[];
  people: ReportPerson[];
}
