# Backend Gaps

The inspected backend exposes no endpoint for the following requested frontend capabilities:

- Platform dashboard API: there is no dedicated platform dashboard endpoint. The frontend dashboard composes counts and recent onboardings from `/platform/audit-summary`.
- Platform defaults read API: `PUT /platform/defaults` exists, but no GET endpoint exposes the current values, so the UI must not prefill or replace them with guessed values.
- Platform organization directory: no organization-list endpoint exists. The UI can show only recent onboardings returned by `/platform/audit-summary` and organizations created in the current session.
- Platform-wide audit log: no platform audit-log list endpoint exists; `/platform/audit-summary` provides summary/onboarding data, and `/audit-logs` is organization-scoped.
- Project visibility/type: `ProjectVisibility` and `ProjectType` exist, but `CreateProjectRequest` and `UpdateProjectRequest` do not expose these fields. PRJ-007 cannot be configured from the frontend until the DTO/API is extended.
- Ticket activity: `/tickets/{ticketId}/activity` is mapped, but `TicketCollaborationServiceImpl.getActivityStream` currently returns an empty list.
- IT Support comments/internal notes and general status updates: DTOs and service methods exist, but `ItSupportController` has no REST mappings for these operations.
- Invitation listing/resend discovery: resend requires an invitation ID, but there is no invitation-list endpoint to let the UI discover pending invitation IDs. Current invite service auto-accepts invitations and sends generated credentials by email.
- Self-profile editing: `/users/me` is GET-only. `PUT /users/{userId}` requires `ORG_MANAGE_USERS`; there is no dedicated self-profile update endpoint for ordinary users or Platform Admins.
- Ticket creator/subtasks: ticket detail responses include reporter and parent ticket but no explicit creator or child-subtask collection/endpoint.
- Temporary-password contract: auth responses use `mustResetPassword`, not `mustChangePassword`. Organization onboarding generates a random password, sets this flag, activates the admin, and emails the generated credentials. The frontend follows that behavior and does not submit/display a manually entered password.
- Organization Admin least privilege: `PermissionEvaluatorServiceImpl` grants every non-platform organization permission implicitly to `ORG_ADMIN`, and treats those organization permissions as project permissions. This includes ticket permissions and conflicts with BFRD BR-003/BR-016 and the requirement that project tickets require project membership/role. The frontend now hides/guards ticket workspaces by per-project permissions, but backend authorization must remove the implicit project/ticket grants for a complete security fix.
- Organization Admin dashboard: the backend defines an `OrgAdminDashboardResponse` DTO, but `DashboardController` exposes only `/dashboard/me` and `/dashboard/projects/{projectId}`. The current frontend uses the real personal dashboard; an organization KPI dashboard needs a controller endpoint.
- Microsoft 365/OAuth authentication: use email/password JWT only.
- Automatic JWT refresh: no refresh endpoint was found in `AuthController`.
- Global search.
- Notifications.
- Organization deletion or impersonation under Platform.
- Team deletion.
- Attachment download: no dedicated download endpoint was confirmed.
- Adding arbitrary users as watchers.
- Custom role creation/deletion.
- Backend audit export.
- Advanced drag-and-drop beyond supported status transitions.

Unsupported actions are deferred and must not be rendered as working controls. The backend remains the final authorization authority.

Additional verified constraint: no frontend role name is used to grant project permissions. The effective-permissions endpoint is authoritative for project and organization actions.
