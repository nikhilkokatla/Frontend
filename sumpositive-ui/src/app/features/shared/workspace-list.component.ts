import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PageResponse } from '../../core/models/api.model';
import { ProjectCard } from '../../core/models/project.model';
import { SupportRequestSummary } from '../../core/models/support.model';
import { TicketSummary } from '../../core/models/ticket.model';
import { AuditService, ItSupportService, ProjectService, TicketService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

interface Row {
  id: string;
  name?: string;
  title?: string;
  subject?: string;
  projectKey?: string;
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
    .page header{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:18px}.page header nav{font-size:12px;color:#526071}h1{font-size:26px;margin:6px 0}.primary,.secondary{height:39px;padding:0 13px;border-radius:5px;font-weight:650;font-size:13px}.primary{display:inline-flex;align-items:center;background:#3069a8;color:#fff;text-decoration:none}.secondary{border:1px solid #cbd4dc;background:#fff;color:#2d3b45}.secondary:disabled{opacity:.5}.toolbar{display:flex;gap:8px;margin-bottom:14px}.toolbar input,.toolbar select{height:40px;border:1px solid #cbd4dc;border-radius:5px;padding:0 10px;background:#fff}.toolbar input{flex:1;min-width:170px}.table{border-top:1px solid #dce2eb}.thead,.tr{display:grid;grid-template-columns:minmax(210px,2fr) minmax(100px,1fr) minmax(100px,.8fr) minmax(110px,1fr);gap:12px;align-items:center}.thead{padding:10px 12px;background:#edf1f3;color:#526071;font-size:12px;font-weight:700}.tr{min-height:60px;padding:10px 12px;border-bottom:1px solid #dce2eb;color:#141414;text-decoration:none;font-size:13px}.tr:hover{background:#f8faf9}.tr div{display:grid;gap:4px}.tr strong{color:#214f49}.tr div span{font-size:12px;color:#526071}.status{font-size:12px}.empty,.muted{padding:24px 12px;color:#526071}.error{padding:12px;border-radius:5px;background:#fdeaea;color:#a61b1b;margin-bottom:12px}.pagination{display:flex;justify-content:space-between;align-items:center;padding:12px 0;color:#526071;font-size:12px}.pagination div{display:flex;align-items:center;gap:10px}.pagination button{height:34px;padding:0 11px}
    @media(max-width:700px){.toolbar{flex-wrap:wrap}.toolbar input{flex-basis:100%}.thead{display:none}.tr{grid-template-columns:1fr 1fr}.tr div{grid-column:1/-1}.pagination{gap:10px;flex-wrap:wrap}}
  `]
})
export class WorkspaceListComponent implements OnInit {
  title = 'Workspace';
  search = '';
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
    private projects: ProjectService,
    private tickets: TicketService,
    private support: ItSupportService,
    private audit: AuditService,
    readonly permissions: PermissionStore,
  ) { this.title = route.snapshot.data['title'] || 'Workspace'; }

  get breadcrumb(): string { return this.title === 'Activity & audit' ? 'Organization / Activity & audit' : `Workspace / ${this.title}`; }
  get primaryColumn(): string { return this.title === 'Activity & audit' ? 'Activity' : this.title === 'Projects' ? 'Project' : 'Work item'; }
  get secondaryColumn(): string { return this.title === 'Projects' ? 'Department / key' : this.title === 'Activity & audit' ? 'Entity' : 'Type / category'; }

  ngOnInit(): void { this.load(); }

  canCreate(): boolean {
    if (this.title === 'Projects') return this.permissions.hasOrganizationPermission('ORG_CREATE_PROJECT');
    if (this.title === 'Tickets') return this.permissions.hasAnyProjectPermission('TICKET_CREATE');
    if (this.title === 'IT Support') return this.permissions.hasOrganizationPermission('SUPPORT_SUBMIT_REQUEST');
    return false;
  }

  createRoute(): string { return this.title === 'Projects' ? '/projects/create' : this.title === 'Tickets' ? '/tickets/create' : '/it-support/create'; }

  statusLabel(status: string): string { return status ? status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) : '—'; }

  rowLink(row: Row): string[] {
    if (this.title === 'Projects') return ['/projects', row.id];
    if (this.title === 'Tickets') return ['/tickets', row.id];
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
      this.tickets.getTickets({ search: this.search || undefined, status: this.statusFilter || undefined, priority: this.priorityFilter || undefined, page: this.page(), size: 20 }).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.setPage(response.data),
        error: error => this.error.set(error?.error?.message || 'Unable to load tickets.'),
      });
    } else if (this.title === 'IT Support') {
      this.support.getRequests({ search: this.search || undefined, status: this.statusFilter || undefined, priority: this.priorityFilter || undefined, page: this.page(), size: 20 }).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.setPage(response.data),
        error: error => this.error.set(error?.error?.message || 'Unable to load support requests.'),
      });
    } else if (this.title === 'Activity & audit') {
      this.audit.getAuditLogs({ search: this.search || undefined, page: this.page(), size: 20 }).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.setPage(response.data),
        error: error => this.error.set(error?.error?.message || 'Unable to load audit logs.'),
      });
    } else {
      this.loading.set(false);
    }
  }

  private setPage(data: PageResponse<unknown>): void {
    this.rows.set((data?.content || []) as Row[]);
    this.totalPages.set(Math.max(data?.totalPages || 1, 1));
    this.totalElements.set(data?.totalElements || 0);
  }
}
