import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { InvitationService } from '../../core/services/api-services';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <main class="page">
      <section class="panel">
        <a class="brand" routerLink="/login"><span>S+</span><strong>SumPositive</strong></a>
        @if (mode === 'accept') {
          <div class="eyebrow">Organization invitation</div>
          <h1>Accept your invitation</h1>
          <p>Confirm your name and set a password to finish joining your organization.</p>
          @if (success()) { <div class="notice success" role="status">{{ success() }}</div> }
          @if (error()) { <div class="notice error" role="alert">{{ error() }}</div> }
          <form [formGroup]="form" (ngSubmit)="accept()">
            <label>Invitation token<input formControlName="token" autocomplete="one-time-code"></label>
            <label>Full name<input formControlName="fullName" autocomplete="name" maxlength="100"></label>
            <label>New password <span class="optional">Optional if credentials were emailed to you</span><input type="password" formControlName="password" autocomplete="new-password" minlength="8" maxlength="100"></label>
            <label>Job title <span class="optional">Optional</span><input formControlName="jobTitle" maxlength="100"></label>
            <button type="submit" [disabled]="loading() || form.invalid">{{ loading() ? 'Accepting...' : 'Accept invitation' }}</button>
          </form>
        } @else {
          <div class="eyebrow">Organization invitation</div>
          <h1>Decline invitation</h1>
          <p>Declining will notify the organization that you will not join this workspace.</p>
          @if (success()) { <div class="notice success" role="status">{{ success() }}</div> }
          @if (error()) { <div class="notice error" role="alert">{{ error() }}</div> }
          <button type="button" (click)="decline()" [disabled]="loading() || !form.controls.token.value">{{ loading() ? 'Declining...' : 'Decline invitation' }}</button>
        }
        <a class="back" routerLink="/login">Back to sign in</a>
      </section>
    </main>`,
  styles: [`
    :host{display:block;min-height:100vh;background:#f2f4f7;color:#141414}
    .page{min-height:100vh;display:grid;place-items:center;padding:24px;background:linear-gradient(115deg,#eef2f4,#f7f8f8 58%,#e8efeb)}
    .panel{width:min(460px,100%);background:#fff;border:1px solid #dce2eb;border-radius:8px;padding:32px}
    .brand{display:flex;align-items:center;gap:10px;margin-bottom:32px;text-decoration:none;color:inherit}
    .brand span{display:grid;place-items:center;width:36px;height:36px;border-radius:6px;background:#3069a8;color:#fff;font-weight:800}
    .eyebrow{font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#18794e;font-weight:700}
    h1{font-size:26px;margin:9px 0}.panel p{line-height:1.55;color:#526071;margin:0 0 22px}
    form{display:grid;gap:14px}label{display:grid;gap:7px;font-size:13px;font-weight:700}
    input{height:44px;border:1px solid #cbd4dc;border-radius:5px;padding:0 11px}input:focus{outline:2px solid #3069a8;outline-offset:1px}
    .optional{font-size:11px;font-weight:400;color:#697784}
    button{height:44px;border:0;border-radius:5px;background:#3069a8;color:#fff;font-weight:700;margin-top:8px;padding:0 16px}button:disabled{opacity:.55}
    .back{display:block;text-align:center;margin-top:20px}.notice{padding:12px;border-radius:5px;margin:14px 0;font-size:13px}.success{background:#e7f5ed;color:#18794e}.error{background:#fdeaea;color:#a61b1b}
    @media(max-width:480px){.panel{padding:24px}.page{padding:14px}}
  `]
})
export class InvitationComponent {
  readonly mode: 'accept' | 'decline';
  readonly loading = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly form;

  constructor(fb: FormBuilder, route: ActivatedRoute, private invitations: InvitationService, private router: Router) {
    this.mode = route.snapshot.data['mode'] === 'decline' ? 'decline' : 'accept';
    this.form = fb.nonNullable.group({
      token: [route.snapshot.queryParamMap.get('token') || '', Validators.required],
      fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      password: ['', [Validators.minLength(8), Validators.maxLength(100)]],
      jobTitle: ['', Validators.maxLength(100)],
    });
  }

  accept(): void {
    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const { token, fullName, password, jobTitle } = this.form.getRawValue();
    this.invitations.accept({ token, fullName, password: password || undefined, jobTitle: jobTitle || undefined })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => this.success.set('Invitation accepted. You can now sign in.'),
        error: error => this.error.set(error?.error?.message || 'Unable to accept this invitation.'),
      });
  }

  decline(): void {
    const token = this.form.controls.token.value;
    if (!token || this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.invitations.decline(token).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => this.success.set('Invitation declined.'),
      error: error => this.error.set(error?.error?.message || 'Unable to decline this invitation.'),
    });
  }
}
