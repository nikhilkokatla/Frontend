import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlatformService } from '../../core/services/api-services';

interface PlatformAuditSummary {
  totalOrganizations: number;
  activeOrganizations: number;
  totalPlatformUsers: number;
  activeTemplatesCount: number;
  recentOnboardings: Array<{ organizationId:string; organizationName:string; primaryDomain:string; onboardedBy:string; onboardedAt:string }>;
}

@Component({
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="page">
      <header><div><nav>Platform / Activity & audit</nav><h1>Organization activity and audit</h1></div></header>
      @if(error()){<div class="error">{{error()}}</div>}
      @if(summary(); as data){
        <div class="stats"><article><span>Organizations</span><strong>{{data.totalOrganizations}}</strong></article><article><span>Active</span><strong>{{data.activeOrganizations}}</strong></article><article><span>Platform users</span><strong>{{data.totalPlatformUsers}}</strong></article><article><span>Active templates</span><strong>{{data.activeTemplatesCount}}</strong></article></div>
        <section class="panel"><h2>Recent organization activity</h2>
          <div class="table"><div class="thead"><span>When</span><span>Organization</span><span>Domain</span><span>Action</span><span>Actor</span></div>
          @for(item of data.recentOnboardings; track item.organizationId){<article class="tr"><span>{{item.onboardedAt|date:'medium'}}</span><b>{{item.organizationName}}</b><span>{{item.primaryDomain}}</span><span>Organization onboarded</span><span>{{item.onboardedBy}}</span></article>}@empty{<p class="empty">No authorized platform activity is available.</p>}</div>
        </section>
      }
    </section>`,
  styles:[`.page header nav{font-size:12px;color:var(--text-secondary)}.page h1{margin:6px 0 18px}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}.stats article{background:var(--surface-color);border:1px solid var(--border-color);border-radius:10px;padding:18px;display:grid}.stats span{font-size:13px;color:var(--text-secondary)}.stats strong{font-size:28px;margin-top:8px}.panel{background:var(--surface-color);border:1px solid var(--border-color);border-radius:10px;padding:18px}.panel h2{font-size:16px;margin:0 0 12px}.table{border:1px solid var(--surface-muted);border-radius:var(--radius);overflow:hidden}.thead,.tr{display:grid;grid-template-columns:1.2fr 1.2fr 1fr 1.1fr 1fr;align-items:center}.thead{height:44px;padding:0 12px;background:var(--surface-muted);font-size:12px;color:var(--text-secondary)}.tr{min-height:64px;padding:10px 12px;border-top:1px solid var(--surface-muted)}.tr b{color:var(--link-color)}.empty,.error{padding:24px;text-align:center}.error{background:var(--error-bg);color:var(--error-color);border-radius:var(--radius)}@media(max-width:900px){.stats{grid-template-columns:repeat(2,1fr)}}@media(max-width:700px){.stats{grid-template-columns:1fr}.table{overflow-x:auto}.thead,.tr{min-width:780px}}`]
})
export class PlatformAuditComponent implements OnInit {
  readonly summary = signal<PlatformAuditSummary|null>(null);
  readonly error = signal('');
  constructor(private platform: PlatformService) {}
  ngOnInit(): void { this.load(); }
  load(): void { this.platform.getAuditSummary().subscribe({ next: response => this.summary.set(response.data as PlatformAuditSummary), error: error => this.error.set(error?.error?.message || 'Unable to load platform audit summary.') }); }
}
