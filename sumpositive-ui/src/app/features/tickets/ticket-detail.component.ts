import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ProjectMember } from '../../core/models/project.model';
import { TicketActivity, TicketDetail, TicketStatus } from '../../core/models/ticket.model';
import { OrganizationService, ProjectMemberService, TicketCollaborationService, TicketService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

const allowedTransitions: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ['ASSIGNED', 'IN_PROGRESS', 'CLOSED'],
  ASSIGNED: ['OPEN', 'IN_PROGRESS', 'CLOSED'],
  IN_PROGRESS: ['OPEN', 'IN_REVIEW', 'RESOLVED', 'CLOSED'],
  IN_REVIEW: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['IN_PROGRESS', 'CLOSED'],
  CLOSED: ['OPEN'],
};

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <section class="detail">
      @if (error()) { <div class="notice error" role="alert">{{ error() }}</div> }
      @if (notice()) { <div class="notice success" role="status">{{ notice() }}</div> }
      @if (loading()) { <p class="muted">Loading ticket...</p> }
      @if (ticket(); as item) {
        <header><nav><a routerLink="/tickets">Tickets</a> / {{item.ticketKey}}</nav><div class="title-row"><div><h1>{{item.ticketKey}} · {{item.title}}</h1><a [routerLink]="['/projects',item.projectId]">{{item.projectKey}} · {{item.projectName}}</a></div><div class="heading-actions">@if(hasPermission('TICKET_EDIT')){<a class="secondary" [routerLink]="['/tickets',item.id,'edit']">Edit</a>}@if(hasPermission('TICKET_DELETE')){<button class="danger" type="button" (click)="deleteTicket()">Delete</button>}</div></div></header>
        <div class="layout">
          <main class="main-column">
            <section class="section"><h2>Description</h2><p class="description">{{item.description || 'No description'}}</p><div class="facts"><span>{{typeLabel(item.type)}}</span><span>{{item.priority}}</span><span>{{item.status.replaceAll('_',' ')}}</span>@if(item.storyPoints!==null){<span>{{item.storyPoints}} points</span>}@for(label of item.labels;track label){<span class="label">{{label}}</span>}</div>
              @if(item.parentTicket){<p class="parent">Parent: <a [routerLink]="['/tickets',item.parentTicket.id]">{{item.parentTicket.ticketKey}} · {{item.parentTicket.title}}</a></p>}
            </section>
            <section class="section"><div class="section-heading"><h2>Comments</h2><span>{{comments().length}}</span></div>@for(comment of comments();track comment.id){<article class="comment"><div><strong>{{comment.authorFullName}}</strong><time>{{comment.createdAt|date:'medium'}}</time></div><p>{{comment.body}}</p></article>}@empty{<p class="muted">No comments yet.</p>}@if(hasPermission('TICKET_VIEW')){<label class="comment-box"><span>Add a comment</span><textarea [(ngModel)]="commentText" maxlength="10000" rows="3"></textarea></label><button class="primary" type="button" [disabled]="!commentText.trim() || saving()" (click)="addComment()">Add comment</button>}</section>
            <section class="section"><div class="section-heading"><h2>Attachments</h2><span>{{attachments().length}}</span></div>@for(file of attachments();track file.id){<div class="file-row"><span>{{file.fileName}}</span><small>{{file.fileSizeBytes|number}} bytes · {{file.uploadedByFullName}}</small>@if(hasPermission('TICKET_EDIT')){<button class="danger" type="button" (click)="removeAttachment(file.id)">Remove</button>}</div>}@empty{<p class="muted">No attachments.</p>}@if(hasPermission('TICKET_VIEW')){<label class="file-upload">Upload attachment<input type="file" (change)="upload($event)"></label>}</section>
            <section class="section"><h2>Activity</h2>@for(activity of activities();track activity.id){<article class="activity"><div><strong>{{activity.actorFullName}}</strong><span>{{activity.actionType}} @if(activity.fieldName){ · {{activity.fieldName}} }</span></div><time>{{activity.createdAt|date:'medium'}}</time></article>}@empty{<p class="muted">No ticket activity is available.</p>}</section>
          </main>
          <aside class="side-column">
            <section class="section"><h2>Details</h2><dl><div><dt>Reporter</dt><dd>{{item.reporter?.fullName || 'Not available'}}</dd></div><div><dt>Assignee</dt><dd>{{item.assignee?.fullName || 'Unassigned'}}</dd></div><div><dt>Due date</dt><dd>{{item.dueDate || 'Not set'}}</dd></div><div><dt>Created</dt><dd>{{item.createdAt|date:'medium'}}</dd></div><div><dt>Updated</dt><dd>{{item.updatedAt|date:'medium'}}</dd></div></dl>
              @if(hasPermission('TICKET_ASSIGN')){<label>Assign to project member<select [value]="item.assignee?.id || ''" (change)="assign($event)"><option value="">Unassigned</option>@for(member of members();track member.userId){<option [value]="member.userId">{{member.fullName}}</option>}</select></label>}
              @if(hasPermission('TICKET_CHANGE_STATUS') && nextStatuses().length){<label>Next status<select [value]="targetStatus()" (change)="targetStatus.set($any($event.target).value)"><option value="">Select transition</option>@for(status of nextStatuses();track status){<option [value]="status">{{status.replaceAll('_',' ')}}</option>}</select></label><label>Transition comment <span class="optional">Optional</span><textarea [(ngModel)]="transitionComment" rows="2" maxlength="1000"></textarea></label><button class="primary" type="button" [disabled]="!targetStatus() || saving()" (click)="changeStatus()">Update status</button>}
              <button class="watch" type="button" (click)="toggleWatch()">{{item.watchedByCurrentUser ? 'Unwatch ticket' : 'Watch ticket'}} · {{item.watchersCount}}</button>
            </section>
          </aside>
        </div>
      }
    </section>`,
  styles: [`
    .detail header{margin-bottom:20px}.detail header nav{font-size:12px;color:#526071}.detail header nav a{color:inherit;text-decoration:none}.title-row{display:flex;justify-content:space-between;align-items:flex-end;gap:14px}.title-row h1{font-size:24px;margin:6px 0}.title-row a{font-size:13px}.heading-actions{display:flex;gap:8px}.layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:24px}.main-column,.side-column{min-width:0}.section{padding:18px 0;border-top:1px solid #dce2eb}.section h2{font-size:15px;margin:0 0 12px}.section-heading{display:flex;justify-content:space-between;align-items:center}.section-heading span,.optional{font-size:11px;color:#526071}.description{white-space:pre-wrap;line-height:1.6}.facts{display:flex;flex-wrap:wrap;gap:7px}.facts span{font-size:11px;background:#edf1f3;padding:5px 7px;border-radius:4px;color:#34484f}.facts .label{background:#e5efeb;color:#12695a}.parent{font-size:13px}.comment{padding:12px 0;border-bottom:1px solid #edf0f4}.comment>div{display:flex;justify-content:space-between;gap:10px;font-size:12px}.comment time,.file-row small,.activity time{font-size:11px;color:#526071}.comment p{white-space:pre-wrap;margin:8px 0 0;font-size:13px}.comment-box,.side-column label,.file-upload{display:grid;gap:6px;font-size:12px;font-weight:650;margin:12px 0}.comment textarea,.side-column textarea,.side-column select{width:100%;border:1px solid #cbd4dc;border-radius:5px;padding:8px;background:#fff}.file-upload input{margin-top:5px}.file-row,.activity{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #edf0f4;font-size:12px}.file-row small{margin-left:auto}.activity div{display:grid;gap:3px}.activity div span{font-size:12px;color:#526071}.side-column dl{margin:0 0 16px}.side-column dl div{display:grid;grid-template-columns:100px 1fr;padding:7px 0;border-top:1px solid #edf0f4;font-size:12px}.side-column dt{color:#526071}.side-column dd{margin:0}.primary,.secondary,.danger,.watch{min-height:36px;padding:0 12px;border-radius:5px;font-weight:650;font-size:12px}.primary{border:0;background:#3069a8;color:#fff}.primary:disabled{opacity:.55}.secondary{display:inline-flex;align-items:center;border:1px solid #cbd4dc;background:#fff;color:#2d3b45;text-decoration:none}.danger{border:1px solid #e6c6c6;background:#fff;color:#a61b1b}.watch{margin-top:14px;border:1px solid #cbd4dc;background:#fff;color:#2d3b45;width:100%}.notice{padding:11px;border-radius:5px;margin:12px 0;font-size:12px}.error{background:#fdeaea;color:#a61b1b}.success{background:#e7f5ed;color:#18794e}.muted{color:#526071;font-size:12px}.optional{font-weight:400}
    @media(max-width:850px){.layout{grid-template-columns:1fr}.side-column{order:-1}}@media(max-width:600px){.title-row{align-items:flex-start;flex-direction:column}.facts{gap:5px}.file-row{flex-wrap:wrap}.file-row small{margin:0}}
  `]
})
export class TicketDetailComponent implements OnInit {
  readonly ticket = signal<TicketDetail | null>(null);
  readonly comments = signal<TicketDetail['comments']>([]);
  readonly attachments = signal<TicketDetail['attachments']>([]);
  readonly activities = signal<TicketActivity[]>([]);
  readonly members = signal<ProjectMember[]>([]);
  readonly error = signal('');
  readonly notice = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly ticketId: string;
  readonly targetStatus = signal<TicketStatus | ''>('');
  readonly nextStatuses = signal<TicketStatus[]>([]);
  commentText = '';
  transitionComment = '';
  private uploadLimitMb: number | null = null;

  constructor(
    route: ActivatedRoute,
    private ticketService: TicketService,
    private collaboration: TicketCollaborationService,
    private memberService: ProjectMemberService,
    private organizationService: OrganizationService,
    readonly permission: PermissionStore,
  ) { this.ticketId = route.snapshot.paramMap.get('ticketId') || ''; }

  ngOnInit(): void { this.load(); }

  hasPermission(code: string): boolean {
    const projectId = this.ticket()?.projectId;
    return !!projectId && this.permission.hasProjectPermission(projectId, code);
  }

  typeLabel(type: string): string { return type.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()); }

  load(): void {
    this.loading.set(true);
    this.ticketService.getTicket(this.ticketId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        const ticket = response.data;
        this.ticket.set(ticket);
        this.comments.set(ticket.comments || []);
        this.attachments.set(ticket.attachments || []);
        this.activities.set(ticket.activities || []);
        this.setTransitions(ticket.status);
        this.memberService.getMembers(ticket.projectId).subscribe({ next: members => this.members.set(members.data || []) });
        this.organizationService.get().subscribe({ next: organization => this.uploadLimitMb = organization.data.settings?.maxAttachmentMb ?? null });
        this.collaboration.getActivity(this.ticketId).subscribe({ next: activities => this.activities.set(activities.data || []) });
      },
      error: error => this.error.set(error?.error?.message || 'Unable to load ticket.'),
    });
  }

  setTransitions(status: TicketStatus): void {
    const transitions: Record<TicketStatus, TicketStatus[]> = {
      OPEN: ['ASSIGNED', 'IN_PROGRESS', 'CLOSED'],
      ASSIGNED: ['OPEN', 'IN_PROGRESS', 'CLOSED'],
      IN_PROGRESS: ['OPEN', 'IN_REVIEW', 'RESOLVED', 'CLOSED'],
      IN_REVIEW: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
      RESOLVED: ['IN_PROGRESS', 'CLOSED'],
      CLOSED: ['OPEN'],
    };
    this.nextStatuses.set(transitions[status]);
    this.targetStatus.set('');
  }

  addComment(): void {
    const body = this.commentText.trim();
    if (!body || this.saving()) return;
    this.saving.set(true);
    this.collaboration.addComment(this.ticketId, { body, internalNote: false }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.commentText = ''; this.load(); },
      error: error => this.error.set(error?.error?.message || 'Unable to add comment.'),
    });
  }

  upload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (this.uploadLimitMb && file.size > this.uploadLimitMb * 1024 * 1024) {
      this.error.set(`File exceeds the organization limit of ${this.uploadLimitMb} MB.`);
      input.value = '';
      return;
    }
    this.error.set('');
    this.collaboration.uploadAttachment(this.ticketId, file).subscribe({ next: () => this.load(), error: error => this.error.set(error?.error?.message || 'Unable to upload attachment.') });
    input.value = '';
  }

  assign(event: Event): void {
    const assigneeUserId = (event.target as HTMLSelectElement).value || null;
    this.ticketService.assign(this.ticketId, { assigneeUserId }).subscribe({ next: () => this.load(), error: error => this.error.set(error?.error?.message || 'Unable to update assignee.') });
  }

  changeStatus(): void {
    const status = this.targetStatus();
    if (!status || !this.hasPermission('TICKET_CHANGE_STATUS')) return;
    this.saving.set(true);
    this.ticketService.updateStatus(this.ticketId, { status, comment: this.transitionComment || undefined }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { this.ticket.set(response.data); this.setTransitions(response.data.status); this.transitionComment = ''; this.load(); },
      error: error => this.error.set(error?.error?.message || 'Unable to change ticket status.'),
    });
  }

  toggleWatch(): void {
    const operation = this.ticket()?.watchedByCurrentUser ? this.collaboration.unwatch(this.ticketId) : this.collaboration.watch(this.ticketId);
    operation.subscribe({ next: () => this.load(), error: error => this.error.set(error?.error?.message || 'Unable to update watch status.') });
  }

  removeAttachment(attachmentId: string): void {
    if (!this.hasPermission('TICKET_EDIT') || !confirm('Remove this attachment?')) return;
    this.collaboration.deleteAttachment(this.ticketId, attachmentId).subscribe({ next: () => this.load(), error: error => this.error.set(error?.error?.message || 'Unable to remove attachment.') });
  }

  deleteTicket(): void {
    if (!this.hasPermission('TICKET_DELETE') || !confirm(`Delete ${this.ticket()?.ticketKey}?`)) return;
    this.ticketService.delete(this.ticketId).subscribe({ next: () => { window.history.back(); }, error: error => this.error.set(error?.error?.message || 'Unable to delete ticket.') });
  }
}
