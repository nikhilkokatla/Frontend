import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthStore } from '../../core/services/auth-store.service';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <main class="login-page">
      <section class="story">
        <div class="brand"><img class="brand-lockup" src="/assets/sumpositive-wordmark-v2-300x58.png" alt="SumPositive, greater value by expertise"><img class="brand-mark" src="/assets/sumpositive-logo-v2-300x58-clean.png" alt=""></div>
        <div class="story-copy">
          <p class="eyebrow">Ticket management, made simple</p>
          <h1>Keep every task moving forward.</h1>
          <p class="story-description">Bring your team's work together, track progress, and deliver with confidence.</p>
          <ul>
            <li><span class="check" aria-hidden="true">✓</span>One clear view of every ticket</li>
            <li><span class="check" aria-hidden="true">✓</span>Simple team assignment</li>
            <li><span class="check" aria-hidden="true">✓</span>Progress that everyone can follow</li>
          </ul>
        </div>
        <p class="story-footer">SumPositive <span>·</span> Workspace</p>
      </section>
      <section class="panel">
        <div class="card">
          <p class="eyebrow">Welcome back</p>
          <h2>Sign in to your workspace</h2>
          <p class="subtitle">Use your work email and password to continue.</p>
          @if (passwordChanged()) { <div class="success" role="status">Your password has been changed. Sign in with your new password.</div> }
          @if (error()) { <div class="alert" role="alert">{{ error() }}</div> }
          <form [formGroup]="form" (ngSubmit)="submit()">
            <label>Work email<input type="email" formControlName="email" autocomplete="email" placeholder="name@company.com"></label>
            <div class="password-field"><label for="login-password">Password</label><div class="password"><input id="login-password" [type]="showPassword() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" placeholder="Enter password"><button type="button" (click)="showPassword.set(!showPassword())">{{showPassword()?'Hide':'Show'}}</button></div></div>
            <button class="primary" [disabled]="form.invalid || loading()" type="submit">{{loading()?'Signing in...':'Sign in'}}</button>
          </form>
          <a class="forgot-link" routerLink="/forgot-password">Forgot password?</a>
          <p class="security-note">Protected workspace · Secure JWT authentication</p>
        </div>
      </section>
    </main>`,
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  readonly showPassword = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly passwordChanged = signal(false);
  readonly form;
  constructor(fb: FormBuilder, route: ActivatedRoute, private auth: AuthStore, private router: Router) {
    this.passwordChanged.set(route.snapshot.queryParamMap.get('passwordChanged') === 'true');
    this.form = fb.nonNullable.group({ email: ['', [Validators.required, Validators.email]], password: ['', Validators.required] });
  }
  submit(): void {
    if (this.form.invalid) return;
    this.loading.set(true); this.error.set('');
    this.auth.login(this.form.getRawValue()).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => {
        const session = this.auth.session();
        if (session?.mustResetPassword) {
          void this.router.navigate(['/reset-temporary-password']);
          return;
        }
        void this.router.navigate([session?.orgRole === 'PLATFORM_ADMIN' ? '/platform/organizations' : '/my-work']);
      },
      error: error => this.error.set(error?.error?.message || 'Unable to sign in. Check your email and password.')
    });
  }
}
