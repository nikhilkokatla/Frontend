import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PageResponse } from '../../core/models/api.model';
import { ProjectCard } from '../../core/models/project.model';
import { SupportRequestDetail } from '../../core/models/support.model';
import { ItSupportService, ProjectService, UserService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

interface AgentOption { id: string; fullName: string; email: string; }

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="page">
      <header><nav><a routerLink="/it-support">IT Support</a> / {{ request()?.requestNumber || 'Request' }}</nav><h1>{{request()?.subject || 'Support request'}}</h1></header>
      @if (loading()) { <p class="muted">Loading request...</p> }
      @if (error()) { <div class="notice error" role="alert">{{ error() }}</div> }
      @if (notice()) { <div class="notice success" role="status">{{ notice() }}</div> }
      @if (request(); as item) {
        <div class="layout">
          <main>
            <section class="section"><div class="badges"><strong>{{item.requestNumber}}</strong><span>{{item.status.replaceAll('_',' ')}}</span><span>{{item.priority}}</span>@if(item.slaBreached){<span class="breach">SLA breached</span>}</div><p class="description">{{item.description}}</p><div class="details"><div><small>Category</small><strong>{{item.category}}</strong></div><div><small>Requester</small><strong>{{item.requester.fullName}}</strong><span>{{item.requester.email}}</span></div><div><small>Assigned agent</small><strong>{{item.assignedAgent?.fullName || 'Unassigned'}}</strong></div><div><small>Affected department</small><strong>{{item.affectedDepartmentName || 'Not specified'}}</strong></div><div><small>Created</small><strong>{{item.createdAt|date:'medium'}}</strong></div><div><small>SLA due</small><strong>{{item.slaDueAt ? (item.slaDueAt|date:'medium') : 'Not set'}}</strong></div>@if(item.assetTag){<div><small>Asset tag</small><strong>{{item.assetTag}}</strong></div>}</div></section>
            @if(item.linkedTicket){<section class="section"><h2>Linked project ticket</h2><a [routerLink]="['/tickets',item.linkedTicket.id]">{{item.linkedTicket.ticketKey}} · {{item.linkedTicket.title}}</a><span class="muted">{{item.linkedTicket.projectKey}} / {{item.linkedTicket.status}}</span></section>}
            @if(item.resolutionNotes){<section class="section"><h2>Resolution</h2><p>{{item.resolutionNotes}}</p>@if(item.rootCauseCategory){<small>Root cause: {{item.rootCauseCategory}}</small>}</section>}
            <section class="section"><h2>Conversation</h2>@for(comment of item.comments;track comment.id){<article class="comment"><div><strong>{{comment.authorFullName}}</strong>@if(comment.internalNote){<span class="internal">Internal note</span>}<time>{{comment.createdAt|date:'medium'}}</time></div><p>{{comment.body}}</p></article>}@empty{<p class="muted">No comments have been recorded.</p>}<p class="notice info">Support comments and internal-note submission are not exposed by the current backend controller.</p></section>
          </main>
          <aside>
            @if(canAssign()){<form class="section" [formGroup]="assignForm" (ngSubmit)="assign()"><h2>Assignment</h2><label>Support agent<select formControlName="agentUserId"><option value="">Unassigned</option>@for(agent of agents();track agent.id){<option [value]="agent.id">{{agent.fullName}} · {{agent.email}}</option>}</select></label><button class="primary" type="submit" [disabled]="saving()">{{saving()?'Saving...':'Save assignment'}}</button></form>}
            @if(canResolve() && item.status!=='CLOSED' && item.status!=='RESOLVED'){<form class="section" [formGroup]="resolveForm" (ngSubmit)="resolve()"><h2>Resolve request</h2><label>Resolution notes<textarea formControlName="resolutionNotes" maxlength="10000" rows="4"></textarea></label><label>Root cause category<input formControlName="rootCauseCategory" maxlength="120"></label><button class="primary" type="submit" [disabled]="resolveForm.invalid || saving()">Record resolution</button></form>}
            @if(item.status==='RESOLVED'){<section class="section"><h2>Close request</h2><button class="secondary" type="button" [disabled]="saving()" (click)="close()">Close resolved request</button></section>}
            @if(canEscalate() && item.status!=='CLOSED'){<form class="section" [formGroup]="escalateForm" (ngSubmit)="escalate()"><h2>Escalate to project</h2><label>Target project<select formControlName="targetProjectId"><option value="">Select accessible project</option>@for(project of projects();track project.id){<option [value]="project.id">{{project.projectKey}} · {{project.name}}</option>}</select></label><button class="secondary" type="submit" [disabled]="escalateForm.invalid || saving()">Create linked ticket</button></form>}
          </aside>
        </div>
      }
    </section>`,
  styles: [`
    .page header{margin-bottom:20px}.page nav{font-size:12px;color:#526071}.page nav a{color:inherit;text-decoration:none}h1{font-size:26px;margin:6px 0}.layout{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:24px}.section{padding:18px 0;border-top:1px solid #dce2eb}.section h2{font-size:15px;margin:0 0 12px}.badges{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.badges strong{color:#214f49}.badges span{font-size:11px;color:#43535a;background:#edf1f3;padding:5px 7px;border-radius:4px}.badges .breach{background:#fdeaea;color:#a61b1b}.description{white-space:pre-wrap;line-height:1.6;margin:18px 0}.details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.details div{display:grid;gap:4px}.details small,.details span,time{font-size:11px;color:#526071}.details strong{font-size:13px}.comment{padding:14px 0;border-top:1px solid #edf0f4}.comment>div{display:flex;align-items:center;gap:10px}.comment p{white-space:pre-wrap}.comment time{margin-left:auto}.internal{font-size:10px;color:#a65c00}.notice{padding:11px;border-radius:5px;font-size:12px}.info{background:#edf3f0;color:#35564e}.error{background:#fdeaea;color:#a61b1b}.success{background:#e7f5ed;color:#18794e}.muted{color:#526071;font-size:12px}.section label{display:grid;gap:7px;margin:12px 0;font-size:12px;font-weight:650}.section input,.section select,.section textarea{width:100%;height:40px;border:1px solid #cbd4dc;border-radius:5px;padding:0 9px;background:#fff}.section textarea{height:auto;padding:9px;resize:vertical}.primary,.secondary{min-height:38px;padding:0 13px;border-radius:5px;font-weight:700}.primary{border:0;background:#3069a8;color:#fff}.secondary{border:1px solid #cbd4dc;background:#fff;color:#2d3b45}.primary:disabled,.secondary:disabled{opacity:.55}
    @media(max-width:850px){.layout{grid-template-columns:1fr}aside{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}}@media(max-width:600px){aside{grid-template-columns:1fr}.details{grid-template-columns:1fr}}
  `]
})
export class SupportDetailComponent implements OnInit {
  readonly request = signal<SupportRequestDetail | null>(null);
  readonly agents = signal<AgentOption[]>([]);
  readonly projects = signal<ProjectCard[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly requestId: string;
  readonly assignForm;
  readonly resolveForm;
  readonly escalateForm;

  constructor(
    fb: FormBuilder,
    route: ActivatedRoute,
    private support: ItSupportService,
    private users: UserService,
    private projectService: ProjectService,
    readonly permissions: PermissionStore,
  ) {
    this.requestId = route.snapshot.paramMap.get('requestId') || '';
    this.assignForm = fb.nonNullable.group({ agentUserId: [''] });
    this.resolveForm = fb.nonNullable.group({ resolutionNotes: ['', [Validators.required, Validators.maxLength(10000)]], rootCauseCategory: ['', Validators.maxLength(120)] });
    this.escalateForm = fb.nonNullable.group({ targetProjectId: ['', Validators.required] });
  }

  ngOnInit(): void {
    this.load();
    if (this.canAssign()) this.users.getUsers({ role: 'IT_SUPPORT_AGENT', status: 'ACTIVE', size: 100 }).subscribe({ next: response => this.agents.set(response.data?.content || []) });
    if (this.canEscalate()) this.projectService.getProjects({ size: 100 }).subscribe({ next: response => this.projects.set(response.data?.content || []) });
  }

  canAssign(): boolean { return this.permissions.hasOrganizationPermission('SUPPORT_ASSIGN_AGENT'); }
  canResolve(): boolean { return this.permissions.hasOrganizationPermission('SUPPORT_RESOLVE_CLOSE'); }
  canEscalate(): boolean { return this.permissions.hasOrganizationPermission('SUPPORT_ESCALATE'); }

  load(): void {
    this.loading.set(true);
    this.support.getRequest(this.requestId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => { this.request.set(response.data); this.assignForm.patchValue({ agentUserId: response.data.assignedAgent?.id || '' }); },
      error: error => this.error.set(error?.error?.message || 'Unable to load support request.'),
    });
  }

  assign(): void {
    if (!this.canAssign() || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.support.assign(this.requestId, { agentUserId: this.assignForm.controls.agentUserId.value || null }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { this.request.set(response.data); this.notice.set('Assignment updated.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to assign this request.'),
    });
  }

  resolve(): void {
    if (!this.canResolve() || this.resolveForm.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    const value = this.resolveForm.getRawValue();
    this.support.resolve(this.requestId, { resolutionNotes: value.resolutionNotes, rootCauseCategory: value.rootCauseCategory || undefined }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { this.request.set(response.data); this.notice.set('Resolution recorded.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to resolve this request.'),
    });
  }

  close(): void {
    if (this.saving() || !confirm('Close this resolved request?')) return;
    this.saving.set(true);
    this.support.close(this.requestId).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { this.request.set(response.data); this.notice.set('Request closed.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to close this request.'),
    });
  }

  escalate(): void {
    const projectId = this.escalateForm.controls.targetProjectId.value;
    if (!this.canEscalate() || !projectId || this.saving()) return;
    this.saving.set(true);
    this.support.escalate(this.requestId, projectId).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { this.request.set(response.data); this.notice.set('Request escalated to a project ticket.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to escalate this request.'),
    });
  }
}
