export interface PermissionCatalogItem {
  id: string;
  code: string;
  name: string;
  description: string;
  module: string;
}

export interface RoleEntry {
  roleId: string;
  roleCode: string;
  roleName: string;
  description: string;
  systemDefault: boolean;
  grantedPermissionCodes: string[];
}

export interface RoleMatrix {
  organizationId: string;
  availablePermissions: PermissionCatalogItem[];
  roles: RoleEntry[];
}

export interface EffectivePermissions {
  userId: string;
  fullName: string;
  email: string;
  organizationId: string;
  platformSuperAdmin: boolean;
  organizationRole: string | null;
  organizationPermissions: string[];
  projectRoles: Record<string, {
    projectId: string;
    projectKey: string;
    projectName: string;
    projectRole: string;
    roleId?: string | null;
    effectiveProjectPermissions: string[];
  }>;
}