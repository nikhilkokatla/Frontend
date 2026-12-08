import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthStore } from './auth-store.service';

describe('AuthStore', () => {
  let auth: AuthStore;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);
    auth.setSession({
      accessToken: 'test-token',
      tokenType: 'Bearer',
      userId: 'platform-user',
      organizationId: 'platform-org',
      organizationName: 'Platform',
      email: 'platform@example.test',
      fullName: 'Platform Admin',
      orgRole: 'PLATFORM_ADMIN',
      permissions: [],
      mustResetPassword: false,
    });
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('preserves the login token and role when /me returns partial session data', () => {
    auth.restoreSessionFromApi().subscribe();

    http.expectOne('/api/v1/auth/me').flush({
      success: true,
      status: 200,
      message: 'OK',
      data: {
        userId: 'platform-user',
        organizationId: 'platform-org',
        organizationName: 'Platform',
        email: 'platform@example.test',
        fullName: 'Platform Admin',
        permissions: [],
        mustResetPassword: false,
      },
    });

    expect(auth.getToken()).toBe('test-token');
    expect(auth.session()?.accessToken).toBe('test-token');
    expect(auth.session()?.orgRole).toBe('PLATFORM_ADMIN');
  });
});