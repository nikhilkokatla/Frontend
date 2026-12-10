export interface ProjectAnalytics {
  metrics: {
    overdueTickets: number;
    unassignedTickets: number;
    completedStoryPoints: number;
    totalStoryPoints: number;
  };
  ticketsByStatus: Record<string, number>;
  ticketsByPriority: Record<string, number>;
  ticketsByType: Record<string, number>;
  memberWorkloads: { userId: string; fullName: string; openTicketsCount: number; inProgressTicketsCount: number; resolvedTicketsCount: number }[];
  recentTickets: { id: string; ticketKey: string; title: string }[];
}
