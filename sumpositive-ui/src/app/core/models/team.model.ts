export interface TeamMember {
  userId: string;
  fullName: string;
  email: string;
  roleLabel: string;
  teamLead: boolean;
}

export interface Team {
  id: string;
  name: string;
  description: string | null;
  departmentId: string;
  departmentName: string;
  leadUserId: string | null;
  leadFullName: string | null;
  membersCount: number;
  members: TeamMember[];
  createdAt: string;
  updatedAt: string;
}

export interface TeamRequest {
  name: string;
  description: string;
  departmentId: string;
  leadUserId: string | null;
  initialMemberIds?: string[];
}

export interface AddTeamMemberRequest {
  userId: string;
  teamLead: boolean;
}