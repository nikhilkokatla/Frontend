export type OrganizationRole = 'PLATFORM_ADMIN' | 'ORG_ADMIN' | 'IT_SUPPORT_ADMIN' | 'IT_SUPPORT_AGENT' | 'PROJECT_MANAGER' | 'TEAM_MEMBER';
export type UserStatus = 'INVITED' | 'ACTIVE' | 'DEACTIVATED';

export interface UserSummary {
  id: string;
  fullName: string;
  email: string;
  jobTitle: string | null;
  departmentId: string | null;
  departmentName: string | null;
  orgRole: OrganizationRole | null;
  status: UserStatus;
  lastLoginAt: string | null;
}

export interface UserDetail extends UserSummary {
  organizationId: string;
  organizationName: string;
  phoneNumber: string | null;
  teams: Array<{ teamId: string; teamName: string; teamLead: boolean }>;
  projects: Array<{ projectId: string; projectKey: string; projectName: string; projectRole: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface UserDirectoryStats {
  activeUsers: number;
  pendingInvites: number;
  deactivatedUsers: number;
  orgAdmins: number;
}

export interface InviteUserRequest {
  fullName: string;
  email: string;
  orgRole: OrganizationRole;
  departmentId?: string;
  jobTitle?: string;
}

export interface UpdateUserProfileRequest {
  fullName: string;
  departmentId?: string | null;
  jobTitle?: string;
  phoneNumber?: string;
}

export interface ChangeUserStatusRequest {
  status: UserStatus;
  reason?: string;
}