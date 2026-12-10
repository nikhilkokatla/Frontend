import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthStore } from '../../core/services/auth-store.service';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <main class="page" [class.account-page]="mode === 'change'"><section class="panel">
      <a class="brand" routerLink="/login"><img src="/assets/sumpositive-logo-v2-300x58-clean.png" alt="SumPositive, greater value by expertise"></a>
      <div class="eyebrow">Account security</div><h1>{{heading}}</h1>
      @if(message()){<div class="notice success" role="status">{{message()}}</div>}
      @if(error()){<div class="notice error" role="alert">{{error()}}</div>}
      @if(mode==='forgot' && resetToken()){
        <section class="dev-token"><strong>Development reset token</strong><code>{{resetToken()}}</code><a [routerLink]="['/reset-password']" [queryParams]="{token:resetToken()}">Continue to password reset</a></section>
      }
      <form [formGroup]="form" (ngSubmit)="submit()">
        @if(mode==='forgot'){<label>Email address<input type="email" formControlName="email" autocomplete="email"></label>}
        @if(mode==='reset'){<label>Reset token<input formControlName="token" autocomplete="one-time-code"></label>}
        @if(mode==='change'){<label>Current password<input type="password" formControlName="currentPassword" autocomplete="current-password"></label>}
        @if(mode!=='forgot'){<label>New password<input type="password" formControlName="newPassword" autocomplete="new-password" minlength="8" maxlength="100"><small>Use between 8 and 100 characters.</small></label>}
        <button class="primary" type="submit" [disabled]="loading() || form.invalid">{{loading()?'Please wait...':buttonLabel}}</button>
      </form>
      <a class="back" routerLink="/login">Back to sign in</a>
    </section></main>`,
  styles: [`
    :host{display:block;color:var(--text-primary)}.page{min-height:100vh;display:grid;place-items:center;padding:20px;background:var(--navy-gradient)}.account-page{min-height:0;place-items:start center;padding:0;background:transparent}.panel{width:min(440px,100%);background:var(--surface-color);border:1px solid var(--border-color);border-radius:7px;padding:30px}.brand{display:flex;align-items:center;gap:10px;margin-bottom:28px;color:inherit;text-decoration:none}.brand img{display:block;width:min(160px,52vw);height:auto;object-fit:contain}.brand span{padding-left:10px;border-left:1px solid var(--border-color);font-size:12px;font-weight:700}.eyebrow{font-size:10px;text-transform:uppercase;letter-spacing:1px;color:var(--link-color);font-weight:700}h1{font-size:25px;margin:8px 0 18px}form{display:grid;gap:14px}label{display:grid;gap:7px;font-size:13px;font-weight:650}input{height:44px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px;background:var(--primary-light)}label small{font-size:11px;color:var(--text-secondary);font-weight:400}.primary{height:44px;border:0;border-radius:var(--radius);background:var(--primary-color);color:#fff;font-weight:700}.primary:disabled{opacity:.55}.back{display:block;text-align:center;margin-top:18px}.notice{padding:12px;border-radius:var(--radius);margin:12px 0;font-size:13px}.success{background:var(--success-bg);color:var(--success-color)}.error{background:var(--error-bg);color:var(--error-color)}.dev-token{display:grid;gap:8px;padding:12px;border:1px solid var(--warning-border);background:var(--warning-bg);border-radius:var(--radius);font-size:12px}.dev-token code{overflow-wrap:anywhere;padding:8px;background:var(--surface-color)}.dev-token a{font-size:12px}@media(max-width:480px){.panel{padding:22px}.brand{gap:7px}.brand img{width:min(140px,48vw)}.brand span{padding-left:7px}}
  `]
})
export class PasswordComponent {
  readonly message = signal('');
  readonly error = signal('');
  readonly loading = signal(false);
  readonly resetToken = signal('');
  readonly mode: 'forgot' | 'reset' | 'change';
  readonly heading: string;
  readonly buttonLabel: string;
  readonly form;

  constructor(fb: FormBuilder, route: ActivatedRoute, private auth: AuthStore) {
    this.mode = route.snapshot.data['mode'] || 'forgot';
    this.heading = this.mode === 'change' ? 'Change password' : this.mode === 'forgot' ? 'Reset your password' : 'Set a new password';
    this.buttonLabel = this.mode === 'forgot' ? 'Send reset instructions' : this.mode === 'change' ? 'Change password' : 'Reset password';
    this.resetToken.set(route.snapshot.queryParamMap.get('token') || '');
    this.form = fb.nonNullable.group({
      email: [{ value: '', disabled: this.mode !== 'forgot' }, [Validators.required, Validators.email]],
      token: [{ value: this.resetToken(), disabled: this.mode !== 'reset' }, Validators.required],
      currentPassword: [{ value: '', disabled: this.mode !== 'change' }, Validators.required],
      newPassword: [{ value: '', disabled: this.mode === 'forgot' }, [Validators.required, Validators.minLength(8), Validators.maxLength(100)]],
    });
  }

  submit(): void {
    if (this.form.invalid || this.loading()) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    this.error.set('');
    this.message.set('');
    if (this.mode === 'forgot') {
      this.auth.forgotPassword({ email: this.form.controls.email.value }).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => { this.message.set(response.data?.message || response.message || 'If an active account exists, reset instructions have been issued.'); this.resetToken.set(response.data?.devResetToken || ''); },
        error: error => this.error.set(error?.error?.message || 'Unable to request a password reset.'),
      });
    } else if (this.mode === 'reset') {
      this.auth.resetPassword({ token: this.form.controls.token.value, newPassword: this.form.controls.newPassword.value }).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.message.set(response.message || 'Password reset successfully. Sign in with your new password.'),
        error: error => this.error.set(error?.error?.message || 'Unable to reset the password.'),
      });
    } else {
      this.auth.changePassword({ currentPassword: this.form.controls.currentPassword.value, newPassword: this.form.controls.newPassword.value }).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.message.set(response.message || 'Password changed successfully.'),
        error: error => this.error.set(error?.error?.message || 'Unable to change the password.'),
      });
    }
  }
}
