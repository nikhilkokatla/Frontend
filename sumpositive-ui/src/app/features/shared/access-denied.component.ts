import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../core/services/auth-store.service';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="page"><section class="message"><span class="code">403</span><h1>Access denied</h1><p>Your account does not have permission to open this area.</p><a class="primary" [routerLink]="homeRoute()">Return to your workspace</a></section></main>`,
  styles: [`
    :host{display:block}.page{min-height:calc(100vh - 116px);display:grid;place-items:center}.message{width:min(440px,100%);padding:30px 0;border-top:2px solid var(--success-color)}.code{font-size:11px;font-weight:800;color:var(--success-color)}.message h1{font-size:26px;margin:8px 0}.message p{color:var(--text-secondary);line-height:1.55}.primary{display:inline-flex;align-items:center;height:40px;padding:0 14px;border-radius:var(--radius);background:var(--primary-color);color:#fff;text-decoration:none;font-weight:700;font-size:13px}
  `]
})
export class AccessDeniedComponent {
  constructor(private auth: AuthStore) {}
  homeRoute(): string { return this.auth.session()?.orgRole === 'PLATFORM_ADMIN' ? '/platform/dashboard' : '/my-work'; }
}
