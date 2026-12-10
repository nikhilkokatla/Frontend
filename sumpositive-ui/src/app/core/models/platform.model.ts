export interface RecentOrganizationOnboarding {
  organizationId: string;
  organizationName: string;
  primaryDomain: string;
  onboardedBy: string;
  onboardedAt: string;
}

export interface PlatformAuditSummary {
  totalOrganizations: number;
  activeOrganizations: number;
  totalPlatformUsers: number;
  activeTemplatesCount: number;
  recentOnboardings: RecentOrganizationOnboarding[];
}

export interface PlatformDefaults {
  defaultTicketPrefix: string;
  defaultSupportPrefix: string;
  defaultMaxAttachmentMb: number;
  defaultSupportSlaHours: number;
  defaultTimezone: string;
}
