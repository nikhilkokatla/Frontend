import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuditLog } from '../../core/models/audit.model';
import { ProjectCard } from '../../core/models/project.model';
import { SupportRequestDetail, SupportStatus } from '../../core/models/support.model';
import { AuditService, ItSupportService, ProjectService, UserService } from '../../core/services/api-services';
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
            @if(item.linkedTicket && canViewLinkedTicket(item)){<section class="section"><h2>Linked project ticket</h2><a [routerLink]="['/tickets',item.linkedTicket.id]">{{item.linkedTicket.ticketKey}} · {{item.linkedTicket.title}}</a><span class="muted">{{item.linkedTicket.projectKey}} / {{item.linkedTicket.status}}</span></section>}
            @if(item.resolutionNotes){<section class="section"><h2>Resolution</h2><p>{{item.resolutionNotes}}</p>@if(item.rootCauseCategory){<small>Root cause: {{item.rootCauseCategory}}</small>}</section>}
            <section class="section"><h2>Conversation</h2>@for(comment of item.comments;track comment.id){<article class="comment"><div><strong>{{comment.authorFullName}}</strong>@if(comment.internalNote){<span class="internal">Internal note</span>}<time>{{comment.createdAt|date:'medium'}}</time></div><p>{{comment.body}}</p></article>}@empty{<p class="muted">No comments have been recorded.</p>}@if (item.status !== 'CLOSED') {
              <form [formGroup]="commentForm" (ngSubmit)="postComment()">
                <label>Comment<textarea formControlName="body" rows="3" maxlength="10000"></textarea></label>
                @if (canAddInternalNote()) { <label><input type="checkbox" formControlName="internalNote">Internal note</label> }
                <button type="submit" class="primary" [disabled]="commentForm.invalid || saving()">Post comment</button>
              </form>
            }</section>
            <section class="section"><h2>Activity</h2>
              @if (activityError()) { <p role="alert">{{ activityError() }}</p> }
              @else {
                @for (event of activity(); track event.id) {
                  <article class="comment"><div><strong>{{ event.actor?.fullName || 'System' }}</strong><time>{{ event.createdAt | date:'medium' }}</time></div><p>{{ event.summary }}</p></article>
                } @empty { <p class="muted">No activity has been recorded.</p> }
              }
            </section>
          </main>
          <aside>
            @if (canUpdateStatus(item)) {
              <form class="section" [formGroup]="statusForm" (ngSubmit)="updateStatus()">
                <h2>Update status</h2>
                <label>Status<select formControlName="status"><option value="">Select a status</option>
                  @for (status of editableStatuses; track status) { <option [value]="status">{{ status.replaceAll('_', ' ') }}</option> }
                </select></label>
                <label>Note<textarea formControlName="note" rows="2" maxlength="2000"></textarea></label>
                <button type="submit" class="primary" [disabled]="statusForm.invalid || saving()">Update status</button>
              </form>
            }
            @if(canAssign()){<form class="section" [formGroup]="assignForm" (ngSubmit)="assign()"><h2>Assignment</h2><label>Support agent<select formControlName="agentUserId"><option value="">Unassigned</option>@for(agent of agents();track agent.id){<option [value]="agent.id">{{agent.fullName}} · {{agent.email}}</option>}</select></label><button class="primary" type="submit" [disabled]="saving()">{{saving()?'Saving...':'Save assignment'}}</button></form>}
            @if(canResolve() && item.status!=='CLOSED' && item.status!=='RESOLVED'){<form class="section" [formGroup]="resolveForm" (ngSubmit)="resolve()"><h2>Resolve request</h2><label>Resolution notes<textarea formControlName="resolutionNotes" maxlength="10000" rows="4"></textarea></label><label>Root cause category<input formControlName="rootCauseCategory" maxlength="120"></label><button class="primary" type="submit" [disabled]="resolveForm.invalid || saving()">Record resolution</button></form>}
            @if(canClose(item)){<section class="section"><h2>Close request</h2><button class="secondary" type="button" [disabled]="saving()" (click)="close()">Close resolved request</button></section>}
            @if(canEscalate() && item.status!=='CLOSED'){<form class="section" [formGroup]="escalateForm" (ngSubmit)="escalate()"><h2>Escalate to project</h2><label>Target project<select formControlName="targetProjectId"><option value="">Select accessible project</option>@for(project of projects();track project.id){<option [value]="project.id">{{project.projectKey}} · {{project.name}}</option>}</select></label><button class="secondary" type="submit" [disabled]="escalateForm.invalid || saving()">Create linked ticket</button></form>}
          </aside>
        </div>
      }
    </section>`,
  styles: [`
    .page header{margin-bottom:20px}.page nav{font-size:12px;color:var(--text-secondary)}.page nav a{color:inherit;text-decoration:none}h1{font-size:26px;margin:6px 0}.layout{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:24px}.section{padding:18px 0;border-top:1px solid var(--border-color)}.section h2{font-size:15px;margin:0 0 12px}.badges{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.badges strong{color:var(--success-color)}.badges span{font-size:11px;color:var(--text-secondary);background:var(--surface-muted);padding:5px 7px;border-radius:4px}.badges .breach{background:var(--error-bg);color:var(--error-color)}.description{white-space:pre-wrap;line-height:1.6;margin:18px 0}.details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.details div{display:grid;gap:4px}.details small,.details span,time{font-size:11px;color:var(--text-secondary)}.details strong{font-size:13px}.comment{padding:14px 0;border-top:1px solid var(--surface-muted)}.comment>div{display:flex;align-items:center;gap:10px}.comment p{white-space:pre-wrap}.comment time{margin-left:auto}.internal{font-size:10px;color:var(--warning-color)}.notice{padding:11px;border-radius:var(--radius);font-size:12px}.info{background:var(--success-bg);color:var(--text-secondary)}.error{background:var(--error-bg);color:var(--error-color)}.success{background:var(--success-bg);color:var(--success-color)}.muted{color:var(--text-secondary);font-size:12px}.section label{display:grid;gap:7px;margin:12px 0;font-size:12px;font-weight:650}.section input,.section select,.section textarea{width:100%;height:40px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 9px;background:var(--surface-color)}.section input[type=checkbox]{width:auto;height:auto;justify-self:start}.section textarea{height:auto;padding:9px;resize:vertical}.primary,.secondary{min-height:38px;padding:0 13px;border-radius:var(--radius);font-weight:700}.primary{border:0;background:var(--primary-color);color:#fff}.secondary{border:1px solid var(--input-border-color);background:var(--surface-color);color:var(--text-secondary)}.primary:disabled,.secondary:disabled{opacity:.55}
    @media(max-width:850px){.layout{grid-template-columns:1fr}aside{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}}@media(max-width:600px){aside{grid-template-columns:1fr}.details{grid-template-columns:1fr}}
  `]
})
export class SupportDetailComponent implements OnInit {
  readonly request = signal<SupportRequestDetail | null>(null);
  readonly activity = signal<AuditLog[]>([]);
  readonly activityError = signal('');
  readonly agents = signal<AgentOption[]>([]);
  readonly projects = signal<ProjectCard[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly requestId: string;
  readonly assignForm;
  readonly commentForm;
  readonly statusForm;
  readonly editableStatuses: SupportStatus[] = ['OPEN', 'IN_PROGRESS', 'WAITING_FOR_USER'];
  readonly resolveForm;
  readonly escalateForm;

  constructor(
    fb: FormBuilder,
    route: ActivatedRoute,
    private support: ItSupportService,
    private audit: AuditService,
    private users: UserService,
    private projectService: ProjectService,
    readonly permissions: PermissionStore,
  ) {
    this.requestId = route.snapshot.paramMap.get('requestId') || '';
    this.commentForm = fb.nonNullable.group({ body: ['', [Validators.required, Validators.maxLength(10000)]], internalNote: [false] });
    this.statusForm = fb.nonNullable.group({ status: ['' as SupportStatus | '', Validators.required], note: ['', Validators.maxLength(2000)] });
    this.assignForm = fb.nonNullable.group({ agentUserId: [''] });
    this.resolveForm = fb.nonNullable.group({ resolutionNotes: ['', [Validators.required, Validators.maxLength(10000)]], rootCauseCategory: ['', Validators.maxLength(120)] });
    this.escalateForm = fb.nonNullable.group({ targetProjectId: ['', Validators.required] });
  }

  ngOnInit(): void {
    this.load();
    if (this.canAssign()) this.users.getUsers({ role: 'IT_SUPPORT_AGENT', status: 'ACTIVE', size: 100 }).subscribe({ next: response => this.agents.set(response.data?.content || []) });
    if (this.canEscalate()) this.projectService.getProjects({ size: 100 }).subscribe({ next: response => this.projects.set((response.data?.content || []).filter(project => this.permissions.hasProjectPermission(project.id, 'PROJECT_VIEW'))) });
  }

  canClose(item: SupportRequestDetail): boolean {
    return item.status === 'RESOLVED' && (this.permissions.hasOrganizationPermission('SUPPORT_WORK_QUEUE') ||
      item.requester.id === this.permissions.effective()?.userId);
  }
  canViewLinkedTicket(item: SupportRequestDetail): boolean {
    return !!item.linkedTicket && this.permissions.hasProjectPermission(item.linkedTicket.projectId, 'TICKET_VIEW');
  }
  canAssign(): boolean { return this.permissions.hasOrganizationPermission('SUPPORT_ASSIGN_AGENT'); }
  canResolve(): boolean { return this.permissions.hasOrganizationPermission('SUPPORT_RESOLVE_CLOSE'); }
  canEscalate(): boolean { return this.permissions.hasOrganizationPermission('SUPPORT_ESCALATE'); }

  load(): void {
    this.loading.set(true);
    this.support.getRequest(this.requestId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => { this.showRequest(response.data); this.assignForm.patchValue({ agentUserId: response.data.assignedAgent?.id || '' }); },
      error: error => this.error.set(error?.error?.message || 'Unable to load support request.'),
    });
  }

  private showRequest(request: SupportRequestDetail): void {
    this.request.set(request);
    this.activityError.set('');
    this.audit.getEntityActivity('SUPPORT_REQUEST', this.requestId).subscribe({
      next: response => this.activity.set(response.data || []),
      error: error => this.activityError.set(error?.error?.message || 'Unable to load request activity.'),
    });
  }

  canUpdateStatus(item: SupportRequestDetail): boolean {
    return this.permissions.hasOrganizationPermission('SUPPORT_WORK_QUEUE') &&
      item.status !== 'CLOSED' && item.status !== 'ESCALATED' && item.status !== 'RESOLVED';
  }

  canAddInternalNote(): boolean {
    return this.permissions.hasOrganizationPermission('SUPPORT_WORK_QUEUE') &&
      this.permissions.hasOrganizationPermission('SUPPORT_ADD_INTERNAL_NOTE');
  }

  postComment(): void {
    const item = this.request();
    const value = this.commentForm.getRawValue();
    const body = value.body.trim();
    if (!item || item.status === 'CLOSED' || !body || this.commentForm.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.support.addComment(this.requestId, { body, internalNote: this.canAddInternalNote() && value.internalNote })
      .pipe(finalize(() => this.saving.set(false))).subscribe({
        next: response => { this.showRequest(response.data); this.commentForm.reset(); },
        error: error => this.error.set(error?.error?.message || 'Unable to post the comment.'),
      });
  }

  updateStatus(): void {
    const item = this.request();
    const { status, note } = this.statusForm.getRawValue();
    if (!item || !this.canUpdateStatus(item) || !status || !this.editableStatuses.includes(status) || this.statusForm.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.support.updateStatus(this.requestId, { status, note: note.trim() || undefined })
      .pipe(finalize(() => this.saving.set(false))).subscribe({
        next: response => { this.showRequest(response.data); this.statusForm.reset(); this.notice.set('Status updated.'); },
        error: error => this.error.set(error?.error?.message || 'Unable to update the status.'),
      });
  }

  assign(): void {
    if (!this.canAssign() || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.support.assign(this.requestId, { agentUserId: this.assignForm.controls.agentUserId.value || null }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { this.showRequest(response.data); this.notice.set('Assignment updated.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to assign this request.'),
    });
  }

  resolve(): void {
    if (!this.canResolve() || this.resolveForm.invalid || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    const value = this.resolveForm.getRawValue();
    this.support.resolve(this.requestId, { resolutionNotes: value.resolutionNotes, rootCauseCategory: value.rootCauseCategory || undefined }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { this.showRequest(response.data); this.notice.set('Resolution recorded.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to resolve this request.'),
    });
  }

  close(): void {
    const request = this.request();
    if (!request || !this.canClose(request) || this.saving() || !confirm('Close this resolved request?')) return;
    this.saving.set(true);
    this.support.close(this.requestId).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { this.showRequest(response.data); this.notice.set('Request closed.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to close this request.'),
    });
  }

  escalate(): void {
    const projectId = this.escalateForm.controls.targetProjectId.value;
    if (!this.canEscalate() || !this.permissions.hasProjectPermission(projectId, 'PROJECT_VIEW') || this.saving()) return;
    this.saving.set(true);
    this.support.escalate(this.requestId, projectId).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { this.showRequest(response.data); this.notice.set('Request escalated to a project ticket.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to escalate this request.'),
    });
  }
}
