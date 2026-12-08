import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { AuthStore } from '../services/auth-store.service';
import { PermissionStore } from '../services/permission-store.service';
import { TicketService } from '../services/api-services';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  return auth.restoreSessionFromApi().pipe(
    map(({ data: session }) => {
      if (session.mustResetPassword) return router.createUrlTree(['/reset-temporary-password']);
      const isPlatformAdmin = session.orgRole === 'PLATFORM_ADMIN';
      const platformRoutes = ['/platform/dashboard', '/platform/organizations', '/platform/audit', '/change-password', '/profile'];
      return isPlatformAdmin && !platformRoutes.some(path => state.url.split('?')[0].startsWith(path))
        ? router.createUrlTree(['/platform/organizations'])
        : true;
    }),
    catchError(() => of(router.createUrlTree(['/login'])))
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
    catchError(() => of(router.createUrlTree(['/login'])))
  );
};

export const platformAdminGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const session = auth.session();
  if (!session?.userId) return router.createUrlTree(['/login']);
  return permissions.ensureLoaded(session.userId).pipe(
    map(effective => effective.platformSuperAdmin || session.orgRole === 'PLATFORM_ADMIN'
      ? true
      : router.createUrlTree(['/access-denied'])),
    catchError(() => of(router.createUrlTree(['/access-denied'])))
  );
};

export const effectivePermissionGuard = (permission: string): CanActivateFn => () => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const userId = auth.session()?.userId;
  if (!userId) return router.createUrlTree(['/login']);
  return permissions.ensureLoaded(userId).pipe(
    map(effective => effective.organizationPermissions.includes(permission)
      || (permission === 'PROJECT_VIEW' && effective.organizationPermissions.includes('ORG_CREATE_PROJECT'))
      || Object.values(effective.projectRoles).some(project => project.effectiveProjectPermissions.includes(permission))
      ? true
      : router.createUrlTree(['/access-denied'])),
    catchError(() => of(router.createUrlTree(['/access-denied'])))
  );
};

export const organizationPermissionGuard = (permission: string): CanActivateFn => () => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const userId = auth.session()?.userId;
  if (!userId) return router.createUrlTree(['/login']);
  return permissions.ensureLoaded(userId).pipe(
    map(effective => effective.organizationPermissions.includes(permission)
      ? true
      : router.createUrlTree(['/access-denied'])),
    catchError(() => of(router.createUrlTree(['/access-denied'])))
  );
};

export const supportAccessGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const userId = auth.session()?.userId;
  if (!userId) return router.createUrlTree(['/login']);
  return permissions.ensureLoaded(userId).pipe(
    map(effective => effective.organizationPermissions.includes('SUPPORT_SUBMIT_REQUEST')
      || effective.organizationPermissions.includes('SUPPORT_WORK_QUEUE')
      ? true
      : router.createUrlTree(['/access-denied'])),
    catchError(() => of(router.createUrlTree(['/access-denied'])))
  );
};

export const ticketWorkspaceGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const userId = auth.session()?.userId;
  if (!userId) return router.createUrlTree(['/login']);
  return permissions.ensureLoaded(userId).pipe(
    map(effective => Object.values(effective.projectRoles).some(project => project.effectiveProjectPermissions.includes('TICKET_VIEW'))
      ? true
      : router.createUrlTree(['/access-denied'])),
    catchError(() => of(router.createUrlTree(['/access-denied'])))
  );
};

export const ticketCreateGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const userId = auth.session()?.userId;
  if (!userId) return router.createUrlTree(['/login']);
  return permissions.ensureLoaded(userId).pipe(
    map(effective => Object.values(effective.projectRoles).some(project => project.effectiveProjectPermissions.includes('TICKET_CREATE'))
      ? true
      : router.createUrlTree(['/access-denied'])),
    catchError(() => of(router.createUrlTree(['/access-denied'])))
  );
};

export const projectPermissionGuard = (permission: string): CanActivateFn => route => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const projectId = route.paramMap.get('projectId');
  const userId = auth.session()?.userId;
  if (!userId) return router.createUrlTree(['/login']);
  if (!projectId) return router.createUrlTree(['/access-denied']);
  return permissions.ensureLoaded(userId).pipe(
    map(effective => effective.projectRoles[projectId]?.effectiveProjectPermissions.includes(permission)
      || (permission === 'PROJECT_VIEW' && effective.organizationPermissions.includes('ORG_CREATE_PROJECT'))
      ? true
      : router.createUrlTree(['/access-denied'])),
    catchError(() => of(router.createUrlTree(['/access-denied'])))
  );
};

export const ticketPermissionGuard = (permission: string): CanActivateFn => route => {
  const auth = inject(AuthStore);
  const permissions = inject(PermissionStore);
  const tickets = inject(TicketService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  const userId = auth.session()?.userId;
  const ticketId = route.paramMap.get('ticketId');
  if (!userId || !ticketId) return router.createUrlTree(['/access-denied']);
  return tickets.getTicket(ticketId).pipe(
    switchMap(response => permissions.ensureLoaded(userId).pipe(
      map(effective => effective.projectRoles[response.data.projectId]?.effectiveProjectPermissions.includes(permission)
        ? true
        : router.createUrlTree(['/access-denied']))
    )),
    catchError(() => of(router.createUrlTree(['/access-denied'])))
  );
};

export const permissionGuard = (requiredPermissions: string[]): CanActivateFn => () => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return router.createUrlTree(['/login']);
  if (requiredPermissions.length === 0) return true;
  return requiredPermissions.some(permission => auth.hasPermission(permission))
    || router.createUrlTree(['/access-denied']);
};
