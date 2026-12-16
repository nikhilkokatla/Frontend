import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PageResponse } from '../../core/models/api.model';
import { ProjectCard } from '../../core/models/project.model';
import { SupportQueueMetrics } from '../../core/models/support.model';
import { TicketSummary } from '../../core/models/ticket.model';
import { ItSupportService, ProjectService, TicketService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

interface Row {
  id: string;
  name?: string;
  title?: string;
  subject?: string;
  projectKey?: string;
  projectId?: string;
  ticketKey?: string;
  requestNumber?: string;
  status?: string;
  priority?: string;
  category?: string;
  type?: string;
  action?: string;
  summary?: string;
  entityType?: string;
  updatedAt?: string;
  createdAt?: string;
  dueDate?: string | null;
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <section class="page">
      <header><div><nav>{{breadcrumb}}</nav><h1>{{title}}</h1></div>@if(canCreate()){<a class="primary" [routerLink]="createRoute()">{{title==='IT Support'?'Raise request':'Create '+(title==='Projects'?'project':'ticket')}}</a>}</header>
      @if (title === 'Tickets') {
        <form class="toolbar" (ngSubmit)="openTicketByKey()">
          <input name="ticketKey" [(ngModel)]="ticketKey" aria-label="Ticket key" placeholder="Ticket key">
          <button class="secondary" type="submit" [disabled]="!ticketKey.trim() || findingTicket()">Open ticket</button>
        </form>
      }
      @if (supportStats(); as stats) {
        <p>Open {{ stats.openRequests }} · In progress {{ stats.inProgressRequests }} · Waiting on user {{ stats.waitingOnUserRequests }} · Unassigned {{ stats.unassignedRequests }} · SLA breached {{ stats.slaBreachedRequests }} · Resolved today {{ stats.resolvedTodayCount }}</p>
      }
      @if (statsError()) { <p role="alert">{{ statsError() }}</p> }
      <div class="toolbar"><input [(ngModel)]="search" [placeholder]="'Search '+title.toLowerCase()" (keyup.enter)="applyFilters()">
        @if(title==='Tickets'){<select [(ngModel)]="statusFilter"><option value="">All statuses</option>@for(status of ticketStatuses;track status){<option [value]="status">{{statusLabel(status)}}</option>}</select><select [(ngModel)]="priorityFilter"><option value="">All priorities</option>@for(priority of priorities;track priority){<option [value]="priority">{{priority}}</option>}</select>}
        @if(title==='IT Support'){<select [(ngModel)]="statusFilter"><option value="">All statuses</option>@for(status of supportStatuses;track status){<option [value]="status">{{statusLabel(status)}}</option>}</select><select [(ngModel)]="priorityFilter"><option value="">All priorities</option>@for(priority of priorities;track priority){<option [value]="priority">{{priority}}</option>}</select>}
        <button class="secondary" type="button" (click)="applyFilters()">Apply</button>
      </div>
      @if (error()) { <div class="error" role="alert">{{error()}}</div> }
      @if (loading()) { <p class="muted">Loading {{title.toLowerCase()}}...</p> }
      <section class="table">
        <div class="thead"><span>{{primaryColumn}}</span><span>{{secondaryColumn}}</span><span>Status</span><span>Priority / updated</span></div>
        @for(row of rows();track row.id){
          @if(rowLink(row).length){<a class="tr" [routerLink]="rowLink(row)"><div><strong>{{row.projectKey||row.ticketKey||row.requestNumber||row.name||row.action||row.id}}</strong><span>{{row.name||row.title||row.subject||row.summary||row.entityType||''}}</span></div><span>{{row.category||row.type||row.projectKey||'—'}}</span><span class="status">{{statusLabel(row.status||'')}}</span><span>{{row.priority||((row.updatedAt||row.createdAt)|date:'mediumDate')||'—'}}</span></a>}
          @else {<article class="tr"><div><strong>{{row.action||row.entityType||row.id}}</strong><span>{{row.summary||row.entityType||''}}</span></div><span>{{row.category||row.type||'—'}}</span><span class="status">{{row.status||'—'}}</span><span>{{(row.createdAt||row.updatedAt)|date:'mediumDate'}}</span></article>}
        } @empty { <p class="empty">No {{title.toLowerCase()}} match these filters.</p> }
      </section>
      <footer class="pagination"><span>{{totalElements()}} results</span><div><button class="secondary" type="button" [disabled]="page()===0 || loading()" (click)="changePage(-1)">Previous</button><span>Page {{page()+1}} of {{totalPages()}}</span><button class="secondary" type="button" [disabled]="page()+1>=totalPages() || loading()" (click)="changePage(1)">Next</button></div></footer>
    </section>`,
  styles: [`
    .page header{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:18px}.page header nav{font-size:12px;color:var(--text-secondary)}h1{font-size:26px;margin:6px 0}.primary,.secondary{height:39px;padding:0 13px;border-radius:var(--radius);font-weight:650;font-size:13px}.primary{display:inline-flex;align-items:center;background:var(--primary-color);color:#fff;text-decoration:none}.secondary{border:1px solid var(--input-border-color);background:var(--surface-color);color:var(--text-secondary)}.secondary:disabled{opacity:.5}.toolbar{display:flex;gap:8px;margin-bottom:14px}.toolbar input,.toolbar select{height:40px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px;background:var(--surface-color)}.toolbar input{flex:1;min-width:170px}.table{border-top:1px solid var(--border-color)}.thead,.tr{display:grid;grid-template-columns:minmax(210px,2fr) minmax(100px,1fr) minmax(100px,.8fr) minmax(110px,1fr);gap:12px;align-items:center}.thead{padding:10px 12px;background:var(--surface-muted);color:var(--text-secondary);font-size:12px;font-weight:700}.tr{min-height:60px;padding:10px 12px;border-bottom:1px solid var(--border-color);color:var(--text-primary);text-decoration:none;font-size:13px}.tr:hover{background:var(--surface-muted)}.tr div{display:grid;gap:4px}.tr strong{color:var(--success-color)}.tr div span{font-size:12px;color:var(--text-secondary)}.status{font-size:12px}.empty,.muted{padding:24px 12px;color:var(--text-secondary)}.error{padding:12px;border-radius:var(--radius);background:var(--error-bg);color:var(--error-color);margin-bottom:12px}.pagination{display:flex;justify-content:space-between;align-items:center;padding:12px 0;color:var(--text-secondary);font-size:12px}.pagination div{display:flex;align-items:center;gap:10px}.pagination button{height:34px;padding:0 11px}
    @media(max-width:700px){.toolbar{flex-wrap:wrap}.toolbar input{flex-basis:100%}.thead{display:none}.tr{grid-template-columns:1fr 1fr}.tr div{grid-column:1/-1}.pagination{gap:10px;flex-wrap:wrap}}
  `]
})
export class WorkspaceListComponent implements OnInit {
  title = 'Workspace';
  search = '';
  ticketKey = '';
  readonly findingTicket = signal(false);
  readonly supportStats = signal<SupportQueueMetrics | null>(null);
  readonly statsError = signal('');
  statusFilter = '';
  priorityFilter = '';
  readonly rows = signal<Row[]>([]);
  readonly error = signal('');
  readonly loading = signal(false);
  readonly page = signal(0);
  readonly totalPages = signal(1);
  readonly totalElements = signal(0);
  readonly ticketStatuses = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'IN_REVIEW', 'RESOLVED', 'CLOSED'];
  readonly supportStatuses = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_USER', 'ESCALATED', 'RESOLVED', 'CLOSED'];
  readonly priorities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private projects: ProjectService,
    private tickets: TicketService,
    private support: ItSupportService,
    readonly permissions: PermissionStore,
  ) { this.title = route.snapshot.data['title'] || 'Workspace'; }

  get breadcrumb(): string { return `Workspace / ${this.title}`; }
  get primaryColumn(): string { return this.title === 'Projects' ? 'Project' : 'Work item'; }
  get secondaryColumn(): string { return this.title === 'Projects' ? 'Department / key' : 'Type / category'; }

  ngOnInit(): void {
    this.load();
    if (this.title === 'IT Support' && this.permissions.hasOrganizationPermission('SUPPORT_WORK_QUEUE')) {
      this.support.getStats().subscribe({
        next: response => this.supportStats.set(response.data),
        error: error => this.statsError.set(error?.error?.message || 'Unable to load support queue metrics.'),
      });
    }
  }

  openTicketByKey(): void {
    const key = this.ticketKey.trim();
    if (!key || this.findingTicket() || !this.permissions.hasAnyProjectPermission('TICKET_VIEW')) return;
    this.error.set('');
    this.findingTicket.set(true);
    this.tickets.getTicketByKey(key).pipe(finalize(() => this.findingTicket.set(false))).subscribe({
      next: ({ data }) => {
        if (this.permissions.hasProjectPermission(data.projectId, 'TICKET_VIEW')) void this.router.navigate(['/tickets', data.id]);
        else this.error.set('You do not have access to this ticket.');
      },
      error: error => this.error.set(error?.error?.message || 'Unable to find that ticket.'),
    });
  }

  canCreate(): boolean {
    if (this.title === 'Projects') return this.permissions.canCreateProject();
    if (this.title === 'Tickets') return this.permissions.hasAnyProjectPermission('TICKET_CREATE');
    if (this.title === 'IT Support') return this.permissions.hasOrganizationPermission('SUPPORT_SUBMIT_REQUEST');
    return false;
  }

  createRoute(): string { return this.title === 'Projects' ? '/projects/create' : this.title === 'Tickets' ? '/tickets/create' : '/it-support/create'; }

  statusLabel(status: string): string { return status ? status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) : '—'; }

  rowLink(row: Row): string[] {
    if (this.title === 'Projects' && this.permissions.hasProjectPermission(row.id, 'PROJECT_VIEW')) return ['/projects', row.id];
    if (this.title === 'Tickets' && row.projectId && this.permissions.hasProjectPermission(row.projectId, 'TICKET_VIEW')) return ['/tickets', row.id];
    if (this.title === 'IT Support') return ['/it-support', row.id];
    return [];
  }

  applyFilters(): void { this.page.set(0); this.load(); }
  changePage(delta: number): void { this.page.update(page => Math.max(0, page + delta)); this.load(); }

  load(): void {
    this.error.set('');
    this.loading.set(true);
    if (this.title === 'Projects') {
      this.projects.getProjects({ search: this.search || undefined, page: this.page(), size: 20 }).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.setPage(response.data),
        error: error => this.error.set(error?.error?.message || 'Unable to load projects.'),
      });
    } else if (this.title === 'Tickets') {
      this.tickets.getTickets({ projectId: this.permissions.activeProject()?.projectId, search: this.search || undefined, status: this.statusFilter || undefined, priority: this.priorityFilter || undefined, page: this.page(), size: 20 }).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.setPage(response.data),
        error: error => this.error.set(error?.error?.message || 'Unable to load tickets.'),
      });
    } else if (this.title === 'IT Support') {
      this.support.getRequests({ search: this.search || undefined, status: this.statusFilter || undefined, priority: this.priorityFilter || undefined, page: this.page(), size: 20 }).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.setPage(response.data),
        error: error => this.error.set(error?.error?.message || 'Unable to load support requests.'),
      });

    } else {
      this.loading.set(false);
    }
  }

  private setPage(data: PageResponse<unknown>): void {
    const rows = (data?.content || []) as Row[];
    this.rows.set(this.title === 'Projects' || this.title === 'Tickets'
      ? rows.filter(row => this.rowLink(row).length)
      : rows);
    this.totalPages.set(Math.max(data?.totalPages || 1, 1));
    this.totalElements.set(data?.totalElements || 0);
  }
}
