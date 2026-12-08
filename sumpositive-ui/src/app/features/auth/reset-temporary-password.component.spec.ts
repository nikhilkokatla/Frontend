import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthStore } from '../../core/services/auth-store.service';
import { PermissionStore } from '../../core/services/permission-store.service';
import { ResetTemporaryPasswordComponent } from './reset-temporary-password.component';

describe('ResetTemporaryPasswordComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ResetTemporaryPasswordComponent],
      providers: [
        provideRouter([]),
        { provide: AuthStore, useValue: {} },
        { provide: PermissionStore, useValue: {} },
      ],
    }).compileComponents();
  });

  function createComponent(): ResetTemporaryPasswordComponent {
    return TestBed.createComponent(ResetTemporaryPasswordComponent).componentInstance;
  }

  it('requires all password fields', () => {
    const component = createComponent();
    expect(component.form.invalid).toBe(true);
    expect(component.form.controls.currentPassword.hasError('required')).toBe(true);
    expect(component.form.controls.newPassword.hasError('required')).toBe(true);
    expect(component.form.controls.confirmPassword.hasError('required')).toBe(true);
  });

  it('rejects a weak new password', () => {
    const component = createComponent();
    component.form.setValue({ currentPassword: 'Temporary1!', newPassword: 'Password1', confirmPassword: 'Password1' });
    expect(component.form.controls.newPassword.hasError('pattern')).toBe(true);
    expect(component.form.invalid).toBe(true);
  });

  it('rejects reusing the temporary password', () => {
    const component = createComponent();
    component.form.setValue({ currentPassword: 'Temporary1!', newPassword: 'Temporary1!', confirmPassword: 'Temporary1!' });
    expect(component.form.hasError('sameAsTemporaryPassword')).toBe(true);
    expect(component.form.invalid).toBe(true);
  });

  it('rejects mismatched confirmation and accepts a valid password pair', () => {
    const component = createComponent();
    component.form.setValue({ currentPassword: 'Temporary1!', newPassword: 'NewPassword2!', confirmPassword: 'Different3!' });
    expect(component.form.hasError('passwordMismatch')).toBe(true);
    expect(component.form.invalid).toBe(true);

    component.form.setValue({ currentPassword: 'Temporary1!', newPassword: 'NewPassword2!', confirmPassword: 'NewPassword2!' });
    expect(component.form.valid).toBe(true);
  });
});