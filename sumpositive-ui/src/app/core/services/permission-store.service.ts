import { Injectable, computed, signal } from '@angular/core';
import { Observable, map, of, switchMap, tap, throwError } from 'rxjs';
import { EffectivePermissions } from '../models/access-control.model';
import { AccessControlService } from './api-services';
import { AuthStore } from './auth-store.service';

const ACTIVE_PROJECT_KEY = 'sumpositive_active_project_id';

export interface ActiveProjectContext {
  userId: string;
  organizationId: string;
  projectId: string;
  projectName: string;
  projectKey: string;
  assignedRoleId: string | null;
  assignedRoleCode: string;
  effectiveProjectPermissions: string[];
}

@Injectable({ providedIn: 'root' })
export class PermissionStore {
  private readonly loaded = signal<EffectivePermissions | null>(null);
  private activationSequence = 0;
  readonly activeProject = signal<ActiveProjectContext | null>(null);
  readonly effective = computed(() => {
    const effective = this.loaded();
    const session = this.auth.session();
    return effective && session && effective.userId === session.userId && effective.organizationId === session.organizationId
      ? effective : null;
  });
  readonly platformSuperAdmin = computed(() => this.effective()?.platformSuperAdmin ?? false);
  readonly organizationPermissions = computed(() => this.platformSuperAdmin() ? [] : this.effective()?.organizationPermissions ?? []);
  readonly projectRoles = computed(() => this.platformSuperAdmin() ? {} : this.effective()?.projectRoles ?? {});

  constructor(private access: AccessControlService, private auth: AuthStore) {}

  ensureLoaded(): Observable<EffectivePermissions> {
    const cached = this.effective();
    if (cached) return of(cached);
    const session = this.auth.session();
    if (!session?.userId || !session.organizationId) {
      return throwError(() => new Error('An authenticated organization session is required.'));
    }
    return this.access.getEffectivePermissions(session.userId).pipe(
      map(({ data }) => {
        const current = this.auth.session();
        if (!data || data.userId !== session.userId || data.organizationId !== session.organizationId ||
            current?.userId !== session.userId || current.organizationId !== session.organizationId) {
          throw new Error('Effective permissions do not match the authenticated organization and user.');
        }
        return data;
      }),
      tap(data => this.loaded.set(data)),
    );
  }

  clear(): void { this.loaded.set(null); this.activeProject.set(null); }

  clearActiveProject(): void {
    this.activeProject.set(null);
    localStorage.removeItem(ACTIVE_PROJECT_KEY);
  }

  reload(): Observable<EffectivePermissions> {
    this.clear();
    return this.ensureLoaded();
  }

  activateProject(projectId: string): Observable<ActiveProjectContext> {
    const activationId = ++this.activationSequence;
    const requestId = this.auth.session()?.userId;
    const organizationId = this.auth.session()?.organizationId;
    if (!requestId || !organizationId || !projectId) {
      return throwError(() => new Error('An authenticated project membership is required.'));
    }
    this.activeProject.set(null);
    return this.reload().pipe(
      switchMap(permissions => this.resolveProject(projectId, permissions, requestId, organizationId, activationId)),
    );
  }

  restoreActiveProject(): Observable<ActiveProjectContext | null> {
    const restoreId = ++this.activationSequence;
    const requestedProjectId = localStorage.getItem(ACTIVE_PROJECT_KEY);
    return this.ensureLoaded().pipe(
      switchMap(permissions => {
        if (restoreId !== this.activationSequence) return of(null);
        const fallbackId = Object.keys(permissions.projectRoles)[0];
        const projectId = requestedProjectId && permissions.projectRoles[requestedProjectId]
          ? requestedProjectId
          : fallbackId;
        if (!projectId) {
          this.activeProject.set(null);
          localStorage.removeItem(ACTIVE_PROJECT_KEY);
          return of(null);
        }
        const session = this.auth.session();
        if (!session?.userId || !session.organizationId) return of(null);
        this.activeProject.set(null);
        return this.resolveProject(projectId, permissions, session.userId, session.organizationId, restoreId);
      }),
    );
  }

  private resolveProject(
    projectId: string,
    permissions: EffectivePermissions,
    userId: string,
    organizationId: string,
    activationId: number,
  ): Observable<ActiveProjectContext> {
    const membership = permissions.projectRoles[projectId];
    if (!membership || membership.projectId !== projectId) {
      return throwError(() => new Error('You are not a member of this project.'));
    }
    return this.access.getEffectivePermissions(userId, projectId).pipe(
      map(({ data }) => {
        const current = this.auth.session();
        const assignedProject = data?.projectRoles?.[projectId];
        if (!data || data.userId !== userId || data.organizationId !== organizationId ||
            current?.userId !== userId || current.organizationId !== organizationId ||
            assignedProject?.projectId !== projectId || assignedProject.projectRole !== membership.projectRole ||
            !Array.isArray(assignedProject.effectiveProjectPermissions)) {
          throw new Error('The project membership could not be validated. Refresh your project assignments and try again.');
        }
        if (activationId !== this.activationSequence) {
          throw new Error('A newer project selection is being applied.');
        }
        const context: ActiveProjectContext = {
          userId,
          organizationId,
          projectId,
          projectName: assignedProject.projectName,
          projectKey: assignedProject.projectKey,
          assignedRoleId: assignedProject.roleId ?? null,
          assignedRoleCode: assignedProject.projectRole,
          effectiveProjectPermissions: [...assignedProject.effectiveProjectPermissions],
        };
        this.activeProject.set(context);
        localStorage.setItem(ACTIVE_PROJECT_KEY, projectId);
        return context;
      }),
    );
  }

  canCreateProject(): boolean {
    return !this.platformSuperAdmin() && this.hasOrganizationPermission('ORG_CREATE_PROJECT');
  }

  canAccessProjects(): boolean {
    return this.canCreateProject() || this.hasAnyProjectPermission('PROJECT_VIEW');
  }

  canAccessSupport(): boolean {
    return this.hasOrganizationPermission('SUPPORT_SUBMIT_REQUEST') || this.hasOrganizationPermission('SUPPORT_WORK_QUEUE');
  }

  hasOrganizationPermission(permission: string): boolean {
    return !this.activeProject() && this.organizationPermissions().includes(permission);
  }

  hasPlatformPermission(permission: string): boolean {
    return this.platformSuperAdmin() && (this.effective()?.organizationPermissions.includes(permission) ?? false);
  }

  hasProjectPermission(projectId: string, permission: string): boolean {
    const active = this.activeProject();
    if (active?.projectId === projectId) {
      return active.effectiveProjectPermissions.includes(permission);
    }
    const project = this.projectRoles()[projectId];
    return project?.projectId === projectId && project.effectiveProjectPermissions.includes(permission);
  }

  hasAnyProjectPermission(permission: string): boolean {
    return Object.keys(this.projectRoles()).some(id => this.hasProjectPermission(id, permission));
  }

  projectSettingsAllowed(projectId: string): boolean {
    return this.hasProjectPermission(projectId, 'PROJECT_EDIT_SETTINGS');
  }

  hasAdministrationAccess(): boolean {
    if (this.platformSuperAdmin()) return true;
    if (this.activeProject()) return false;
    return this.organizationPermissions().some(permission =>
      permission === 'ORG_EDIT_SETTINGS' ||
      permission === 'ORG_MANAGE_USERS' ||
      permission === 'ORG_MANAGE_TEAMS' ||
      permission === 'ORG_MANAGE_ROLES' ||
      permission === 'ORG_VIEW_AUDIT_LOG'
    );
  }
}
