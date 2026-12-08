export type TicketType = 'EPIC' | 'STORY' | 'TASK' | 'SUBTASK' | 'BUG' | 'TECHNICAL_TASK';
export type TicketStatus = 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface TicketUserBrief { id: string; fullName: string; email: string; }
export interface TicketSummary {
  id: string;
  ticketKey: string;
  projectId: string;
  projectKey: string;
  projectName: string;
  type: TicketType;
  title: string;
  status: TicketStatus;
  priority: TicketPriority;
  assignee: TicketUserBrief | null;
  reporter: TicketUserBrief | null;
  storyPoints: number | null;
  dueDate: string | null;
  labels: string[];
  commentsCount: number;
  attachmentsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TicketDetail extends TicketSummary {
  description: string | null;
  parentTicket: { id: string; ticketKey: string; title: string; status: TicketStatus } | null;
  watchedByCurrentUser: boolean;
  watchersCount: number;
  comments: Array<{ id: string; authorId: string; authorFullName: string; authorEmail: string; body: string; internalNote: boolean; edited: boolean; createdAt: string; updatedAt: string }>;
  attachments: Array<{ id: string; fileName: string; contentType: string; fileSizeBytes: number; storageUrl: string; uploadedById: string; uploadedByFullName: string; createdAt: string }>;
  activities: Array<{ id: string; actorId: string; actorFullName: string; actionType: string; fieldName: string; oldValue: string; newValue: string; createdAt: string }>;
  resolvedAt: string | null;
  closedAt: string | null;
}

export interface CreateTicketRequest {
  projectId: string;
  type: TicketType;
  title: string;
  description?: string;
  priority?: TicketPriority;
  assigneeUserId?: string;
  parentTicketId?: string;
  storyPoints?: number;
  dueDate?: string;
  labels?: string[];
}

export interface UpdateTicketRequest extends Omit<CreateTicketRequest, 'projectId'> { priority: TicketPriority; }
export interface AssignTicketRequest { assigneeUserId: string | null; }
export interface ChangeTicketStatusRequest { status: TicketStatus; comment?: string; }
export interface AddTicketCommentRequest { body: string; internalNote?: boolean; }
export interface UpdateTicketCommentRequest { body: string; }
export interface TicketActivity { id: string; ticketId?: string; actorId: string; actorFullName: string; actionType: string; fieldName: string; oldValue: string; newValue: string; createdAt: string; }