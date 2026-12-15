import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { AuthStore } from '../services/auth-store.service';
import { PermissionStore } from '../services/permission-store.service';
import { ItSupportService, TicketService } from '../services/api-services';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  return auth.restoreSessionFromApi().pipe(
    switchMap(({ data: session }) => {
      if (session.mustResetPassword) return of(router.createUrlTree(['/reset-temporary-password']));
      return permissions.reload().pipe(
        map(() => true),
        catchError(() => of(true)),
      );
    }),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};

export const temporaryPasswordGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  return auth.restoreSessionFromApi().pipe(
    map(({ data: session }) => session.mustResetPassword
      ? true
      : router.createUrlTree([session.orgRole === 'PLATFORM_ADMIN' ? '/platform/organizations' : '/my-work'])),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};

function authorize(check: (permissions: PermissionStore) => boolean): ReturnType<CanActivateFn> {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const denied = router.createUrlTree(['/access-denied']);
  return permissions.ensureLoaded().pipe(
    map(() => check(permissions) || denied),
    catchError(() => of(denied)),
  );
}

export const platformAdminGuard: CanActivateFn = () => authorize(store => store.platformSuperAdmin());
export const platformPermissionGuard = (...required: string[]): CanActivateFn =>
  () => authorize(store => required.some(permission => store.hasPlatformPermission(permission)));
export const projectsGuard: CanActivateFn = () => authorize(store => store.canAccessProjects());
export const projectCreateGuard: CanActivateFn = () => authorize(store => store.canCreateProject());
export const supportAccessGuard: CanActivateFn = () => authorize(store => store.canAccessSupport());
export const ticketWorkspaceGuard: CanActivateFn = () => authorize(store => store.hasAnyProjectPermission('TICKET_VIEW'));

export const organizationPermissionGuard = (...required: string[]): CanActivateFn =>
  () => authorize(store => required.some(permission => store.hasOrganizationPermission(permission)));

export const ticketCreateGuard: CanActivateFn = route => {
  const projectId = route.queryParamMap.get('projectId');
  return authorize(store => projectId === null
    ? store.hasAnyProjectPermission('TICKET_CREATE')
    : store.hasProjectPermission(projectId, 'TICKET_CREATE'));
};

export const projectPermissionGuard = (...required: string[]): CanActivateFn => route => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const router = inject(Router);
  const projectId = route.paramMap.get('projectId');
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const denied = router.createUrlTree(['/access-denied']);
  return permissions.ensureLoaded().pipe(
    map(() => {
      if (projectId && required.every(permission => permissions.hasProjectPermission(projectId, permission))) return true;
      const currentProject = projectId ? permissions.projectRoles()[projectId] : undefined;
      const fallback = currentProject && permissions.hasProjectPermission(projectId!, 'PROJECT_VIEW')
        ? currentProject
        : Object.values(permissions.projectRoles()).find(project => permissions.hasProjectPermission(project.projectId, 'PROJECT_VIEW'));
      return fallback ? router.createUrlTree(['/projects', fallback.projectId]) : denied;
    }),
    catchError(() => of(denied)),
  );
};

export const ticketPermissionGuard = (permission: string): CanActivateFn => route => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const tickets = inject(TicketService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const denied = router.createUrlTree(['/access-denied']);
  const ticketId = route.paramMap.get('ticketId');
  if (!ticketId) return denied;
  return permissions.ensureLoaded().pipe(
    switchMap(() => permissions.hasAnyProjectPermission(permission)
      ? tickets.getTicket(ticketId).pipe(map(({ data }) =>
        (permissions.hasProjectPermission(data.projectId, 'TICKET_VIEW') &&
          permissions.hasProjectPermission(data.projectId, permission)) || denied))
      : of(denied)),
    catchError(() => of(denied)),
  );
};

export const supportRequestGuard: CanActivateFn = route => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const support = inject(ItSupportService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const denied = router.createUrlTree(['/access-denied']);
  const requestId = route.paramMap.get('requestId');
  if (!requestId) return denied;
  return permissions.ensureLoaded().pipe(
    switchMap(() => permissions.canAccessSupport()
      ? support.getRequest(requestId).pipe(map(() => true))
      : of(denied)),
    catchError(() => of(denied)),
  );
};
