export interface OrganizationCreationRequest {
  organizationName: string;
  primaryDomain: string;
  description: string;
  adminFullName: string;
  adminEmail: string;
}

export interface OrganizationSettings {
  timezone: string;
  dateFormat: string;
  ticketPrefix: string;
  supportPrefix: string;
  defaultPriority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  maxAttachmentMb: number;
  reopenResolvedOnReply: boolean;
  m365SsoEnabled: boolean;
  notifyOnTicketAssigned: boolean;
  notifyOnStatusChanged: boolean;
  notifyOnCommentAndMention: boolean;
  dailySummaryEmailEnabled: boolean;
}

export interface OrganizationDetail {
  id: string;
  name: string;
  primaryDomain: string;
  description: string;
  logoUrl: string | null;
  active: boolean;
  settings: OrganizationSettings | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateOrganizationRequest {
  name: string;
  description: string;
  logoUrl: string;
}

export interface UpdateOrganizationSettingsRequest extends OrganizationSettings {}