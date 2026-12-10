import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { PasswordComponent } from './password.component';

describe('PasswordComponent', () => {
  function createPage(mode: PasswordComponent['mode'], token: string | null = null) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { mode }, queryParamMap: { get: () => token } } } },
      ],
    });
    const fixture = TestBed.createComponent(PasswordComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('sends reset instructions from the form and lets the user retry after an API error', () => {
    const fixture = createPage('forgot');
    const http = TestBed.inject(HttpTestingController);
    const page: HTMLElement = fixture.nativeElement;
    const button = page.querySelector('button')!;
    const email = page.querySelector('input')!;
    const url = '/api/v1/auth/forgot-password';

    email.value = 'invalid';
    email.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(button.disabled).toBe(true);
    button.click();
    http.expectNone(url);

    email.value = 'user@example.test';
    email.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(button.disabled).toBe(false);
    button.click();
    fixture.detectChanges();
    expect(button.disabled).toBe(true);

    const request = http.expectOne({ method: 'POST', url });
    expect(request.request.body).toEqual({ email: 'user@example.test' });
    request.flush({ message: 'Try again later.' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Try again later.');
    expect(button.disabled).toBe(false);

    button.click();
    http.expectOne({ method: 'POST', url }).flush({ data: { message: 'Reset instructions have been issued.' } });
    fixture.detectChanges();
    expect(page.querySelector('[role="status"]')?.textContent).toContain('Reset instructions have been issued.');
    expect(page.querySelector('[role="alert"]')).toBeNull();
    http.verify();
  });

  it('accepts a reset token and new password in reset mode', () => {
    const { form } = createPage('reset', 'reset-token').componentInstance;
    expect(form.invalid).toBe(true);
    form.controls.newPassword.setValue('NewPassword1!');
    expect(form.valid).toBe(true);
  });

  it('requires the current and new passwords in change mode', () => {
    const { form } = createPage('change').componentInstance;
    form.controls.newPassword.setValue('NewPassword1!');
    expect(form.invalid).toBe(true);
    form.controls.currentPassword.setValue('OldPassword1!');
    expect(form.valid).toBe(true);
  });
});
