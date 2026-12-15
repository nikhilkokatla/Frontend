import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { DashboardService, TicketCollaborationService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

interface FocusTicket { id:string; ticketKey:string; projectId:string; projectKey:string; projectName:string; title:string; status:string; priority:string; dueDate:string|null; overdue:boolean; updatedAt:string }
interface WorkData {
  kpis: { totalAssignedOpenTickets:number; inProgressTickets:number; dueNextSevenDays:number; overdueTickets:number };
  focusTickets: FocusTicket[];
  upcomingDeadlines: Array<{ticketId:string;ticketKey:string;title:string;dueDate:string;daysRemaining:number}>;
  myProjects: Array<{projectId:string;projectKey:string;name:string;myRole:string;myOpenTicketsCount:number}>;
  openSupportRequests: Array<{id:string;requestNumber:string;subject:string;category:string;status:string;createdAt:string}>;
}
interface RecentActivity { id:string; ticketId:string; actorFullName:string; actionType:string; fieldName?:string; oldValue?:string; newValue?:string; createdAt:string }

@Component({
  standalone:true,
  imports:[CommonModule,RouterLink],
  template:`
    <section class="page">
      <header><nav>@if(permissions.activeProject(); as active){ {{active.projectName}} / My Work }@else{ Workspace / My Work }</nav><h1>My Work</h1></header>
      @if(error()){<div class="alert">{{error()}}</div>}
      @if(data(); as work){
        @if (!inProjectContext() && canViewTickets() && authorizedTickets().length > 0) {
        <div class="kpis">
          <article><span>Assigned to me</span><strong>{{work.kpis.totalAssignedOpenTickets}}</strong></article>
          <article><span>In progress</span><strong>{{work.kpis.inProgressTickets}}</strong></article>
          <article><span>Due this week</span><strong>{{work.kpis.dueNextSevenDays}}</strong></article>
          <article><span>Overdue</span><strong class="danger">{{work.kpis.overdueTickets}}</strong></article>
        </div>

        }
        <div class="dashboard-grid">
          @if (canViewTickets() || canCreateTickets()) {
          <section class="tickets-panel panel">
            <div class="panel-heading">
              <h2>My Tickets</h2>
              @if (canCreateTickets()) { <a class="primary-action" routerLink="/tickets/create" [queryParams]="ticketCreateQueryParams()">New ticket</a> }
            </div>
            <div class="filters">
              @for (option of filters; track option) { <button type="button" [class.selected]="filter()===option" (click)="filter.set(option)">{{option}}</button> }
            </div>
            <div class="ticket-table">
              <div class="thead"><span>Ticket ID</span><span>Title</span><span>Project</span><span>Priority</span><span>Status</span><span>Due date</span></div>
              @for (ticket of filteredTickets(); track ticket.id) {
                <a class="tr" [routerLink]="['/tickets',ticket.id]">
                  <b>{{ticket.ticketKey}}</b><span>{{ticket.title}}</span><span>{{ticket.projectName}}</span>
                  <span class="priority" [class.high]="ticket.priority==='HIGH'||ticket.priority==='CRITICAL'">{{ticket.priority}}</span>
                  <span class="status">{{ticket.status}}</span><span>{{ticket.dueDate||'-'}}</span>
                </a>
              } @empty { <p class="empty">No assigned tickets</p> }
            </div>
          </section>

          }
          <aside class="right-column">
            @if (!inProjectContext() && permissions.canAccessSupport()) {
            <section class="panel">
              <div class="panel-heading"><h2>My IT Support Requests</h2>@if (permissions.hasOrganizationPermission('SUPPORT_SUBMIT_REQUEST')) { <a class="text-action" routerLink="/it-support/create">Raise IT request</a> }</div>
              @for (request of work.openSupportRequests; track request.id) {
                <a class="support-row" [routerLink]="['/it-support',request.id]"><b>{{request.requestNumber}}</b><div><strong>{{request.subject}}</strong><small>{{request.category}} · {{request.createdAt|date:'mediumDate'}}</small></div><span class="status">{{request.status}}</span></a>
              } @empty { <p class="empty">No IT Support requests</p> }
            </section>

            }
            @if (canViewTickets()) {
            <section class="panel">
              <h2>Recent Activity</h2>
              @for (activity of recentActivity(); track activity.id) {
                <div class="activity-row"><span class="activity-dot"></span><div><strong>{{activity.actorFullName||'System'}} · {{activity.actionType}}</strong><small>{{activity.fieldName ? activity.fieldName + ': ' + (activity.oldValue||'-') + ' → ' + (activity.newValue||'-') : ''}}</small><time>{{activity.createdAt|date:'medium'}}</time></div></div>
              } @empty { <p class="empty">No recent authorized activity</p> }
            </section>
            }
          </aside>
        </div>
      }
    </section>`,
  styles:[`
    .page header nav{font-size:12px;color:var(--text-secondary)}.page h1{font-size:26px;margin:6px 0 18px}
    .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}.kpis article{min-height:104px;background:var(--surface-color);border:1px solid var(--border-color);border-radius:10px;padding:18px;display:grid}.kpis span{color:var(--text-secondary);font-size:13px}.kpis strong{font-size:30px;margin-top:8px}.danger{color:var(--error-color)}
    .dashboard-grid{display:grid;grid-template-columns:minmax(0,2fr) minmax(280px,1fr);gap:16px}.panel{background:var(--surface-color);border:1px solid var(--border-color);border-radius:10px;padding:18px}.panel-heading{display:flex;align-items:center;justify-content:space-between}.panel h2{font-size:16px;margin:0}.primary-action{height:36px;display:flex;align-items:center;border-radius:var(--radius);background:var(--primary-color);color:#fff;text-decoration:none;padding:0 12px;font-size:13px;font-weight:700}.text-action{font-size:13px;text-decoration:none}
    .filters{display:flex;gap:8px;margin:14px 0}.filters button{height:32px;border:1px solid var(--border-color);border-radius:var(--radius);background:var(--surface-color);color:var(--text-secondary)}.filters button.selected{background:var(--primary-light);border-color:var(--link-color);color:var(--link-color);font-weight:700}
    .ticket-table{border:1px solid var(--surface-muted);border-radius:var(--radius);overflow-x:auto}.thead,.tr{display:grid;min-width:650px;grid-template-columns:92px minmax(150px,1.6fr) 1fr 82px 100px 100px;align-items:center}.thead{height:42px;padding:0 12px;background:var(--surface-muted);font-size:12px;font-weight:700;color:var(--text-secondary)}.tr{min-height:64px;padding:8px 12px;border-top:1px solid var(--surface-muted);text-decoration:none;color:var(--text-primary)}.tr b{color:var(--link-color)}.priority,.status{font-size:11px}.priority.high{color:var(--error-color);font-weight:800}
    .right-column{display:grid;gap:16px}.support-row{display:flex;align-items:center;gap:10px;min-height:64px;border-top:1px solid var(--surface-muted);text-decoration:none;color:var(--text-primary)}.support-row b{color:var(--link-color)}.support-row div{display:grid;gap:4px;flex:1}.support-row small{color:var(--text-secondary)}.activity-row{display:flex;gap:10px;padding:12px 0;border-top:1px solid var(--surface-muted)}.activity-dot{width:8px;height:8px;margin-top:5px;border-radius:50%;background:var(--primary-color)}.activity-row div{display:grid;gap:4px}.activity-row small,.activity-row time{color:var(--text-secondary)}.empty{padding:24px;text-align:center;color:var(--text-secondary)}.alert{padding:12px;border-radius:var(--radius);background:var(--error-bg);color:var(--error-color)}
    @media(max-width:1100px){.dashboard-grid{grid-template-columns:1fr}}
    @media(max-width:900px){.kpis{grid-template-columns:repeat(2,1fr)}}@media(max-width:500px){.kpis{grid-template-columns:1fr}}
  `]
})
export class DashboardComponent implements OnInit {
  readonly data = signal<WorkData|null>(null);
  readonly error = signal('');
  readonly filter = signal('All');
  readonly recentActivity = signal<RecentActivity[]>([]);
  readonly filters = ['All','Due this week','High priority'];
  readonly inProjectContext = computed(() => this.permissions.activeProject() !== null);
  readonly ticketCreateQueryParams = computed(() => {
    const projectId = this.permissions.activeProject()?.projectId;
    return projectId ? { projectId } : {};
  });

  constructor(private dashboard:DashboardService, private collaboration:TicketCollaborationService, readonly permissions:PermissionStore) {}

  ngOnInit(): void {
    this.dashboard.getMyWork().subscribe({
      next: response => {
        const work = response.data as WorkData;
        this.data.set(work);
        this.loadRecentActivity(this.authorizedTickets());
      },
      error: error => this.error.set(error?.error?.message || 'Unable to load dashboard')
    });
  }

  readonly canViewTickets = computed(() => {
    const projectId = this.permissions.activeProject()?.projectId;
    return projectId
      ? this.permissions.hasProjectPermission(projectId, 'TICKET_VIEW')
      : this.permissions.hasAnyProjectPermission('TICKET_VIEW');
  });
  readonly canCreateTickets = computed(() => {
    const projectId = this.permissions.activeProject()?.projectId;
    return projectId
      ? this.permissions.hasProjectPermission(projectId, 'TICKET_CREATE')
      : this.permissions.hasAnyProjectPermission('TICKET_CREATE');
  });
  readonly authorizedTickets = computed(() => {
    const activeProjectId = this.permissions.activeProject()?.projectId;
    return (this.data()?.focusTickets ?? []).filter(ticket =>
      (!activeProjectId || ticket.projectId === activeProjectId) &&
      this.permissions.hasProjectPermission(ticket.projectId, 'TICKET_VIEW'));
  });

  readonly filteredTickets = computed(() => {
    const tickets = this.authorizedTickets();
    if (this.filter() === 'High priority') return tickets.filter(ticket => ticket.priority === 'HIGH' || ticket.priority === 'CRITICAL');
    if (this.filter() === 'Due this week') return tickets.filter(ticket => this.data()?.upcomingDeadlines.some(deadline => deadline.ticketId === ticket.id));
    return tickets;
  });

  private loadRecentActivity(tickets:FocusTicket[]): void {
    const requests = tickets.slice(0,5).map(ticket => this.collaboration.getActivity(ticket.id).pipe(catchError(() => of({ data: [] }))));
    if (!requests.length) { this.recentActivity.set([]); return; }
    forkJoin(requests).subscribe({
      next: responses => {
        const items = responses.flatMap((response, index) => {
          const raw = response.data as unknown;
          const activities = Array.isArray(raw) ? raw as RecentActivity[] : [];
          return activities;
        }).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        this.recentActivity.set(items.slice(0,8));
      },
      error: () => this.recentActivity.set([])
    });
  }
}
