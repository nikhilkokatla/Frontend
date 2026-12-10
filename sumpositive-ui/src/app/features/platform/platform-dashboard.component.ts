import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PlatformAuditSummary } from '../../core/models/platform.model';
import { PlatformService } from '../../core/services/api-services';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="page">
      <header><div><nav>Platform / Dashboard</nav><h1>Platform dashboard</h1></div><a class="action" routerLink="/platform/organizations">Manage organizations</a></header>
      @if (loading()) { <p class="muted">Loading platform overview...</p> }
      @if (error()) { <div class="error" role="alert">{{ error() }}</div> }
      @if (summary(); as data) {
        <section class="metrics" aria-label="Platform metrics">
          <article><span>Total organizations</span><strong>{{data.totalOrganizations}}</strong></article>
          <article><span>Active organizations</span><strong>{{data.activeOrganizations}}</strong></article>
          <article><span>Platform users</span><strong>{{data.totalPlatformUsers}}</strong></article>
          <article><span>Active templates</span><strong>{{data.activeTemplatesCount}}</strong></article>
        </section>
        <section class="activity"><div class="section-heading"><h2>Recent organization onboardings</h2><a routerLink="/platform/audit">View activity</a></div>
          <div class="table-head"><span>Organization</span><span>Primary domain</span><span>Onboarded by</span><span>Date</span></div>
          @for(item of data.recentOnboardings;track item.organizationId){<article class="row"><strong>{{item.organizationName}}</strong><span>{{item.primaryDomain}}</span><span>{{item.onboardedBy}}</span><time>{{item.onboardedAt|date:'medium'}}</time></article>}
          @empty { <p class="empty">No organizations have been onboarded yet.</p> }
        </section>
      }
    </section>`,
  styles: [`
    .page header{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:22px}.page nav{font-size:12px;color:var(--text-secondary)}h1{font-size:26px;margin:6px 0}.action{display:inline-flex;align-items:center;height:40px;padding:0 15px;border-radius:var(--radius);background:var(--primary-color);color:#fff;text-decoration:none;font-weight:700;font-size:13px}.metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;border-top:1px solid var(--border-color);border-bottom:1px solid var(--border-color);padding:18px 0}.metrics article{display:grid;gap:7px}.metrics span{font-size:12px;color:var(--text-secondary)}.metrics strong{font-size:27px;color:var(--dark-navy)}.activity{margin-top:28px}.section-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}.section-heading h2{font-size:16px;margin:0}.section-heading a{font-size:13px}.table-head,.row{display:grid;grid-template-columns:1.4fr 1.2fr 1fr 1fr;gap:14px;align-items:center}.table-head{padding:10px 12px;background:var(--surface-muted);color:var(--text-secondary);font-size:12px;font-weight:700}.row{min-height:56px;padding:10px 12px;border-bottom:1px solid var(--border-color);font-size:13px}.row strong{color:var(--success-color)}.muted,.empty{color:var(--text-secondary);padding:20px 12px}.error{padding:12px;background:var(--error-bg);color:var(--error-color);border-radius:var(--radius)}@media(max-width:700px){.metrics{grid-template-columns:repeat(2,1fr)}.table-head{display:none}.row{grid-template-columns:1fr 1fr}.row strong{grid-column:1/-1}}
  `]
})
export class PlatformDashboardComponent implements OnInit {
  readonly summary = signal<PlatformAuditSummary | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  constructor(private platform: PlatformService) {}
  ngOnInit(): void {
    this.loading.set(true);
    this.platform.getAuditSummary().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.summary.set(response.data),
      error: error => this.error.set(error?.error?.message || 'Unable to load platform summary.'),
    });
  }
}
