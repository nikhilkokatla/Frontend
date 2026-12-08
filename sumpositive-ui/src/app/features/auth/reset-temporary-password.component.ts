import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthStore } from '../../core/services/auth-store.service';
import { PermissionStore } from '../../core/services/permission-store.service';

const passwordPolicy = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,100}$/;

const passwordPairValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const currentPassword = control.get('currentPassword')?.value;
  const newPassword = control.get('newPassword')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  const errors: ValidationErrors = {};
  if (newPassword && currentPassword === newPassword) errors['sameAsTemporaryPassword'] = true;
  if (confirmPassword && newPassword !== confirmPassword) errors['passwordMismatch'] = true;
  return Object.keys(errors).length ? errors : null;
};

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <main class="reset-page">
      <section class="reset-panel" aria-labelledby="reset-heading">
        <header class="brand"><span class="mark">S+</span><span class="brand-name">SumPositive</span><span class="brand-divider"></span><span class="brand-product">Ticketing Tool</span></header>
        <div class="reset-content">
          <div class="eyebrow">Account security</div>
          <h1 id="reset-heading">Change your temporary password</h1>
          <p class="intro">For security purposes, you must change your temporary password before accessing your organization dashboard.</p>

          @if (error()) { <div class="alert" role="alert">{{ error() }}</div> }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <label for="currentPassword">Current temporary password</label>
            <div class="password-field">
              <input id="currentPassword" [type]="showCurrent() ? 'text' : 'password'" formControlName="currentPassword" autocomplete="current-password" [attr.aria-invalid]="fieldInvalid('currentPassword')">
              <button type="button" class="visibility" (click)="showCurrent.set(!showCurrent())" [attr.aria-label]="showCurrent() ? 'Hide current password' : 'Show current password'">{{ showCurrent() ? 'Hide' : 'Show' }}</button>
            </div>
            @if (fieldInvalid('currentPassword')) { <span class="field-error">Enter your current temporary password.</span> }

            <label for="newPassword">New password</label>
            <div class="password-field">
              <input id="newPassword" [type]="showNew() ? 'text' : 'password'" formControlName="newPassword" autocomplete="new-password" [attr.aria-invalid]="fieldInvalid('newPassword')">
              <button type="button" class="visibility" (click)="showNew.set(!showNew())" [attr.aria-label]="showNew() ? 'Hide new password' : 'Show new password'">{{ showNew() ? 'Hide' : 'Show' }}</button>
            </div>
            <ul class="requirements" aria-label="Password requirements">
              <li [class.met]="hasMinimumLength()">At least 8 characters</li>
              <li [class.met]="hasUppercase() && hasLowercase()">Uppercase and lowercase letters</li>
              <li [class.met]="hasNumber()">At least one number</li>
              <li [class.met]="hasSpecialCharacter()">At least one special character</li>
            </ul>
            @if (fieldInvalid('newPassword') && form.controls.newPassword.hasError('required')) { <span class="field-error">Enter a new password.</span> }
            @if (fieldInvalid('newPassword') && form.controls.newPassword.hasError('pattern')) { <span class="field-error">Use at least 8 characters with uppercase, lowercase, a number, and a special character.</span> }
            @if (form.hasError('sameAsTemporaryPassword') && form.controls.newPassword.touched) { <span class="field-error">Choose a password different from your temporary password.</span> }

            <label for="confirmPassword">Confirm new password</label>
            <div class="password-field">
              <input id="confirmPassword" [type]="showConfirm() ? 'text' : 'password'" formControlName="confirmPassword" autocomplete="new-password" [attr.aria-invalid]="fieldInvalid('confirmPassword')">
              <button type="button" class="visibility" (click)="showConfirm.set(!showConfirm())" [attr.aria-label]="showConfirm() ? 'Hide confirmation' : 'Show confirmation'">{{ showConfirm() ? 'Hide' : 'Show' }}</button>
            </div>
            @if (fieldInvalid('confirmPassword')) { <span class="field-error">Confirm your new password.</span> }
            @if (form.hasError('passwordMismatch') && form.controls.confirmPassword.touched) { <span class="field-error">The new passwords do not match.</span> }

            <button class="primary" type="submit" [disabled]="loading()">{{ loading() ? 'Changing password...' : 'Change Password & Continue' }}</button>
          </form>
          <button type="button" class="logout" (click)="logout()">Log out</button>
        </div>
      </section>
      <aside class="security-aside" aria-hidden="true"><div class="aside-rule"></div><p>Protecting your account starts with a password only you know.</p><span>SUMPOSITIVE / SECURITY</span></aside>
    </main>`,
  styles: [`
    :host{display:block;min-height:100vh;background:#f2f4f7;color:#141414}
    .reset-page{min-height:100vh;display:grid;grid-template-columns:minmax(0,1fr) minmax(240px,32%);background:linear-gradient(112deg,#f6f7f8 0%,#edf1f4 65%,#e6ecef 100%)}
    .reset-panel{min-width:0;padding:24px clamp(20px,5vw,72px);display:flex;flex-direction:column}
    .brand{height:46px;display:flex;align-items:center;gap:10px}
    .mark{display:grid;place-items:center;width:36px;height:36px;border-radius:7px;background:#3069a8;color:#fff;font-weight:800}
    .brand-name{font-weight:750}.brand-divider{height:22px;border-left:1px solid #c6ced5;margin:0 3px}.brand-product{font-size:13px;color:#526071}
    .reset-content{width:min(440px,100%);margin:auto auto; padding:46px 0}
    .eyebrow{font-size:11px;letter-spacing:1px;text-transform:uppercase;font-weight:700;color:#18794e}
    h1{font-size:30px;line-height:1.2;margin:10px 0 12px;max-width:400px}
    .intro{color:#526071;line-height:1.6;margin:0 0 26px}
    form{display:grid;gap:8px}
    label{font-size:13px;font-weight:700;margin-top:8px}
    .password-field{position:relative}
    input{width:100%;height:46px;border:1px solid #cbd4dc;border-radius:5px;padding:0 68px 0 12px;background:#fff;color:#141414}
    input:focus{outline:2px solid #3069a8;outline-offset:1px}
    input[aria-invalid=true]{border-color:#c62828}
    .visibility{position:absolute;right:5px;top:5px;height:36px;border:0;background:transparent;color:#3069a8;font-size:12px;font-weight:700;padding:0 10px}
    .requirements{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;margin:2px 0 4px;padding:0;list-style:none;color:#687482;font-size:12px}
    .requirements li:before{content:'·';font-weight:900;margin-right:6px;color:#9aa3ad}
    .requirements li.met{color:#18794e}.requirements li.met:before{content:'✓';color:#18794e}
    .field-error{font-size:12px;color:#a61b1b;margin:0 0 2px}
    .primary{height:46px;margin-top:12px;border:0;border-radius:5px;background:#3069a8;color:#fff;font-weight:700}
    .primary:disabled{opacity:.6;cursor:wait}
    .logout{display:block;margin:18px auto 0;border:0;background:none;color:#526071;text-decoration:underline;text-underline-offset:3px;padding:8px}
    .alert{padding:12px;border:1px solid #f1c8c8;border-radius:5px;background:#fff2f1;color:#a61b1b;margin-bottom:16px;font-size:13px}
    .security-aside{background:#172c35;color:#f5f7f6;display:flex;flex-direction:column;justify-content:center;padding:clamp(24px,5vw,68px);position:relative;overflow:hidden}
    .security-aside:after{content:'';position:absolute;inset:auto -12% -10% 12%;height:54%;border:1px solid #4f7271;border-radius:50% 50% 0 0;opacity:.5}
    .aside-rule{width:42px;border-top:3px solid #69b49c;margin-bottom:24px}
    .security-aside p{max-width:250px;font-size:23px;line-height:1.35;margin:0}
    .security-aside span{position:absolute;bottom:28px;font-size:10px;letter-spacing:1px;color:#a9bfba}
    @media(max-width:760px){.reset-page{grid-template-columns:1fr}.reset-panel{min-height:100vh;padding:18px 22px}.reset-content{padding:50px 0;margin:auto}.security-aside{display:none}h1{font-size:26px}}
    @media(max-width:380px){.requirements{grid-template-columns:1fr}.brand-product{display:none}}
  `]
})
export class ResetTemporaryPasswordComponent {
  readonly loading = signal(false);
  readonly error = signal('');
  readonly showCurrent = signal(false);
  readonly showNew = signal(false);
  readonly showConfirm = signal(false);
  readonly form;

  constructor(
    fb: FormBuilder,
    private auth: AuthStore,
    private permissions: PermissionStore,
    private router: Router,
  ) {
    this.form = fb.nonNullable.group({
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.pattern(passwordPolicy)]],
      confirmPassword: ['', Validators.required],
    }, { validators: passwordPairValidator });
  }

  fieldInvalid(name: 'currentPassword' | 'newPassword' | 'confirmPassword'): boolean {
    const control = this.form.controls[name];
    return control.invalid && control.touched;
  }

  hasMinimumLength(): boolean { return this.form.controls.newPassword.value.length >= 8; }
  hasUppercase(): boolean { return /[A-Z]/.test(this.form.controls.newPassword.value); }
  hasLowercase(): boolean { return /[a-z]/.test(this.form.controls.newPassword.value); }
  hasNumber(): boolean { return /\d/.test(this.form.controls.newPassword.value); }
  hasSpecialCharacter(): boolean { return /[^A-Za-z0-9]/.test(this.form.controls.newPassword.value); }

  submit(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.auth.changePassword({ currentPassword, newPassword }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => {
        this.permissions.clear();
        this.auth.clearSession();
        void this.router.navigate(['/login'], { queryParams: { passwordChanged: 'true' } });
      },
      error: error => this.error.set(error?.error?.message || 'Unable to change your password. Verify your current password and try again.'),
    });
  }

  logout(): void {
    this.permissions.clear();
    this.auth.clearSession();
    void this.router.navigate(['/login']);
  }
}