import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PermissionStore } from '../../core/services/permission-store.service';
import { ProjectMember } from '../../core/models/project.model';
import { TicketDetail, TicketType, UpdateTicketRequest } from '../../core/models/ticket.model';
import { ProjectMemberService, TicketService } from '../../core/services/api-services';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="page">
      <header><nav><a routerLink="/tickets">Tickets</a> / <a [routerLink]="['/tickets',ticketId]">{{ticket()?.ticketKey || 'Ticket'}}</a> / Edit</nav><h1>Edit ticket</h1></header>
      @if (loading()) { <p class="muted">Loading ticket...</p> }
      @if (error()) { <div class="error" role="alert">{{ error() }}</div> }
      @if (ticket(); as current) {
        <form [formGroup]="form" (ngSubmit)="save()">
          <div class="fields">
            <label>Ticket type<select formControlName="type">@for(type of ticketTypes;track type){<option [value]="type">{{typeLabel(type)}}</option>}</select></label>
            <label>Priority<select formControlName="priority"><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select></label>
            <label class="wide">Title<input formControlName="title" maxlength="250"></label>
            <label class="wide">Description<textarea formControlName="description" maxlength="20000" rows="7"></textarea></label>
            @if (canAssign()) { <label>Assignee<select formControlName="assigneeUserId"><option value="">Unassigned</option>@for(member of members();track member.userId){<option [value]="member.userId">{{member.fullName}} · {{member.email}}</option>}</select></label> }
            <label>Parent ticket<select formControlName="parentTicketId"><option value="">No parent</option>@for(item of parentTickets();track item.id){<option [value]="item.id">{{item.ticketKey}} · {{item.title}}</option>}</select></label>
            <label>Story points<input type="number" min="0" formControlName="storyPoints"></label>
            <label>Due date<input type="date" formControlName="dueDate"></label>
            <label class="wide">Labels<input formControlName="labels" placeholder="Separate labels with commas"></label>
          </div>
          <div class="actions"><a class="secondary" [routerLink]="['/tickets',ticketId]">Cancel</a><button class="primary" type="submit" [disabled]="form.invalid || saving()">{{saving()?'Saving...':'Save changes'}}</button></div>
        </form>
      }
    </section>`,
  styles: [`
    .page header{margin-bottom:20px}.page nav{font-size:12px;color:var(--text-secondary)}.page nav a{color:inherit;text-decoration:none}h1{font-size:26px;margin:6px 0}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.fields label{display:grid;gap:7px;font-size:13px;font-weight:650}.fields input,.fields select,.fields textarea{width:100%;height:44px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px;background:var(--surface-color)}.fields textarea{height:auto;padding:10px;resize:vertical}.wide{grid-column:1/-1}.actions{display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:18px}.primary,.secondary{height:40px;padding:0 15px;border-radius:var(--radius);font-weight:700}.primary{border:0;background:var(--primary-color);color:#fff}.primary:disabled{opacity:.55}.secondary{display:inline-flex;align-items:center;border:1px solid var(--input-border-color);color:var(--text-secondary);text-decoration:none}.error{padding:12px;background:var(--error-bg);color:var(--error-color);border-radius:var(--radius)}.muted{color:var(--text-secondary)}@media(max-width:700px){.fields{grid-template-columns:1fr}.wide{grid-column:auto}}
  `]
})
export class TicketEditComponent implements OnInit {
  readonly ticketId: string;
  readonly ticket = signal<TicketDetail | null>(null);
  readonly members = signal<ProjectMember[]>([]);
  readonly parentTickets = signal<Array<{id:string;ticketKey:string;title:string}>>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly ticketTypes: TicketType[] = ['EPIC', 'STORY', 'TASK', 'SUBTASK', 'BUG', 'TECHNICAL_TASK'];
  readonly form;

  constructor(fb: FormBuilder, route: ActivatedRoute, private tickets: TicketService, private projectMembers: ProjectMemberService, private router: Router, private permissions: PermissionStore) {
    this.ticketId = route.snapshot.paramMap.get('ticketId') || '';
    this.form = fb.nonNullable.group({
      type: ['TASK' as TicketType, Validators.required],
      title: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(250)]],
      description: ['', Validators.maxLength(20000)],
      priority: ['MEDIUM' as TicketDetail['priority'], Validators.required],
      assigneeUserId: [''],
      parentTicketId: [''],
      storyPoints: [''],
      dueDate: [''],
      labels: [''],
    });
  }

  ngOnInit(): void {
    this.loading.set(true);
    this.tickets.getTicket(this.ticketId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        const ticket = response.data;
        this.ticket.set(ticket);
        this.form.patchValue({ type: ticket.type, title: ticket.title, description: ticket.description || '', priority: ticket.priority, assigneeUserId: ticket.assignee?.id || '', parentTicketId: ticket.parentTicket?.id || '', storyPoints: ticket.storyPoints == null ? '' : String(ticket.storyPoints), dueDate: ticket.dueDate || '', labels: ticket.labels.join(', ') });
        if (this.canAssign()) this.projectMembers.getMembers(ticket.projectId).subscribe({ next: members => this.members.set(members.data || []) });
        this.tickets.getTickets({ projectId: ticket.projectId, size: 100 }).subscribe({ next: result => this.parentTickets.set((result.data?.content || []).filter(item => item.id !== ticket.id).map(item => ({ id: item.id, ticketKey: item.ticketKey, title: item.title }))) });
      },
      error: error => this.error.set(error?.error?.message || 'Unable to load ticket.'),
    });
  }

  typeLabel(type: string): string { return type.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()); }

  canAssign(): boolean {
    const ticket = this.ticket();
    return !!ticket && this.permissions.hasProjectPermission(ticket.projectId, 'TICKET_ASSIGN');
  }

  save(): void {
    const ticket = this.ticket();
    if (!ticket || !this.permissions.hasProjectPermission(ticket.projectId, 'TICKET_EDIT') || this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    const request: UpdateTicketRequest = {
      type: value.type,
      title: value.title,
      description: value.description || undefined,
      priority: value.priority,
      assigneeUserId: this.canAssign() ? value.assigneeUserId || undefined : ticket.assignee?.id,
      parentTicketId: value.parentTicketId || undefined,
      storyPoints: value.storyPoints === '' ? undefined : Number(value.storyPoints),
      dueDate: value.dueDate || undefined,
      labels: value.labels.split(',').map(label => label.trim()).filter(Boolean),
    };
    this.tickets.update(this.ticketId, request).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => void this.router.navigate(['/tickets', this.ticketId]),
      error: error => this.error.set(error?.error?.message || 'Unable to save ticket changes.'),
    });
  }
}
