export type SupportStatus = 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'WAITING_FOR_USER' | 'ESCALATED' | 'RESOLVED' | 'CLOSED';
export type SupportPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface CreateSupportRequest {
  subject: string;
  description: string;
  category: string;
  priority?: SupportPriority;
  affectedDepartmentId?: string;
  assetTag?: string;
}

export interface SupportRequestSummary {
  id: string;
  requestNumber: string;
  subject: string;
  category: string;
  status: SupportStatus;
  priority: SupportPriority;
  requester: { id: string; fullName: string; email: string };
  assignedAgent: { id: string; fullName: string; email: string } | null;
  affectedDepartmentId: string | null;
  affectedDepartmentName: string | null;
  slaDueAt: string | null;
  slaBreached: boolean;
  linkedTicketId: string | null;
  linkedTicketKey: string | null;
  commentsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SupportRequestDetail extends SupportRequestSummary {
  organizationId: string;
  description: string;
  assetTag: string | null;
  linkedTicket: { id: string; ticketKey: string; title: string; projectId: string; projectKey: string; status: string } | null;
  resolutionNotes: string | null;
  rootCauseCategory: string | null;
  comments: Array<{ id: string; authorId: string; authorFullName: string; authorEmail: string; body: string; internalNote: boolean; createdAt: string; updatedAt: string }>;
  firstRespondedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
}

export interface AddSupportCommentRequest { body: string; internalNote: boolean; }
export interface UpdateSupportStatusRequest { status: SupportStatus; note?: string; }
export interface AssignSupportAgentRequest { agentUserId: string | null; }
export interface ResolveSupportRequest { resolutionNotes: string; rootCauseCategory?: string; }
export interface SupportQueueMetrics {
  totalRequests: number;
  openRequests: number;
  inProgressRequests: number;
  waitingOnUserRequests: number;
  resolvedRequests: number;
  closedRequests: number;
  unassignedRequests: number;
  slaBreachedRequests: number;
  resolvedTodayCount: number;
  averageResolutionHours: number | null;
  requestsByCategory: Record<string, number>;
}