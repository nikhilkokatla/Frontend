import { Component, OnInit, effect, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ProjectMember } from '../../core/models/project.model';
import { CreateTicketRequest, TicketDetail, TicketPriority, TicketType } from '../../core/models/ticket.model';
import { OrganizationService, ProjectMemberService, TicketCollaborationService, TicketService } from '../../core/services/api-services';
import { ActiveProjectContext, PermissionStore } from '../../core/services/permission-store.service';
interface ParentOption { id: string; ticketKey: string; title: string; type: TicketType; }

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="page">
      <header><nav><a routerLink="/projects">Projects</a> / {{selectedProject()?.projectKey || 'Tickets'}} / Create</nav><h1>Create ticket</h1></header>
      @if (error()) { <div class="notice error" role="alert">{{ error() }}</div> }
      @if (createdTicketId()) { <div class="notice success" role="status">Ticket created. @if(canViewCreatedTicket()){<a [routerLink]="['/tickets',createdTicketId()]">Open ticket</a>}@else{<span>You do not have permission to view ticket details.</span>}</div> }
      @if (!activeProject()) { <div class="notice" role="status">Switch to a project role before creating a ticket.</div> }
      @else if (!canCreateInActiveProject()) { <div class="notice error" role="status">The active project role cannot create tickets. Switch to a project role with ticket creation permission.</div> }
      <form [formGroup]="form" (ngSubmit)="submit()">
        <section class="section"><h2>Work item details</h2><div class="fields">
          <label>Project<input [value]="projectDisplayName()" readonly><input type="hidden" formControlName="projectId"></label>
          <label>Type<select formControlName="type"><option value="">Select type</option>@for(type of ticketTypes;track type){<option [value]="type">{{typeLabel(type)}}</option>}</select></label>
          <label class="wide">Title<input formControlName="title" maxlength="250" placeholder="Short, actionable summary"></label>
          <label class="wide">Description<textarea formControlName="description" maxlength="20000" rows="6" placeholder="Describe the work"></textarea></label>
          <label>Priority<select formControlName="priority"><option value="">Use project default</option><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select></label>
          @if (canAssign()) { <label>Assignee<select formControlName="assigneeUserId"><option value="">Unassigned</option>@for(member of members();track member.userId){<option [value]="member.userId">{{member.fullName}} · {{member.email}}</option>}</select></label> }
          <label>Parent ticket<select formControlName="parentTicketId"><option value="">No parent</option>@for(parent of parentTickets();track parent.id){<option [value]="parent.id">{{parent.ticketKey}} · {{parent.title}}</option>}</select></label>
          <label>Story points<input type="number" min="0" formControlName="storyPoints"></label>
          <label>Due date<input type="date" formControlName="dueDate"></label>
          <label class="wide">Labels<input formControlName="labels" placeholder="Separate labels with commas"></label>
        </div></section>
        <section class="section"><h2>Attachments</h2><label class="file-label">Add files<input type="file" multiple (change)="selectFiles($event)"></label>@if(maxAttachmentMb()){<small>Organization limit: {{maxAttachmentMb()}} MB per file</small>}@if(files().length){<ul>@for(file of files();track file.name+file.lastModified){<li>{{file.name}} <small>({{file.size|number}} bytes)</small> <button type="button" (click)="removeFile(file)">Remove</button></li>}</ul>}</section>
        <div class="actions"><a class="secondary" routerLink="/tickets">Cancel</a><button class="primary" type="submit" [disabled]="!canCreateInActiveProject() || form.invalid || submitting()">{{submitting()?'Creating...':'Create ticket'}}</button></div>
      </form>
    </section>`,
  styles: [`
    .page header{margin-bottom:20px}.page nav{font-size:12px;color:var(--text-secondary)}.page nav a{color:inherit;text-decoration:none}h1{font-size:26px;margin:6px 0}.section{border-top:1px solid var(--border-color);padding:18px 0}.section h2{font-size:16px;margin:0 0 15px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}.fields label,.file-label{display:grid;gap:7px;font-size:13px;font-weight:650}.fields input,.fields select,.fields textarea{width:100%;height:43px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px;background:var(--surface-color)}.fields textarea{height:auto;padding:10px;resize:vertical}.wide{grid-column:1/-1}.section small{font-size:11px;color:var(--text-secondary)}.section ul{list-style:none;padding:0}.section li{display:flex;align-items:center;gap:8px;padding:6px 0;font-size:13px}.section li button{border:0;background:none;color:var(--error-color)}.actions{display:flex;justify-content:flex-end;gap:10px;padding:18px 0}.primary,.secondary{height:40px;padding:0 15px;border-radius:var(--radius);font-weight:700}.primary{border:0;background:var(--primary-color);color:#fff}.primary:disabled{opacity:.55}.secondary{display:inline-flex;align-items:center;border:1px solid var(--input-border-color);background:var(--surface-color);color:var(--text-secondary);text-decoration:none}.notice{padding:12px;border-radius:var(--radius);margin:12px 0}.error{background:var(--error-bg);color:var(--error-color)}.success{background:var(--success-bg);color:var(--success-color)}@media(max-width:700px){.fields{grid-template-columns:1fr}.wide{grid-column:auto}}
  `]
})
export class TicketCreateComponent implements OnInit {
  readonly members = signal<ProjectMember[]>([]);
  readonly parentTickets = signal<ParentOption[]>([]);
  readonly files = signal<File[]>([]);
  readonly maxAttachmentMb = signal<number | null>(null);
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly createdTicketId = signal('');
  readonly ticketTypes: TicketType[] = ['EPIC', 'STORY', 'TASK', 'SUBTASK', 'BUG', 'TECHNICAL_TASK'];
  readonly form;

  constructor(
    fb: FormBuilder,
    private memberService: ProjectMemberService,
    private ticketService: TicketService,
    private collaboration: TicketCollaborationService,
    private organizationService: OrganizationService,
    private router: Router,
    private permissions: PermissionStore,
  ) {
    this.form = fb.nonNullable.group({
      projectId: ['', Validators.required],
      type: ['' as TicketType | '', Validators.required],
      title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(250)]],
      description: ['', Validators.maxLength(20000)],
      priority: ['' as TicketPriority | ''],
      assigneeUserId: [''],
      parentTicketId: [''],
      storyPoints: [''],
      dueDate: [''],
      labels: [''],
    });
    this.form.controls.projectId.disable();
    effect(() => {
      const active = this.permissions.activeProject();
      untracked(() => this.applyActiveProject(active));
    });
  }

  ngOnInit(): void {
    this.organizationService.get().subscribe({ next: response => this.maxAttachmentMb.set(response.data.settings?.maxAttachmentMb ?? null) });
  }

  activeProject(): ActiveProjectContext | null { return this.permissions.activeProject(); }
  selectedProject(): ActiveProjectContext | null { return this.activeProject(); }
  projectDisplayName(): string {
    const active = this.activeProject();
    return active ? `${active.projectKey} · ${active.projectName}` : 'No active project role';
  }
  typeLabel(type: string): string { return type.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()); }

  canCreateInActiveProject(): boolean {
    const active = this.permissions.activeProject();
    return !!active && active.projectId === this.form.controls.projectId.value &&
      active.effectiveProjectPermissions.includes('TICKET_CREATE');
  }

  canAssign(): boolean {
    const active = this.permissions.activeProject();
    return !!active && active.projectId === this.form.controls.projectId.value &&
      active.effectiveProjectPermissions.includes('TICKET_ASSIGN');
  }

  canViewCreatedTicket(): boolean {
    const active = this.permissions.activeProject();
    return !!active && active.projectId === this.form.controls.projectId.value &&
      active.effectiveProjectPermissions.includes('TICKET_VIEW');
  }

  private lastActiveProject: ActiveProjectContext | null | undefined;

  private applyActiveProject(active: ActiveProjectContext | null): void {
    if (this.lastActiveProject === active) return;
    this.lastActiveProject = active;
    this.form.controls.projectId.setValue(active?.projectId || '');
    this.form.controls.projectId.disable();
    this.form.patchValue({ type: '', priority: '', assigneeUserId: '', parentTicketId: '', storyPoints: '', dueDate: '', labels: '' });
    this.members.set([]);
    this.parentTickets.set([]);
    this.error.set('');
    if (active) this.loadProjectFields();
  }

  loadProjectFields(): void {
    const active = this.permissions.activeProject();
    const projectId = active?.projectId || '';
    this.form.patchValue({ assigneeUserId: '', parentTicketId: '' });
    this.members.set([]);
    this.parentTickets.set([]);
    if (!active || projectId !== this.form.controls.projectId.value ||
      !active.effectiveProjectPermissions.includes('TICKET_CREATE')) return;
    if (this.canAssign()) {
      this.memberService.getMembers(projectId).subscribe({
        next: response => {
          if (this.form.controls.projectId.value === projectId) this.members.set(response.data || []);
        },
        error: error => this.error.set(error?.error?.message || 'Unable to load project members.'),
      });
    }
    if (this.permissions.hasProjectPermission(projectId, 'TICKET_VIEW')) {
      this.ticketService.getTickets({ projectId, page: 0, size: 100 }).subscribe({
        next: response => {
          if (this.form.controls.projectId.value === projectId) {
            this.parentTickets.set((response.data?.content || []).map(({ id, ticketKey, title, type }) => ({ id, ticketKey, title, type })));
          }
        },
      });
    }
  }

  selectFiles(event: Event): void {
    const input = event.target as HTMLInputElement;
    const selected = Array.from(input.files || []);
    const maxBytes = (this.maxAttachmentMb() || Number.MAX_SAFE_INTEGER) * 1024 * 1024;
    const accepted = selected.filter(file => file.size <= maxBytes);
    if (accepted.length !== selected.length) this.error.set(`A selected file exceeds the organization limit of ${this.maxAttachmentMb()} MB.`);
    this.files.update(files => [...files, ...accepted]);
    input.value = '';
  }

  removeFile(file: File): void { this.files.update(files => files.filter(item => item !== file)); }

  submit(): void {
    const active = this.permissions.activeProject();
    if (!active || !this.canCreateInActiveProject() || this.form.invalid || this.submitting()) { this.form.markAllAsTouched(); return; }
    this.submitting.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    const request: CreateTicketRequest = {
      projectId: active.projectId,
      type: value.type as TicketType,
      title: value.title,
      description: value.description || undefined,
      priority: value.priority ? value.priority as TicketPriority : undefined,
      assigneeUserId: this.canAssign() ? value.assigneeUserId || undefined : undefined,
      parentTicketId: value.parentTicketId || undefined,
      storyPoints: value.storyPoints === '' ? undefined : Number(value.storyPoints),
      dueDate: value.dueDate || undefined,
      labels: value.labels.split(',').map(label => label.trim()).filter(Boolean),
    };
    this.ticketService.create(request).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: response => {
        const created: TicketDetail = response.data;
        this.createdTicketId.set(created.id);
        this.uploadNext(created.id, 0);
      },
      error: error => this.error.set(error?.error?.message || 'Unable to create ticket.'),
    });
  }

  private uploadNext(ticketId: string, index: number): void {
    if (index >= this.files().length) {
      if (this.canViewCreatedTicket()) void this.router.navigate(['/tickets', ticketId]);
      return;
    }
    this.collaboration.uploadAttachment(ticketId, this.files()[index]).subscribe({
      next: () => this.uploadNext(ticketId, index + 1),
      error: error => this.error.set(`Ticket created, but attachment upload failed: ${error?.error?.message || 'Upload error'}`),
    });
  }
}
