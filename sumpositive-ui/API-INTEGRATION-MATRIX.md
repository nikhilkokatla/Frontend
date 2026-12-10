# API Integration Matrix

## Developer workspace status

- Effective permissions are loaded from `/access-control/users/{userId}/effective-permissions` and control navigation, project tabs, create/edit/status/comment/attachment actions.
- My Work is backed by `/dashboard/me`, with authorized focus tickets and support requests.
- Ticket activity uses `/tickets/{ticketId}/activity`, which serves recorded audit events.
- Projects use `/projects` and `/dashboard/projects/{projectId}`; project tickets use `/tickets?projectId=...`.
- Ticket detail/comments/attachments/activity use their corresponding ticket collaboration endpoints.
- IT Support creation uses `POST /it-support/requests`.


The Angular services correspond to the inspected backend controllers. Every endpoint is represented in `src/app/core/services/api-services.ts` or `auth-store.service.ts`.

| Controller | Endpoints | Frontend service | Screen status |
|---|---|---|---|
| AuthController | login, me, forgot-password, reset-password, change-password | `AuthStore` | Implemented |
| PlatformController | organizations, templates, template detail, defaults read/update, audit-summary | `PlatformService` | Organization onboarding, audit summary, template browsing, and editing loaded defaults |
| DashboardController | me, projects/{projectId} | `DashboardService` | My Work and project analytics |
| OrganizationController | organization get/patch/settings | `OrganizationService` | Organization profile/settings screen implemented |
| UserController | me, stats, users directory/detail/update/status | `UserService` | User directory, profile, role/status management implemented |
| InvitationController | create/accept/decline/resendable lookup/resend | `InvitationService` | User detail can resend credentials for an eligible invitation before the user's first password change |
| RoleController | roles, org-role permissions, assignments, effective permissions | `AccessControlService` | Role matrix and organization-role assignment implemented; project member roles use ProjectMemberController |
| DepartmentController | list/detail/create/update/delete | `DepartmentService` | Department list/detail/CRUD implemented |
| TeamController | list/detail/create/update/member add/remove | `TeamService` | Team list, detail, create, edit, and member management |
| ProjectController | list/detail/create/update/archive/restore | `ProjectService` | Project list/detail/create/settings/archive/restore implemented |
| ProjectMemberController | list/add/role/remove | `ProjectMemberService` | Project members tab supports add/role/remove |
| TicketController | list/detail/key/create/update/status/assign/delete | `TicketService` | Ticket list, lookup by key, creation, editing, assignment, transitions, and deletion |
| TicketCollaborationController | comments, attachments, watch, activity | `TicketCollaborationService` | Comment list and editing, attachment upload/removal, watch, and recorded activity |
| ItSupportController | stats, requests, create, comment, status, assign, resolve, close, escalate | `ItSupportService` | Queue metrics, public comments, permission-controlled internal notes, and request lifecycle actions |
| AuditController | logs, log detail, entity activity | `AuditService` | Organization audit filters, pagination and detail, plus project, ticket, and support activity |
