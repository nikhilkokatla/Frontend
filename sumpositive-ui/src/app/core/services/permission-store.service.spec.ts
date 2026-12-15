import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { vi } from 'vitest';
import { EffectivePermissions } from '../models/access-control.model';
import { AccessControlService } from './api-services';
import { AuthStore } from './auth-store.service';
import { PermissionStore } from './permission-store.service';

describe('PermissionStore project context', () => {
  let permissions: PermissionStore;
  let auth: AuthStore;
  let access: { getEffectivePermissions: ReturnType<typeof vi.fn> };

  const allPermissions: EffectivePermissions = {
    userId: 'user',
    fullName: 'Test User',
    email: 'user@example.test',
    organizationId: 'org',
    platformSuperAdmin: false,
    organizationRole: 'MEMBER',
    organizationPermissions: ['ORG_MANAGE_USERS'],
    projectRoles: {
      alpha: {
        projectId: 'alpha', projectKey: 'ALPHA', projectName: 'Alpha', projectRole: 'PROJECT_ADMIN',
        effectiveProjectPermissions: ['PROJECT_VIEW', 'PROJECT_EDIT_SETTINGS', 'PROJECT_MANAGE_MEMBERS'],
      },
      beta: {
        projectId: 'beta', projectKey: 'BETA', projectName: 'Beta', projectRole: 'DEVELOPER',
        effectiveProjectPermissions: ['PROJECT_VIEW', 'TICKET_VIEW', 'TICKET_CREATE'],
      },
    },
  };

  beforeEach(() => {
    localStorage.clear();
    access = {
      getEffectivePermissions: vi.fn((_userId: string, projectId?: string) => {
        const data = projectId
          ? { ...allPermissions, projectRoles: { [projectId]: allPermissions.projectRoles[projectId] } }
          : allPermissions;
        return of({ data });
      }),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        { provide: AccessControlService, useValue: access },
      ],
    });
    auth = TestBed.inject(AuthStore);
    auth.setSession({
      userId: 'user', organizationId: 'org', organizationName: 'Organization', fullName: 'Test User',
      email: 'user@example.test', orgRole: 'MEMBER', permissions: [], accessToken: 'token', tokenType: 'Bearer',
      mustResetPassword: false,
    });
    permissions = TestBed.inject(PermissionStore);
  });

  afterEach(() => {
    permissions.clearActiveProject();
    auth.clearSession();
    localStorage.clear();
  });

  it('uses only the selected project effective permissions while preserving other project scopes', async () => {
    const active = await firstValueFrom(permissions.activateProject('beta'));

    expect(active.assignedRoleCode).toBe('DEVELOPER');
    expect(active.effectiveProjectPermissions).toEqual(['PROJECT_VIEW', 'TICKET_VIEW', 'TICKET_CREATE']);
    expect(permissions.hasProjectPermission('beta', 'TICKET_CREATE')).toBe(true);
    expect(permissions.hasProjectPermission('beta', 'PROJECT_EDIT_SETTINGS')).toBe(false);
    expect(permissions.hasProjectPermission('alpha', 'PROJECT_EDIT_SETTINGS')).toBe(true);
    expect(permissions.hasOrganizationPermission('ORG_MANAGE_USERS')).toBe(false);
    expect(permissions.hasAdministrationAccess()).toBe(false);
    permissions.clearActiveProject();
    expect(permissions.hasOrganizationPermission('ORG_MANAGE_USERS')).toBe(true);
    expect(permissions.hasAdministrationAccess()).toBe(true);
    expect(access.getEffectivePermissions).toHaveBeenLastCalledWith('user', 'beta');
  });

  it('rejects project IDs that are not in the backend membership response', async () => {
    await expect(firstValueFrom(permissions.activateProject('outside-org'))).rejects.toThrow('not a member');
    expect(permissions.activeProject()).toBeNull();
    expect(access.getEffectivePermissions).toHaveBeenCalledTimes(1);
  });
});