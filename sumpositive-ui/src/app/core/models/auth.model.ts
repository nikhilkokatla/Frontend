export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  userId: string;
  organizationId: string;
  organizationName: string;
  email: string;
  fullName: string;
  orgRole: string;
  permissions: string[];
  mustResetPassword: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ForgotPasswordRequest { email: string; }
export interface ForgotPasswordResponse { message: string; devResetToken?: string | null; }
export interface ResetPasswordRequest { token: string; newPassword: string; }
export interface ChangePasswordRequest { currentPassword: string; newPassword: string; }
export interface AcceptInvitationRequest { token: string; fullName: string; password?: string; jobTitle?: string; }
