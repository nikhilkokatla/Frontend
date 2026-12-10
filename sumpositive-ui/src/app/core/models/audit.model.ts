export interface AuditLog {
  id: string;
  organizationId: string;
  entityType: string;
  entityId: string;
  entityKey: string | null;
  action: string;
  summary: string;
  actor: { id: string; fullName: string; email: string } | null;
  ipAddress: string | null;
  userAgent: string | null;
  oldValues: Record<string, unknown>;
  newValues: Record<string, unknown>;
  createdAt: string;
}
