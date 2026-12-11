export interface AuditLog {
  id: string;
  organizationId: string;
  projectId?: string | null;
  entityType: string;
  entityId: string;
  entityKey: string | null;
  action: string;
  summary: string;
  actor: { id: string; fullName: string; email: string; role?: string | null } | null;
  ipAddress: string | null;
  userAgent: string | null;
  oldValues: Record<string, unknown>;
  newValues: Record<string, unknown>;
  createdAt: string;
}
