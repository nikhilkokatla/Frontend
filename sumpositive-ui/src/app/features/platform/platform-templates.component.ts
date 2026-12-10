import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ProjectTemplate } from '../../core/models/project.model';
import { PlatformService } from '../../core/services/api-services';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="page">
      <header><div><nav><a routerLink="/platform/dashboard">Platform</a> / Templates</nav><h1>{{template()?.name || 'Project templates'}}</h1></div></header>
      @if (loading()) { <p class="muted">Loading templates...</p> }
      @if (error()) { <div class="error" role="alert">{{error()}}</div> }
      @if (template(); as item) {
        <section class="detail"><p>{{item.description}}</p><dl><div><dt>Code</dt><dd>{{item.templateCode}}</dd></div><div><dt>Type</dt><dd>{{item.projectType}}</dd></div><div><dt>Status</dt><dd>{{item.active?'Active':'Inactive'}}</dd></div></dl><div class="groups"><section><h2>Default project roles</h2>@for(role of item.defaultRoles;track role){<span>{{role}}</span>}</section><section><h2>Ticket types</h2>@for(type of item.supportedTicketTypes;track type){<span>{{type}}</span>}</section><section><h2>Workflow statuses</h2>@for(status of item.defaultWorkflowStatuses;track status){<span>{{status}}</span>}</section></div><a class="back" routerLink="/platform/templates">Back to templates</a></section>
      } @else if (templates().length) {
        <section class="list"><div class="table-head"><span>Template</span><span>Project type</span><span>Default roles</span><span>Status</span></div>@for(item of templates();track item.id){<a class="row" [routerLink]="['/platform/templates',item.templateCode]"><div><strong>{{item.name}}</strong><small>{{item.description}}</small></div><span>{{item.projectType}}</span><span>{{item.defaultRoles.length}} roles</span><span>{{item.active?'Active':'Inactive'}}</span></a>}</section>
      } @else if (!loading()) { <p class="empty">No active templates are available.</p> }
    </section>`,
  styles: [`
    .page header{margin-bottom:20px}.page nav{font-size:12px;color:var(--text-secondary)}.page nav a{color:inherit;text-decoration:none}h1{font-size:26px;margin:6px 0}.table-head,.row{display:grid;grid-template-columns:2fr 1fr 1fr 100px;gap:14px;align-items:center}.table-head{padding:10px 12px;background:var(--surface-muted);color:var(--text-secondary);font-size:12px;font-weight:700}.row{padding:14px 12px;border-bottom:1px solid var(--border-color);text-decoration:none;color:var(--text-primary);font-size:13px}.row div{display:grid;gap:5px}.row strong{color:var(--success-color)}.row small{color:var(--text-secondary);font-size:12px}.detail{border-top:1px solid var(--border-color);padding:20px 0}.detail>p{color:var(--text-secondary)}.detail dl{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:20px 0}.detail dl div{display:grid;gap:5px}.detail dt{font-size:12px;color:var(--text-secondary)}.detail dd{margin:0;font-size:13px;font-weight:650}.groups{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}.groups h2{font-size:14px}.groups span{display:inline-block;margin:3px;padding:5px 7px;background:var(--surface-muted);color:var(--text-secondary);font-size:11px;border-radius:4px}.back{display:inline-block;margin-top:22px}.muted,.empty{color:var(--text-secondary);padding:20px 0}.error{padding:12px;background:var(--error-bg);color:var(--error-color);border-radius:var(--radius)}@media(max-width:700px){.table-head{display:none}.row{grid-template-columns:1fr 1fr}.row div{grid-column:1/-1}.detail dl,.groups{grid-template-columns:1fr}}
  `]
})
export class PlatformTemplatesComponent implements OnInit {
  readonly templates = signal<ProjectTemplate[]>([]);
  readonly template = signal<ProjectTemplate | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private readonly templateCode: string;
  constructor(route: ActivatedRoute, private platform: PlatformService) { this.templateCode = route.snapshot.paramMap.get('templateCode') || ''; }
  ngOnInit(): void {
    this.loading.set(true);
    if (this.templateCode) {
      this.platform.getTemplate(this.templateCode).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.template.set(response.data),
        error: error => this.error.set(error?.error?.message || 'Unable to load this template.'),
      });
    } else {
      this.platform.getTemplates().pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.templates.set(response.data),
        error: error => this.error.set(error?.error?.message || 'Unable to load project templates.'),
      });
    }
  }
}
