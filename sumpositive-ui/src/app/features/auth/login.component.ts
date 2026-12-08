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
        <div class="brand"><span>S+</span><strong>SumPositive</strong></div>
        <div class="story-copy"><h1>Ticketing Tool</h1><p>One organized workspace for projects, support requests and team operations.</p><ul><li>Track work and service requests</li><li>Stay aligned across teams</li><li>Keep every action accountable</li></ul></div>
      </section>
      <section class="panel">
        <div class="card">
          <div class="sum-logo"><span>S+</span><strong>SumPositive</strong></div>
          <h2>Sign in</h2><p class="subtitle">Use your organization account</p>
          @if (passwordChanged()) { <div class="success" role="status">Your password has been changed. Sign in with your new password.</div> }
          @if (error()) { <div class="alert">{{ error() }}</div> }
          <form [formGroup]="form" (ngSubmit)="submit()">
            <label>Email address<input type="email" formControlName="email" autocomplete="email" placeholder="name@company.com"></label>
            <label>Password<div class="password"><input [type]="showPassword() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" placeholder="Enter password"><button type="button" (click)="showPassword.set(!showPassword())">{{showPassword()?'Hide':'Show'}}</button></div></label>
            <button class="primary" [disabled]="form.invalid || loading()" type="submit">{{loading()?'Signing in...':'Sign in'}}</button>
          </form>
          <a routerLink="/forgot-password">Forgot password?</a>
        </div>
      </section>
    </main>`,
  styles: [`
    .login-page{min-height:100vh;display:grid;grid-template-columns:minmax(280px,42%) 1fr;background:#fff}
    .story{background:#121212;color:#fff;padding:36px 48px;display:flex;flex-direction:column}
    .brand,.sum-logo{display:flex;align-items:center;gap:10px}
    .brand span,.sum-logo span{display:grid;place-items:center;width:38px;height:38px;border-radius:8px;background:#3069a8;color:#fff;font-weight:800}
    .story-copy{margin:auto 0;width:min(440px,100%)}
    .story-copy h1{font-size:46px;margin:0 0 18px}
    .story-copy p{font-size:18px;line-height:1.6;color:#d7d7d7}
    .story-copy ul{list-style:none;padding:0;margin-top:28px}
    .story-copy li{margin:12px 0}
    .story-copy li:before{content:'✓';color:#77a8df;margin-right:10px}
    .panel{display:grid;place-items:center;padding:40px}
    .card{width:min(390px,100%)}
    .sum-logo{justify-content:center;margin-bottom:42px}
    .card h2{font-size:28px;margin:0}
    .subtitle{color:#526071;margin:8px 0 28px}
    .card form{display:grid;gap:18px}
    .card label{display:grid;gap:8px;font-size:13px;font-weight:700}
    .card input{height:46px;width:100%;border:1px solid #ccd4df;border-radius:7px;padding:0 12px}
    .password{position:relative}
    .password button{position:absolute;right:8px;top:8px;height:30px;border:0;background:transparent;color:#3069a8}
    .primary{height:46px;border:0;border-radius:7px;background:#3069a8;color:#fff;font-weight:700}
    .primary:disabled{opacity:.55}
    .card>a{display:block;text-align:center;margin-top:18px}
    .alert{padding:12px;border-radius:7px;background:#fdeaea;color:#a61b1b;margin-bottom:16px}
    .success{padding:12px;border-radius:7px;background:#e7f5ed;color:#18794e;margin-bottom:16px}
    @media(max-width:760px){.login-page{grid-template-columns:1fr}.story{min-height:220px;padding:24px}.story-copy{margin:32px 0}.story-copy h1{font-size:34px}.story-copy p,.story-copy ul{display:none}.panel{padding:36px 20px}}
  `]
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
