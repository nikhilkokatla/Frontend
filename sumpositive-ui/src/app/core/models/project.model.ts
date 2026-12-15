export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
export type ProjectRole = 'PROJECT_ADMIN' | 'PROJECT_MANAGER' | 'SCRUM_MASTER' | 'PRODUCT_OWNER' | 'BUSINESS_ANALYST' | 'TECHNICAL_LEAD' | 'DEVELOPER' | 'QA_ENGINEER' | 'DEVOPS_ENGINEER' | 'RELEASE_MANAGER' | 'UI_UX_DESIGNER' | 'TECHNICAL_REVIEWER' | 'VIEWER' | 'STAKEHOLDER';

export interface ProjectTemplate {
  id: string;
  templateCode: string;
  name: string;
  description: string;
  projectType: 'SOFTWARE_DEVELOPMENT' | 'INTERNAL_OPERATIONS' | 'GENERAL';
  active: boolean;
  defaultRoles: ProjectRole[];
  supportedTicketTypes: string[];
  defaultWorkflowStatuses: string[];
}

export interface ProjectCard {
  id: string;
  name: string;
  projectKey: string;
  description: string | null;
  status: ProjectStatus;
  defaultPriority: TicketPriority;
  departmentId: string | null;
  departmentName: string | null;
  leadUserId: string;
  leadFullName: string;
  currentUserRole: ProjectRole | null;
  membersCount: number;
  openTicketsCount: number;
  totalTicketsCount: number;
  startDate: string | null;
  targetEndDate: string | null;
  updatedAt: string;
}

export interface ProjectMember {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  orgRole?: string | null;
  jobTitle: string | null;
  departmentName: string | null;
  userStatus: string;
  projectRole: ProjectRole;
  projectLead: boolean;
  assignedAt: string;
}

export interface ProjectMemberRequest { userId: string; projectRole: ProjectRole; }
export interface UpdateProjectMemberRoleRequest { projectRole: ProjectRole; }

export interface CreateProjectRequest {
  name: string;
  projectKey: string;
  description?: string;
  departmentId?: string;
  templateId?: string;
  leadUserId: string;
  defaultPriority: TicketPriority;
  startDate?: string;
  targetEndDate?: string;
  initialMembers?: ProjectMemberRequest[];
}

export interface UpdateProjectRequest {
  name: string;
  description?: string;
  departmentId?: string;
  leadUserId: string;
  defaultPriority: TicketPriority;
  startDate?: string;
  targetEndDate?: string;
}

export interface ProjectDetail extends ProjectCard {
  organizationId: string;
  templateId: string | null;
  templateName: string | null;
  leadEmail: string | null;
  ticketSequenceCounter: number;
  ticketMetrics: { totalTickets: number; openTickets: number; inProgressTickets: number; resolvedTickets: number; closedTickets: number };
  members: ProjectMember[];
  createdBy: string;
  createdAt: string;
}