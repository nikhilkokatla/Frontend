# API Integration Matrix

## Developer workspace status

- Effective permissions are loaded from `/access-control/users/{userId}/effective-permissions` and control navigation, project tabs, create/edit/status/comment/attachment actions.
- My Work is backed by `/dashboard/me`, with authorized focus tickets and support requests.
- Ticket activity uses `/tickets/{ticketId}/activity`; the backend currently returns an empty list.
- Projects use `/projects` and `/dashboard/projects/{projectId}`; project tickets use `/tickets?projectId=...`.
- Ticket detail/comments/attachments/activity use their corresponding ticket collaboration endpoints.
- IT Support creation uses `POST /it-support/requests`.


The Angular services correspond to the inspected backend controllers. Every endpoint is represented in `src/app/core/services/api-services.ts` or `auth-store.service.ts`.

| Controller | Endpoints | Frontend service | Screen status |
|---|---|---|---|
| AuthController | login, me, forgot-password, reset-password, change-password | `AuthStore` | Implemented |
| PlatformController | organizations, templates, template detail, defaults, audit-summary | `PlatformService` | Organization onboarding, dashboard summary, and template browser implemented; no organization list or defaults-read endpoint |
| DashboardController | me, projects/{projectId} | `DashboardService` | My work implemented; project overview typed |
| OrganizationController | organization get/patch/settings | `OrganizationService` | Organization profile/settings screen implemented |
| UserController | me, stats, users directory/detail/update/status | `UserService` | User directory, profile, role/status management implemented |
| InvitationController | create/accept/decline/resend | `InvitationService` | Create/accept/decline implemented; resend has no invitation-list discovery screen |
| RoleController | roles, org-role permissions, assignments, effective permissions | `AccessControlService` | Role matrix and organization-role assignment implemented; project member roles use ProjectMemberController |
| DepartmentController | list/detail/create/update/delete | `DepartmentService` | Department list/detail/CRUD implemented |
| TeamController | list/detail/create/update/member add/remove | `TeamService` | Team list/detail/CRUD/member management implemented |
| ProjectController | list/detail/create/update/archive/restore | `ProjectService` | Project list/detail/create/settings/archive/restore implemented |
| ProjectMemberController | list/add/role/remove | `ProjectMemberService` | Project members tab supports add/role/remove |
| TicketController | list/detail/key/create/update/status/assign/delete | `TicketService` | Ticket list/create/detail/edit/assignment/transitions/delete implemented |
| TicketCollaborationController | comments, attachments, watch, activity | `TicketCollaborationService` | Comments/attachments/watch implemented; activity returns empty backend data |
| ItSupportController | stats, requests, create, assign, resolve, close, escalate | `ItSupportService` | Request list/create/detail/assign/resolve/close/escalate implemented; comments/status mappings absent |
| AuditController | logs, log detail, entity activity | `AuditService` | Audit list implemented; detail typed |
