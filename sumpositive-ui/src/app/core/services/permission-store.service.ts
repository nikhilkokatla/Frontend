import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api.model';

export interface EffectivePermissionsResponse {
  userId: string;
  fullName: string;
  email: string;
  organizationId: string;
  platformSuperAdmin: boolean;
  organizationRole: string;
  organizationPermissions: string[];
  projectRoles: Record<string, {
    projectId: string;
    projectKey: string;
    projectName: string;
    projectRole: string;
    effectiveProjectPermissions: string[];
  }>;
}

@Injectable({ providedIn: 'root' })
export class PermissionStore {
  readonly effective = signal<EffectivePermissionsResponse | null>(null);
  readonly organizationPermissions = computed(() => this.effective()?.organizationPermissions ?? []);
  readonly projectRoles = computed(() => this.effective()?.projectRoles ?? {});
  readonly platformSuperAdmin = computed(() => this.effective()?.platformSuperAdmin ?? false);

  constructor(private http: HttpClient) {}

  load(userId: string): Observable<ApiResponse<EffectivePermissionsResponse>> {
    return this.http.get<ApiResponse<EffectivePermissionsResponse>>(
      `${environment.apiUrl}/access-control/users/${encodeURIComponent(userId)}/effective-permissions`
    ).pipe(tap(response => this.effective.set(response.data)));
  }

  ensureLoaded(userId: string): Observable<EffectivePermissionsResponse> {
    const cached = this.effective();
    if (cached?.userId === userId) return of(cached);
    return this.load(userId).pipe(map(response => response.data));
  }

  clear(): void { this.effective.set(null); }

  hasOrganizationPermission(permission: string): boolean {
    return this.organizationPermissions().includes(permission);
  }

  hasProjectPermission(projectId: string, permission: string): boolean {
    const project = this.projectRoles()[projectId];
    return project?.effectiveProjectPermissions.includes(permission) ?? false;
  }

  hasAnyProjectPermission(permission: string): boolean {
    return Object.values(this.projectRoles()).some(project =>
      project.effectiveProjectPermissions.includes(permission)
    );
  }

  projectSettingsAllowed(projectId: string): boolean {
    return this.hasProjectPermission(projectId, 'PROJECT_EDIT_SETTINGS');
  }

  hasAdministrationAccess(): boolean {
    if (this.platformSuperAdmin()) return true;
    return this.organizationPermissions().some(permission =>
      permission === 'ORG_EDIT_SETTINGS' ||
      permission === 'ORG_MANAGE_USERS' ||
      permission === 'ORG_MANAGE_TEAMS' ||
      permission === 'ORG_MANAGE_ROLES' ||
      permission === 'ORG_VIEW_AUDIT_LOG'
    );
  }
}
