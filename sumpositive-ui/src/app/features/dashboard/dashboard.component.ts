import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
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
      <header><nav>Workspace / My Work</nav><h1>My Work</h1></header>
      @if(error()){<div class="alert">{{error()}}</div>}
      @if(data(); as work){
        <div class="kpis">
          <article><span>Assigned to me</span><strong>{{work.kpis.totalAssignedOpenTickets}}</strong></article>
          <article><span>In progress</span><strong>{{work.kpis.inProgressTickets}}</strong></article>
          <article><span>Due this week</span><strong>{{work.kpis.dueNextSevenDays}}</strong></article>
          <article><span>Overdue</span><strong class="danger">{{work.kpis.overdueTickets}}</strong></article>
        </div>

        <div class="dashboard-grid">
          <section class="tickets-panel panel">
            <div class="panel-heading">
              <h2>My Tickets</h2>
              @if (permissions.hasAnyProjectPermission('TICKET_CREATE')) { <a class="primary-action" routerLink="/tickets/create">New ticket</a> }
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

          <aside class="right-column">
            <section class="panel">
              <div class="panel-heading"><h2>My IT Support Requests</h2>@if (permissions.hasOrganizationPermission('SUPPORT_SUBMIT_REQUEST') || permissions.hasAnyProjectPermission('SUPPORT_SUBMIT_REQUEST')) { <a class="text-action" routerLink="/it-support/create">Raise IT request</a> }</div>
              @for (request of work.openSupportRequests; track request.id) {
                <a class="support-row" [routerLink]="['/it-support',request.id]"><b>{{request.requestNumber}}</b><div><strong>{{request.subject}}</strong><small>{{request.category}} · {{request.createdAt|date:'mediumDate'}}</small></div><span class="status">{{request.status}}</span></a>
              } @empty { <p class="empty">No IT Support requests</p> }
            </section>

            <section class="panel">
              <h2>Recent Activity</h2>
              @for (activity of recentActivity(); track activity.id) {
                <div class="activity-row"><span class="activity-dot"></span><div><strong>{{activity.actorFullName||'System'}} · {{activity.actionType}}</strong><small>{{activity.fieldName ? activity.fieldName + ': ' + (activity.oldValue||'-') + ' → ' + (activity.newValue||'-') : ''}}</small><time>{{activity.createdAt|date:'medium'}}</time></div></div>
              } @empty { <p class="empty">No recent authorized activity</p> }
            </section>
          </aside>
        </div>
      }
    </section>`,
  styles:[`
    .page header nav{font-size:12px;color:#526071}.page h1{font-size:26px;margin:6px 0 18px}
    .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}.kpis article{min-height:104px;background:#fff;border:1px solid #dce2eb;border-radius:10px;padding:18px;display:grid}.kpis span{color:#526071;font-size:13px}.kpis strong{font-size:30px;margin-top:8px}.danger{color:#c62828}
    .dashboard-grid{display:grid;grid-template-columns:minmax(0,2fr) minmax(280px,1fr);gap:16px}.panel{background:#fff;border:1px solid #dce2eb;border-radius:10px;padding:18px}.panel-heading{display:flex;align-items:center;justify-content:space-between}.panel h2{font-size:16px;margin:0}.primary-action{height:36px;display:flex;align-items:center;border-radius:7px;background:#3069a8;color:#fff;text-decoration:none;padding:0 12px;font-size:13px;font-weight:700}.text-action{font-size:13px;text-decoration:none}
    .filters{display:flex;gap:8px;margin:14px 0}.filters button{height:32px;border:1px solid #dce2eb;border-radius:6px;background:#fff;color:#526071}.filters button.selected{background:#e8eff8;border-color:#3069a8;color:#3069a8;font-weight:700}
    .ticket-table{border:1px solid #edf0f4;border-radius:8px;overflow:hidden}.thead,.tr{display:grid;grid-template-columns:92px minmax(150px,1.6fr) 1fr 82px 100px 100px;align-items:center}.thead{height:42px;padding:0 12px;background:#f8f9fb;font-size:12px;font-weight:700;color:#526071}.tr{min-height:64px;padding:8px 12px;border-top:1px solid #edf0f4;text-decoration:none;color:#141414}.tr b{color:#3069a8}.priority,.status{font-size:11px}.priority.high{color:#c62828;font-weight:800}
    .right-column{display:grid;gap:16px}.support-row{display:flex;align-items:center;gap:10px;min-height:64px;border-top:1px solid #edf0f4;text-decoration:none;color:#141414}.support-row b{color:#3069a8}.support-row div{display:grid;gap:4px;flex:1}.support-row small{color:#526071}.activity-row{display:flex;gap:10px;padding:12px 0;border-top:1px solid #edf0f4}.activity-dot{width:8px;height:8px;margin-top:5px;border-radius:50%;background:#3069a8}.activity-row div{display:grid;gap:4px}.activity-row small,.activity-row time{color:#526071}.empty{padding:24px;text-align:center;color:#526071}.alert{padding:12px;border-radius:7px;background:#fdeaea;color:#a61b1b}
    @media(max-width:1100px){.dashboard-grid{grid-template-columns:1fr}.ticket-table{overflow-x:auto}.thead,.tr{min-width:760px}}
    @media(max-width:900px){.kpis{grid-template-columns:repeat(2,1fr)}}@media(max-width:500px){.kpis{grid-template-columns:1fr}}
  `]
})
export class DashboardComponent implements OnInit {
  readonly data = signal<WorkData|null>(null);
  readonly error = signal('');
  readonly filter = signal('All');
  readonly recentActivity = signal<RecentActivity[]>([]);
  readonly filters = ['All','Due this week','High priority'];

  constructor(private dashboard:DashboardService, private collaboration:TicketCollaborationService, readonly permissions:PermissionStore) {}

  ngOnInit(): void {
    this.dashboard.getMyWork().subscribe({
      next: response => {
        const work = response.data as WorkData;
        this.data.set(work);
        this.loadRecentActivity(work.focusTickets ?? []);
      },
      error: error => this.error.set(error?.error?.message || 'Unable to load dashboard')
    });
  }

  filteredTickets = computed(() => {
    const tickets = this.data()?.focusTickets ?? [];
    if (this.filter() === 'High priority') return tickets.filter(ticket => ticket.priority === 'HIGH' || ticket.priority === 'CRITICAL');
    if (this.filter() === 'Due this week') return tickets.filter(ticket => this.data()?.upcomingDeadlines.some(deadline => deadline.ticketId === ticket.id));
    return tickets;
  });

  private loadRecentActivity(tickets:FocusTicket[]): void {
    const requests = tickets.slice(0,5).map(ticket => this.collaboration.getActivity(ticket.id));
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
