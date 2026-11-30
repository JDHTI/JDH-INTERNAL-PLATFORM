# Rutas de formación

Each person follows a training route for their area, ordered by their role in that area. It comes after the SIG, which everyone reads first. Attendance and every evaluation attempt are recorded.

- **Learners** see their route at `/induccion` in the general view (`src/intranet/modules/induccion`).
- **The owner area builds and follows up** in the workspace module «Rutas de formación», at `/[area]/formacion` (`src/features/training`). The API module key is `rutas-formacion`.
- **Whoever is in charge of training manages every area's routes** in «Gestión de formación», at `/[area]/gestion-formacion`.
  - It uses the same editor, with the `global` scope in `src/features/training/lib/scope.ts`.
  - The API module key is `gestion-formacion`. It starts on in TI only, and an admin can switch it on elsewhere, for example in Gestión Humana.
  - Creating a route there asks for its owner area.
  - The step's document search goes through the route, so the person in charge needs no access to each area's document manager.
- **The API owns everything:** routes, attendance, attempts and grading (`app/modules/training` in internal-platform-api). The CMS is not involved.

## How it fits together

- **Stage 1 is the general route** (`is_general`). It has three `sig` steps, one per SIG module: Cultura, Gestión, and SST y cumplimiento. The migration seeds it, nobody edits it, and everyone has it.
- **Stage 2 is the area routes.** They stay locked until the general route is complete.
- **A route is not an area.**
  - It has an **owner area**, the one that edits it.
  - Its **audience** can span several areas. «Comercial y Call Center», for example, covers `comercial` and `call-center`.
  - It is split into **sections** (tramos): «Políticas del área», «Almacenamiento», «Distribución»…
- **Who sees a section:**
  - Everyone in the audience, when it is `for_everyone`.
  - Otherwise, only the people whose **area role** is listed for it. These are the roles from `/ti/administracion/areas`: «Auxiliar logístico», «Analista de compras», «Ejecutivo comercial»…
  - A person's role in each area comes from their membership (`area_members`). Assigning someone to an area with a role is what switches their route on.
  - The area's responsible person who is not also a member with a role gets no route.
  - A route that gives the person no visible step does not appear at `/induccion` at all.
- **A route can also be assigned to a person directly**, from the route's «Personas asignadas» tab.
  - This is how someone follows routes outside their area, such as Comercial and Logística together, or how a QA user gets all of them.
  - A directly assigned person sees **every section**, since they have no role in the route's areas to filter by. If they also have the route through their area, the direct assignment wins.
  - An unpublished route stays hidden even when assigned.
  - Removing the assignment keeps their attendance and attempts.
- **A step points to what already exists:**
  - a document in the owner area's repository (Documentos module, S3), never a copy;
  - a link;
  - for the general route only, a SIG module.
- **Steps unlock in order inside a route.** A step is complete when the person has confirmed attendance and, if the step has a quiz, passed it.
- **The quiz is multiple choice with a passing score (0–100).**
  - The API grades it and keeps every attempt.
  - The correct answer never leaves the API.
  - The quiz opens once attendance is confirmed. Attempts are unlimited.
- **Platform admins and moderators preview without locks.** Their records are kept like anyone else's.

## Setting up a route

1. In `/ti/administracion/areas`, create the roles in each area («Analista de compras» in `abastecimiento`, for instance) and assign the people with their role.
2. In the owner area, open «Rutas de formación». The migration leaves the three routes from the matrix as unpublished shells with their sections.
3. Add the audience areas, give each section its roles (or mark it «Para todos»), and add the steps from the area's repository. Add a quiz where the step needs one.
4. Optionally, assign the route to people outside its areas in «Personas asignadas».
5. Publish. The «Reporte» tab shows attendance and evaluation for each person and step, and downloads as CSV.

## API contract

Base `/api/v1`. Fields are snake_case, dates are ISO 8601 with time zone, and ids are UUIDs.

### Learner (session only)

`GET /training/me`

```jsonc
{
  "preview": false,                  // admin/moderator: nothing is locked for them
  "general": RouteProgress | null,   // null only if the seed is missing
  "routes": [RouteProgress]          // published routes assigned to the person, ordered by title
}
// RouteProgress
{
  "id": "…", "slug": "abastecimiento-logistica", "title": "…", "description": "…" | null,
  "owner_area": { "slug": "abastecimiento", "name": "Abastecimiento" },
  "assigned_directly": false,        // true: assigned to the person, every section shown
  "locked": false,                   // area routes: true until the general route is complete
  "total_steps": 8, "completed_steps": 3,
  "sections": [{ "id": "…", "title": "…", "steps": [StepSummary] }]  // only the sections the person sees, empty ones left out
}
// StepSummary
{
  "id": "…", "kind": "documento" | "enlace" | "sig", "title": "…", "description": "…" | null,
  "status": "locked" | "available" | "attended" | "completed",
  "has_quiz": true, "passing_score": 80 | null,
  "attended_at": "…" | null, "completed_at": "…" | null, "best_score": 90 | null
}
```

`attended` means attendance is confirmed and the quiz is still pending. A step without a quiz goes straight from `available` to `completed`.

`GET /training/steps/{id}`

- **404:** the step is not assigned to the person, or its route is unpublished.
- **409:** it is `locked`, with body `{ "detail": "…" }`.

```jsonc
{
  ...StepSummary,
  "route": { "id": "…", "slug": "…", "title": "…" },
  "section": { "id": "…", "title": "…" },
  "document": { "id": "…", "name": "…", "extension": "pdf", "size_bytes": 1234 } | null,  // kind=documento
  "url": "https://…" | null,                                                           // kind=enlace
  "sig_modulo": "cultura" | "gestion" | "sst-cumplimiento" | null,                      // kind=sig
  "questions": [{ "id": "…", "text": "…", "options": ["…", "…"] }],                    // [] without a quiz or before attendance
  "attempts": [{ "id": "…", "score": 60, "passed": false, "correct_count": 3, "total": 5, "created_at": "…" }],  // newest first
  "previous_step_id": "…" | null, "next_step_id": "…" | null                           // inside the route, among the steps the person sees
}
```

`POST /training/steps/{id}/attendance` returns the updated `StepSummary`.
- It is idempotent: the first `attended_at` is kept.
- 404 and 409 behave as in the detail.

`POST /training/steps/{id}/attempts`, body `{ "answers": [0, 2, 1] }` (one option index per question, in question order):
- Returns `{ "id", "score", "passed", "correct_count", "total", "created_at" }`.
- **409:** no attendance yet, or the step is locked.
- **422:** the number of answers does not match the number of questions, or an index is out of range.

`GET /training/steps/{id}/download-url` (kind=documento) returns `{ "url", "filename", "expires_in" }`.
- It uses the same signed link as `/documents/{id}/download-url`.
- The `documentos` permission is skipped: having the step assigned and unlocked is enough.

### Management (`rutas-formacion` on the owner area)

- **Module:** catalog key `rutas-formacion`, on in every area, not locked.
- **Reading** needs `read`; **writing and the report** need `manage`. As in every module, the area's leader and its responsible person have `manage`.
- **Prefix:** `/areas/{slug}/training`. A route that belongs to another area answers 404.
- **The general route** never appears here and cannot be edited.

| Method and path | Body | Returns |
|---|---|---|
| `GET /permissions` | | `{ can_read, can_manage }` |
| `GET /options` | | `{ areas: [{ slug, name, roles: [{ id, name }] }] }`: every area with its roles, for the audience and section pickers |
| `GET /routes` | | `[RouteAdmin]` |
| `POST /routes` | `{ title, description?, audience_area_slugs: [] }` | `RouteAdminDetail` (unpublished; the owner area joins the audience) |
| `GET /routes/{id}` | | `RouteAdminDetail` |
| `PATCH /routes/{id}` | `{ title?, description?, audience_area_slugs?, published? }` | `RouteAdminDetail` |
| `DELETE /routes/{id}` | | 204. 409 if it already has attendance: unpublish it instead |
| `POST /routes/{id}/sections` | `{ title, for_everyone, role_ids: [] }` | `RouteAdminDetail` |
| `PATCH /sections/{id}` | `{ title?, for_everyone?, role_ids? }` | `RouteAdminDetail` |
| `DELETE /sections/{id}` | | `RouteAdminDetail`. 409 if one of its steps has attendance |
| `PUT /routes/{id}/sections/order` | `{ ids: [] }` | `RouteAdminDetail` |
| `POST /sections/{id}/steps` | `{ kind: "documento"\|"enlace", title, description?, document_id?, url? }` | `RouteAdminDetail` |
| `PATCH /steps/{id}` | same fields, all optional | `RouteAdminDetail` |
| `DELETE /steps/{id}` | | `RouteAdminDetail`. 409 if it has attendance |
| `PUT /sections/{id}/steps/order` | `{ ids: [] }` | `RouteAdminDetail` |
| `PUT /steps/{id}/quiz` | `{ passing_score: 0–100 \| null, questions: [{ text, options: [2–6], correct_index }] }` | `RouteAdminDetail`. Replaces the whole quiz; `null` with `[]` removes it. Earlier attempts are kept |
| `GET /routes/{id}/assignees` | | `[{ user_id, name, email, assigned_by, assigned_at }]`, by name |
| `POST /routes/{id}/assignees` | `{ user_ids: [] }` | The whole list. 201; assigning someone twice is not an error |
| `DELETE /routes/{id}/assignees/{user_id}` | | 204. Their records stay |
| `GET /people?q=` | | `[{ id, display_name, email }]`: up to 20 active platform users, by name or email |
| `GET /routes/{id}/report` | `?format=csv` returns `text/csv` | `RouteReport` |

Validation rules:
- **`role_ids`** must belong to areas in the route's audience. Taking an area out of the audience drops its roles from every section.
- **`document_id`** must be a document of the owner area. The FK uses `ON DELETE RESTRICT`, so the Documentos module answers 409 when someone tries to delete a document that a route uses.
- **`url`** is http(s) only.

#### Global management (`gestion-formacion`)

`/training/admin/*` takes the same endpoints as `/areas/{slug}/training/*`, without the owner-area restriction, and answers the same shapes:
- `read` lets the person see every route and report; `manage` lets them edit and assign.
- `POST /training/admin/routes` also takes `owner_area_slug`.

Both prefixes have `GET /routes/{id}/documents?q=&page=&size=`. It searches the route owner's repository without the `documentos` permission and answers like `/documents/search`.

```jsonc
// RouteAdmin (also carries "owner_area": { slug, name })
{ "id", "slug", "title", "description", "published", "audience": [{ "slug", "name" }],
  "section_count", "step_count", "assignee_count", "updated_at" }
// RouteAdminDetail
{ ...RouteAdmin,
  "sections": [{ "id", "title", "position", "for_everyone",
    "roles": [{ "id", "name", "area_slug", "area_name" }],
    "steps": [{ "id", "position", "kind", "title", "description",
      "document": { "id", "name", "extension" } | null, "url": null,
      "passing_score": null, "questions": [{ "id", "text", "options", "correct_index" }],
      "attendance_count": 0 }] }] }
// RouteReport
{ "steps": [{ "id", "title", "section_title", "has_quiz" }],
  "people": [{ "user_id", "name", "email", "area_name", "role_name", "assigned_directly": false, "hire_date": "2026-11-02" | null,
    "completed_steps", "total_steps",
    "cells": [{ "step_id", "assigned": true, "attended_at": null, "best_score": null, "passed": false, "attempts": 0 }] }] }
```

The report has one row per active member of the audience areas, including people whose route has no step assigned to them yet, plus every directly assigned person.
- Someone in two audience areas still gets one row, with `area_name` and `role_name` joined by commas.
- A person who only has the route by direct assignment comes with `area_name` `""` and `role_name` null, and every cell has `assigned: true`.
- The CSV has an «Asignación» column: `área`, `directa` or `área y directa`.
- `passed` is true when any attempt passed, and always false on steps without a quiz.
- `hire_date` comes from the directory, so the list can be narrowed to new hires.
- The CSV is UTF-8 with BOM and uses `;` as separator. It has one row per assigned step and attempt; a step without attempts takes one row.

Creating a route, section or step, and posting an attempt, answer 201. Deleting a route answers 204, and everything else 200. FastAPI's own validation errors come back as 422 with `detail` as a list; the service's 404, 409 and 422 send `detail` as text.

## Deployment

API first, UI second. Until the API has the module, `/training/me` answers 404: `/induccion` shows «No pudimos cargar tu ruta» and the workspace module stays hidden, because `my_modules` does not list it.
