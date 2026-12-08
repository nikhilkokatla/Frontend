export interface Department {
  id: string;
  name: string;
  description: string | null;
  headUserId: string | null;
  headFullName: string | null;
  teamsCount: number;
  membersCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentRequest {
  name: string;
  description: string;
  headUserId: string | null;
}