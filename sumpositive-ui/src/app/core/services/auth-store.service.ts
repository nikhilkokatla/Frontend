import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api.model';
import { AuthResponse, LoginRequest, ForgotPasswordRequest, ForgotPasswordResponse, ResetPasswordRequest, ChangePasswordRequest } from '../models/auth.model';

const TOKEN_KEY = 'sumpositive_access_token';
const SESSION_KEY = 'sumpositive_session';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  readonly session = signal<AuthResponse | null>(this.restoreSession());
  readonly isAuthenticated = computed(() => !!this.session()?.accessToken);
  readonly orgRole = computed(() => this.session()?.orgRole ?? '');
  readonly permissions = computed(() => this.session()?.permissions ?? []);
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  constructor(private http: HttpClient) {}

  login(request: LoginRequest): Observable<ApiResponse<AuthResponse>> {
    return this.http.post<ApiResponse<AuthResponse>>(`${this.baseUrl}/login`, request).pipe(
      tap(response => this.setSession(response.data)),
    );
  }

  restoreSessionFromApi(): Observable<ApiResponse<AuthResponse>> {
    return this.http.get<ApiResponse<AuthResponse>>(`${this.baseUrl}/me`).pipe(
      tap(response => {
        const currentSession = this.session();
        const refreshedSession = response.data;
        this.setSession({
          ...currentSession,
          ...refreshedSession,
          accessToken: refreshedSession.accessToken || currentSession?.accessToken || '',
          tokenType: refreshedSession.tokenType || currentSession?.tokenType || 'Bearer',
        });
      }),
    );
  }

  forgotPassword(request: ForgotPasswordRequest): Observable<ApiResponse<ForgotPasswordResponse>> {
    return this.http.post<ApiResponse<ForgotPasswordResponse>>(`${this.baseUrl}/forgot-password`, request);
  }

  resetPassword(request: ResetPasswordRequest): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(`${this.baseUrl}/reset-password`, request);
  }

  changePassword(request: ChangePasswordRequest): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(`${this.baseUrl}/change-password`, request);
  }

  setSession(session: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, session.accessToken);
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this.session.set(session);
  }

  clearSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);
    this.session.set(null);
  }

  getToken(): string | null { return localStorage.getItem(TOKEN_KEY); }
  hasPermission(permission: string): boolean { return this.permissions().includes(permission); }

  private restoreSession(): AuthResponse | null {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw) as AuthResponse; } catch { return null; }
  }
}
