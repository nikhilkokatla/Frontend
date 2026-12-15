import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { combineLatest } from 'rxjs';
import { finalize } from 'rxjs';
import { AuditLog } from '../../core/models/audit.model';
import { ProjectAnalytics } from '../../core/models/dashboard.model';
import { ProjectDetail, ProjectMember, ProjectRole } from '../../core/models/project.model';
import { TicketStatus } from '../../core/models/ticket.model';
import { AccessControlService, AuditService, DashboardService, PlatformService, ProjectMemberService, ProjectService, TicketService, UserService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

interface TicketRow { id: string; ticketKey: string; title: string; type: string; status: TicketStatus; priority: string; assignee?: { id: string; fullName: string }; reporter?: { id: string; fullName: string }; dueDate?: string; createdAt?: string; updatedAt?: string; }
interface UserOption { id: string; fullName: string; email: string; status: string; orgRole: string | null; }

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <section class="project-page">
      <header><nav><a routerLink="/projects">Projects</a> / {{project()?.projectKey || 'Project'}}</nav><h1>{{project()?.name || 'Project'}}</h1><div class="project-header-actions">@if(permission.hasProjectPermission(projectId,'TICKET_CREATE')){<a class="create" [routerLink]="['/tickets/create']" [queryParams]="{projectId:projectId}">Create ticket</a>}@if(permission.projectSettingsAllowed(projectId)){<a class="settings" [routerLink]="['/projects',projectId,'settings']">Project settings</a>}</div></header>
      <nav class="tabs"><a [class.active]="tab()==='Overview'" [routerLink]="['/projects',projectId]">Overview</a>@if (canViewTickets()) { <a [class.active]="tab()==='Board'" [routerLink]="['/projects',projectId,'board']">Board</a><a [class.active]="tab()==='Tickets'" [routerLink]="['/projects',projectId,'tickets']">Tickets</a> }@if(canManageMembers()){<a [class.active]="tab()==='Members'" [routerLink]="['/projects',projectId,'members']">Members</a>}@if (canViewActivity()) { <button [class.active]="tab()==='Activity'" type="button" (click)="showActivity()">Activity</button> }</nav>
      @if (loading()) { <p class="muted">Loading project...</p> }
      @if(error()){<div class="error" role="alert">{{error()}}</div>}
      @if(notice()){<div class="success" role="status">{{notice()}}</div>}
      @if(tab()==='Overview' && project(); as current){
        <div class="overview"><section class="panel"><div class="panel-heading"><h2>Project overview</h2><span class="status">{{current.status}}</span></div><p>{{current.description||'No description'}}</p><dl><div><dt>Project key</dt><dd>{{current.projectKey}}</dd></div><div><dt>Project lead</dt><dd>{{current.leadFullName}}</dd></div><div><dt>Template</dt><dd>{{current.templateName||'No template'}}</dd></div><div><dt>Dates</dt><dd>{{current.startDate||'—'}} to {{current.targetEndDate||'—'}}</dd></div></dl></section>
          @if (canViewTickets()) { <section class="panel"><h2>Ticket progress</h2><div class="progress"><span [style.width.%]="completion()"></span></div><strong>{{completion()}}% complete</strong><div class="metrics"><span>{{current.ticketMetrics.totalTickets}} total</span><span>{{current.ticketMetrics.openTickets}} open</span><span>{{current.ticketMetrics.inProgressTickets}} in progress</span></div></section> }</div>
      }
      @if (tab() === 'Overview' && canViewTickets()) {
        <section class="panel"><h2>Project analytics</h2>
          <form class="ticket-toolbar" (ngSubmit)="loadAnalytics()">
            <label>From <input type="date" name="analyticsFrom" [(ngModel)]="analyticsFrom"></label>
            <label>Through <input type="date" name="analyticsTo" [(ngModel)]="analyticsTo"></label>
            <button class="primary" type="submit" [disabled]="analyticsLoading()">Apply dates</button>
          </form>
          @if (analyticsLoading()) { <p role="status">Loading project analytics…</p> }
          @else if (analyticsError()) { <p role="alert">{{ analyticsError() }}</p> }
          @else if (analytics(); as stats) {
            <div class="metrics"><span>{{ stats.metrics.overdueTickets }} overdue</span><span>{{ stats.metrics.unassignedTickets }} unassigned</span>
              <span>{{ stats.metrics.completedStoryPoints }} of {{ stats.metrics.totalStoryPoints }} story points completed</span></div>
            <dl><div><dt>Status</dt>@for (entry of stats.ticketsByStatus | keyvalue; track entry.key) { <dd>{{ statusLabel(entry.key) }} · {{ entry.value }}</dd> }</div>
              <div><dt>Priority</dt>@for (entry of stats.ticketsByPriority | keyvalue; track entry.key) { <dd>{{ statusLabel(entry.key) }} · {{ entry.value }}</dd> }</div>
              <div><dt>Ticket type</dt>@for (entry of stats.ticketsByType | keyvalue; track entry.key) { <dd>{{ statusLabel(entry.key) }} · {{ entry.value }}</dd> }</div></dl>
            <h3>Member workload</h3>
            @for (member of stats.memberWorkloads; track member.userId) {
              <p>{{ member.fullName }} · {{ member.openTicketsCount }} open · {{ member.inProgressTicketsCount }} in progress · {{ member.resolvedTicketsCount }} resolved</p>
            } @empty { <p>No member workload available.</p> }
            <h3>Recent tickets</h3>
            @for (ticket of stats.recentTickets; track ticket.id) {
              <p><a [routerLink]="['/tickets', ticket.id]">{{ ticket.ticketKey }} · {{ ticket.title }}</a></p>
            } @empty { <p>No recent tickets.</p> }
          }
        </section>
      }
      @if(tab()==='Board' || tab()==='Tickets'){
        <div class="ticket-toolbar"><h2>{{tab()==='Board'?'Project board':'Project tickets'}}</h2>@if(permission.hasProjectPermission(projectId,'TICKET_CREATE')){<a class="create" [routerLink]="['/tickets/create']" [queryParams]="{projectId:projectId}">Create ticket</a>}</div>
        @if(tab()==='Board'){<div class="board">@for(status of boardStatuses;track status){<section class="column"><header><h3>{{statusLabel(status)}}</h3><span>{{ticketsFor(status).length}}</span></header>@for(ticket of ticketsFor(status);track ticket.id){<article class="ticket-card"><a [routerLink]="['/tickets',ticket.id]"><strong>{{ticket.ticketKey}}</strong><span>{{ticket.title}}</span><small>{{ticket.priority}} @if(ticket.assignee){ · {{ticket.assignee.fullName}} }</small></a>@if(permission.hasProjectPermission(projectId,'TICKET_CHANGE_STATUS')){<select [value]="ticket.status" (change)="changeBoardStatus(ticket,$event)" aria-label="Change ticket status">@for(nextStatus of boardStatuses;track nextStatus){<option [value]="nextStatus">{{statusLabel(nextStatus)}}</option>}</select>}</article>}@empty{<p class="empty">No tickets</p>}</section>}</div>}
        @else{<section class="ticket-list"><div class="ticket-filters"><input [value]="ticketSearch()" (input)="ticketSearch.set($any($event.target).value)" (keyup.enter)="loadTickets()" placeholder="Search project tickets" aria-label="Search project tickets"><select [value]="ticketStatusFilter()" (change)="ticketStatusFilter.set($any($event.target).value);loadTickets()"><option value="">All statuses</option>@for(status of boardStatuses;track status){<option [value]="status">{{statusLabel(status)}}</option>}</select><select [value]="ticketPriorityFilter()" (change)="ticketPriorityFilter.set($any($event.target).value);loadTickets()"><option value="">All priorities</option><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select><select [value]="ticketTypeFilter()" (change)="ticketTypeFilter.set($any($event.target).value);loadTickets()"><option value="">All types</option><option>EPIC</option><option>STORY</option><option>TASK</option><option>SUBTASK</option><option>BUG</option><option>TECHNICAL_TASK</option></select><select [value]="ticketAssigneeFilter()" (change)="ticketAssigneeFilter.set($any($event.target).value);loadTickets()"><option value="">All assignees</option>@for(member of members();track member.userId){<option [value]="member.userId">{{member.fullName}}</option>}</select><button type="button" (click)="loadTickets()">Apply</button></div><div class="thead"><span>Ticket</span><span>Type</span><span>Priority</span><span>Status</span><span>Assignee</span><span>Due date</span></div>@for(ticket of tickets();track ticket.id){<a class="ticket-row" [routerLink]="['/tickets',ticket.id]"><div><b>{{ticket.ticketKey}}</b><span>{{ticket.title}}</span></div><span>{{statusLabel(ticket.type)}}</span><span>{{ticket.priority}}</span><span>{{statusLabel(ticket.status)}}</span><span>{{ticket.assignee?.fullName||'Unassigned'}}</span><span>{{ticket.dueDate||'—'}}</span></a>}@empty{<p class="empty">No accessible tickets in this project.</p>}</section>}
      }
      @if(tab()==='Members'){
        <section class="panel"><div class="panel-heading"><h2>Project members</h2><span>{{members().length}} members</span></div>
          @if(canAssignRoles()){<form class="add-member" (submit)="$event.preventDefault();addMember()"><label>Active organization member<select [value]="newMemberId()" (change)="newMemberId.set($any($event.target).value)"><option value="">Select member</option>@for(user of availableUsers();track user.id){<option [value]="user.id">{{user.fullName}} · {{user.email}}</option>}</select></label><label>Project role<select [value]="newMemberRole()" (change)="newMemberRole.set($any($event.target).value)">@for(role of projectRoles;track role){<option [value]="role">{{roleLabel(role)}}</option>}</select></label><button class="primary" type="submit" [disabled]="!newMemberId() || saving()">Add member</button></form>}
          <div class="member-list">@for(member of members();track member.userId){<article class="member-row"><div><strong>{{member.fullName}}</strong><small>{{member.email}}</small>@if(organizationRoleLabel(member); as orgRole){<small>Organization role: {{orgRole}}</small>}</div>@if(canAssignRoles()){<select [value]="member.projectRole" (change)="updateMemberRole(member,$event)" [disabled]="saving() || member.projectLead"><option [value]="member.projectRole">Project: {{roleLabel(member.projectRole)}}</option>@for(role of projectRoles;track role){@if(role!==member.projectRole){<option [value]="role">{{roleLabel(role)}}</option>}}</select>}@else{<span>Project: {{roleLabel(member.projectRole)}}</span>}@if(member.projectLead){<span class="lead">Project lead</span>}@if(canManageMembers() && !member.projectLead){<button class="remove" type="button" (click)="removeMember(member)">Remove</button>}</article>}@empty{<p class="empty">No project members loaded.</p>}</div>
        </section>
      }
      @if(tab()==='Activity'){<section class="panel"><h2>Project activity</h2>@for(activity of activities();track activity.id){<article class="activity-row"><div><strong>{{activity.actor?.fullName||'System'}}</strong><span>{{activity.summary||activity.action||'Project activity'}}</span></div><time>{{activity.createdAt|date:'medium'}}</time></article>}@empty{<p class="empty">No project activity is available.</p>}</section>}
    </section>`,
  styles: [`
    .project-page header{position:relative;margin-bottom:16px}.project-page header nav{font-size:12px;color:var(--text-secondary)}.project-page header nav a{color:inherit;text-decoration:none}.project-page h1{font-size:26px;margin:6px 0 18px}.settings{position:absolute;right:0;top:0;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:9px 11px;text-decoration:none;color:var(--text-secondary);font-size:12px}.tabs{display:flex;gap:4px;border-bottom:1px solid var(--border-color);margin-bottom:18px;overflow-x:auto}.tabs a,.tabs button{white-space:nowrap;height:40px;border:0;border-bottom:3px solid transparent;background:transparent;padding:0 12px;color:var(--text-secondary);text-decoration:none;font-size:13px}.tabs .active{border-bottom-color:var(--success-color);color:var(--success-color);font-weight:700}.overview{display:grid;grid-template-columns:1.6fr 1fr;gap:18px}.panel{padding:18px 0;border-top:1px solid var(--border-color)}.panel h2,.ticket-toolbar h2{font-size:16px;margin:0 0 12px}.panel p{line-height:1.6;color:var(--text-secondary)}.panel-heading{display:flex;align-items:center;justify-content:space-between}.panel-heading h2{margin:0}.status{font-size:11px;color:var(--success-color)}.panel dl{display:grid;grid-template-columns:1fr 1fr;gap:14px}.panel dl div{display:grid;gap:4px}.panel dt,.metrics{font-size:12px;color:var(--text-secondary)}.panel dd{margin:0;font-size:13px;font-weight:650}.progress{height:8px;background:var(--border-color);margin:18px 0 8px;overflow:hidden}.progress span{display:block;height:100%;background:var(--success-color)}.metrics{display:flex;flex-wrap:wrap;gap:12px;margin-top:18px}.ticket-toolbar{display:flex;align-items:center;justify-content:space-between}.create,.primary{display:inline-flex;align-items:center;justify-content:center;height:38px;border:0;border-radius:var(--radius);background:var(--primary-color);color:#fff;text-decoration:none;padding:0 13px;font-weight:700}.ticket-list{border-top:1px solid var(--border-color)}.thead,.ticket-row{display:grid;grid-template-columns:100px minmax(160px,2fr) 100px 120px minmax(100px,1fr);gap:10px;align-items:center}.thead{padding:10px 8px;background:var(--surface-muted);color:var(--text-secondary);font-size:12px;font-weight:700}.ticket-row{min-height:54px;padding:8px;border-bottom:1px solid var(--border-color);text-decoration:none;color:var(--text-primary);font-size:13px}.ticket-row b{color:var(--success-color)}.board{display:grid;grid-template-columns:repeat(6,minmax(170px,1fr));gap:10px;overflow-x:auto;padding-bottom:8px}.column{min-height:300px;background:var(--surface-muted);padding:10px}.column header{display:flex;justify-content:space-between;align-items:center;margin:0 0 10px}.column header h3{font-size:12px;margin:0}.column header span{font-size:11px;color:var(--text-secondary)}.ticket-card{display:grid;gap:8px;background:var(--surface-color);border:1px solid var(--border-color);border-radius:4px;padding:11px;margin-bottom:8px;color:var(--text-primary);text-decoration:none}.ticket-card strong{font-size:11px;color:var(--link-color)}.ticket-card span{font-size:13px}.ticket-card small{font-size:11px;color:var(--text-secondary)}.add-member{display:grid;grid-template-columns:minmax(220px,1fr) minmax(180px,.7fr) auto;gap:12px;align-items:end;margin:18px 0}.add-member label{display:grid;gap:6px;font-size:12px;font-weight:650}.add-member select,.member-row select{height:38px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 8px;background:var(--surface-color)}.member-row{display:grid;grid-template-columns:minmax(180px,1fr) 200px 120px auto;gap:12px;align-items:center;padding:12px 0;border-top:1px solid var(--surface-muted);font-size:13px}.member-row div{display:grid;gap:4px}.member-row small{color:var(--text-secondary);font-size:11px}.lead{font-size:11px;color:var(--success-color)}.remove{border:0;background:none;color:var(--error-color);text-align:right}.activity-row{display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid var(--surface-muted)}.activity-row div{display:grid;gap:4px}.activity-row span,.activity-row time{font-size:12px;color:var(--text-secondary)}.empty,.muted{color:var(--text-secondary);padding:16px 0}.error,.success{padding:12px;border-radius:var(--radius);margin:10px 0}.error{background:var(--error-bg);color:var(--error-color)}.success{background:var(--success-bg);color:var(--success-color)}
    @media(max-width:850px){.overview{grid-template-columns:1fr}}@media(max-width:650px){.add-member{grid-template-columns:1fr}.member-row{grid-template-columns:1fr 1fr}.member-row div{grid-column:1/-1}.member-row .remove{grid-column:2}.panel dl{grid-template-columns:1fr 1fr}}
  `, `
    .project-header-actions{position:absolute;right:0;top:0;display:flex;align-items:center;gap:8px}.settings{position:static}
    @media(max-width:650px){.project-header-actions{position:static;margin:-8px 0 12px;flex-wrap:wrap}}
  `]
})
export class ProjectDetailComponent implements OnInit {
  projectId: string;
  private readonly destroyRef = inject(DestroyRef);
  private projectRequestVersion = 0;
  readonly tab = signal('Overview');
  readonly project = signal<ProjectDetail | null>(null);
  readonly tickets = signal<TicketRow[]>([]);
  readonly members = signal<ProjectMember[]>([]);
  readonly activeUsers = signal<UserOption[]>([]);
  readonly activities = signal<AuditLog[]>([]);
  readonly analytics = signal<ProjectAnalytics | null>(null);
  readonly analyticsError = signal('');
  readonly analyticsLoading = signal(false);
  analyticsFrom = '';
  analyticsTo = '';
  readonly newMemberId = signal('');
  readonly newMemberRole = signal<ProjectRole>('DEVELOPER');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly boardStatuses = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'IN_REVIEW', 'RESOLVED', 'CLOSED'];
  readonly ticketSearch = signal('');
  readonly ticketStatusFilter = signal('');
  readonly ticketPriorityFilter = signal('');
  readonly ticketTypeFilter = signal('');
  readonly ticketAssigneeFilter = signal('');
  readonly projectRoles: ProjectRole[] = ['PROJECT_ADMIN', 'PROJECT_MANAGER', 'SCRUM_MASTER', 'PRODUCT_OWNER', 'BUSINESS_ANALYST', 'TECHNICAL_LEAD', 'DEVELOPER', 'QA_ENGINEER', 'DEVOPS_ENGINEER', 'RELEASE_MANAGER', 'UI_UX_DESIGNER', 'TECHNICAL_REVIEWER', 'VIEWER'];

  constructor(
    private route: ActivatedRoute,
    private projects: ProjectService,
    private ticketService: TicketService,
    private memberService: ProjectMemberService,
    private accessControl: AccessControlService,
    private userService: UserService,
    private audit: AuditService,
    private dashboard: DashboardService,
    private platform: PlatformService,
    readonly permission: PermissionStore,
  ) {
    this.projectId = route.snapshot.paramMap.get('projectId') || '';
    const routeTab = route.snapshot.data['tab'];
    if (routeTab) this.tab.set(routeTab);
  }

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.route.data]).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(([params, data]) => {
      const nextProjectId = params.get('projectId') || '';
      if (nextProjectId !== this.projectId) {
        this.projectId = nextProjectId;
        this.projectRequestVersion++;
      }
      this.tab.set(data['tab'] || 'Overview');
      this.clearProjectData();
      this.loadWorkspaceData();
    });
  }

  private loadWorkspaceData(): void {
    this.loadProject();
    if (this.canViewTickets()) {
      this.loadTickets();
      if (this.tab() === 'Overview') this.loadAnalytics();
    }
    if (this.tab() === 'Members' || this.tab() === 'Tickets') this.loadMembers();
    if (this.tab() === 'Activity') this.loadActivity();
  }

  private clearProjectData(): void {
    this.project.set(null);
    this.tickets.set([]);
    this.members.set([]);
    this.activeUsers.set([]);
    this.activities.set([]);
    this.analytics.set(null);
    this.analyticsError.set('');
    this.error.set('');
    this.notice.set('');
    this.loading.set(false);
    this.saving.set(false);
    this.analyticsLoading.set(false);
    this.ticketSearch.set('');
    this.ticketStatusFilter.set('');
    this.ticketPriorityFilter.set('');
    this.ticketTypeFilter.set('');
    this.ticketAssigneeFilter.set('');
    this.projectRoles.splice(0, this.projectRoles.length, 'PROJECT_ADMIN', 'PROJECT_MANAGER', 'SCRUM_MASTER', 'PRODUCT_OWNER', 'BUSINESS_ANALYST', 'TECHNICAL_LEAD', 'DEVELOPER', 'QA_ENGINEER', 'DEVOPS_ENGINEER', 'RELEASE_MANAGER', 'UI_UX_DESIGNER', 'TECHNICAL_REVIEWER', 'VIEWER');
  }

  loadAnalytics(): void {
    if (!this.canViewTickets() || this.analyticsLoading()) return;
    if (this.analyticsFrom && this.analyticsTo && this.analyticsFrom > this.analyticsTo) {
      this.analyticsError.set('The end date must be on or after the start date.');
      return;
    }
    this.analyticsError.set('');
    this.analyticsLoading.set(true);
    const projectId = this.projectId;
    const requestVersion = this.projectRequestVersion;
    this.dashboard.getProject(projectId, {
      startDate: this.analyticsFrom || undefined,
      endDate: this.analyticsTo || undefined,
    }).pipe(finalize(() => { if (requestVersion === this.projectRequestVersion) this.analyticsLoading.set(false); })).subscribe({
      next: response => { if (requestVersion === this.projectRequestVersion) this.analytics.set(response.data); },
      error: error => { if (requestVersion === this.projectRequestVersion) this.analyticsError.set(error?.error?.message || 'Unable to load project analytics.'); },
    });
  }

  canManageMembers(): boolean { return this.permission.hasProjectPermission(this.projectId, 'PROJECT_MANAGE_MEMBERS'); }
  completion(): number {
    const metrics = this.project()?.ticketMetrics;
    if (!metrics || !metrics.totalTickets) return 0;
    return Math.round(((metrics.resolvedTickets + metrics.closedTickets) / metrics.totalTickets) * 100);
  }
  ticketsFor(status: string): TicketRow[] { return this.tickets().filter(ticket => ticket.status === status); }
  statusLabel(status: string): string { return status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()); }
  roleLabel(role: string): string { return role.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()); }
  organizationRoleLabel(member: ProjectMember): string | null {
    const orgRole = member.orgRole ?? this.activeUsers().find(user => user.id === member.userId)?.orgRole;
    return orgRole ? this.roleLabel(orgRole) : null;
  }

  canViewTickets(): boolean { return this.permission.hasProjectPermission(this.projectId, 'TICKET_VIEW'); }
  canViewActivity(): boolean { return this.permission.hasProjectPermission(this.projectId, 'PROJECT_VIEW'); }
  canAssignRoles(): boolean {
    return this.canManageMembers();
  }
  showActivity(): void {
    if (!this.canViewActivity()) return;
    this.tab.set('Activity');
    this.loadActivity();
  }

  loadProject(): void {
    this.loading.set(true);
    const projectId = this.projectId;
    const requestVersion = this.projectRequestVersion;
    this.projects.getProject(projectId).pipe(finalize(() => { if (requestVersion === this.projectRequestVersion) this.loading.set(false); })).subscribe({
      next: response => {
        if (requestVersion !== this.projectRequestVersion) return;
        this.project.set(response.data);
        this.loadTemplateRoles(response.data.templateId);
      },
      error: error => { if (requestVersion === this.projectRequestVersion) this.error.set(error?.error?.message || 'Unable to load project.'); },
    });
  }

  loadTickets(): void {
    const requestVersion = this.projectRequestVersion;
    this.ticketService.getTickets({
      projectId: this.projectId,
      search: this.ticketSearch() || undefined,
      status: this.ticketStatusFilter() || undefined,
      priority: this.ticketPriorityFilter() || undefined,
      type: this.ticketTypeFilter() || undefined,
      assigneeId: this.ticketAssigneeFilter() || undefined,
      page: 0,
      size: 100
    }).subscribe({
      next: response => { if (requestVersion === this.projectRequestVersion) this.tickets.set((response.data?.content || []) as TicketRow[]); },
      error: error => { if (requestVersion === this.projectRequestVersion) this.error.set(error?.error?.message || 'Unable to load project tickets.'); },
    });
  }

  private loadTemplateRoles(templateId: string | null): void {
    if (!templateId) return;
    const requestVersion = this.projectRequestVersion;
    this.platform.getTemplates().subscribe({
      next: response => {
        if (requestVersion !== this.projectRequestVersion) return;
        const template = (response.data || []).find(item => item.id === templateId);
        const roles = template?.defaultRoles?.filter(role => role !== 'STAKEHOLDER');
        if (roles?.length) this.projectRoles.splice(0, this.projectRoles.length, ...roles);
      }
    });
  }

  changeBoardStatus(ticket: TicketRow, event: Event): void {
    if (!this.permission.hasProjectPermission(this.projectId, 'TICKET_CHANGE_STATUS') || this.saving()) return;
    const status = (event.target as HTMLSelectElement).value;
    const requestVersion = this.projectRequestVersion;
    this.saving.set(true);
    this.ticketService.updateStatus(ticket.id, { status: status as TicketStatus }).pipe(finalize(() => { if (requestVersion === this.projectRequestVersion) this.saving.set(false); })).subscribe({
      next: () => { if (requestVersion === this.projectRequestVersion) { this.notice.set('Ticket status updated.'); this.loadTickets(); } },
      error: error => { if (requestVersion === this.projectRequestVersion) this.error.set(error?.error?.message || 'Unable to change ticket status.'); }
    });
  }

  loadMembers(): void {
    const requestVersion = this.projectRequestVersion;
    this.memberService.getMembers(this.projectId).subscribe({
      next: response => { if (requestVersion === this.projectRequestVersion) { this.members.set(response.data || []); this.loadEligibleUsers(); } },
      error: error => { if (requestVersion === this.projectRequestVersion) this.error.set(error?.error?.message || 'Unable to load project members.'); },
    });
  }

  private loadEligibleUsers(): void {
    if (!this.canManageMembers()) return;
    const requestVersion = this.projectRequestVersion;
    this.userService.getUsers({ status: 'ACTIVE', size: 100, sort: 'fullName,asc' }).subscribe({
      next: response => { if (requestVersion === this.projectRequestVersion) this.activeUsers.set(response.data?.content || []); },
      error: error => { if (requestVersion === this.projectRequestVersion) this.error.set(error?.error?.message || 'Unable to load eligible users.'); },
    });
  }

  availableUsers(): UserOption[] {
    const members = new Set(this.members().map(member => member.userId));
    return this.activeUsers().filter(user => !members.has(user.id));
  }

  addMember(): void {
    const userId = this.newMemberId();
    if (!this.canAssignRoles() || !userId || this.saving()) return;
    const projectId = this.projectId;
    const requestVersion = this.projectRequestVersion;
    this.saving.set(true);
    this.memberService.addMember(projectId, { userId, projectRole: this.newMemberRole() }).pipe(finalize(() => { if (requestVersion === this.projectRequestVersion) this.saving.set(false); })).subscribe({
      next: () => { if (requestVersion === this.projectRequestVersion) { this.newMemberId.set(''); this.loadMembers(); this.notice.set('Project member added.'); } },
      error: error => { if (requestVersion === this.projectRequestVersion) this.error.set(error?.error?.message || 'Unable to add this project member.'); },
    });
  }

  updateMemberRole(member: ProjectMember, event: Event): void {
    const projectRole = (event.target as HTMLSelectElement).value as ProjectRole;
    if (!this.canAssignRoles() || projectRole === member.projectRole || this.saving()) return;
    const projectId = this.projectId;
    const requestVersion = this.projectRequestVersion;
    this.saving.set(true);
    this.accessControl.assignProjectRole(projectId, { userId: member.userId, projectRole }).pipe(finalize(() => { if (requestVersion === this.projectRequestVersion) this.saving.set(false); })).subscribe({
      next: () => { if (requestVersion === this.projectRequestVersion) { this.notice.set('Project role updated.'); this.loadMembers(); } },
      error: error => { if (requestVersion === this.projectRequestVersion) { this.error.set(error?.error?.message || 'Unable to update project role.'); this.loadMembers(); } },
    });
  }

  removeMember(member: ProjectMember): void {
    if (!this.canManageMembers() || !confirm(`Remove ${member.fullName} from this project?`)) return;
    const projectId = this.projectId;
    const requestVersion = this.projectRequestVersion;
    this.accessControl.removeProjectMember(projectId, member.userId).subscribe({
      next: () => { if (requestVersion === this.projectRequestVersion) { this.notice.set('Project member removed.'); this.loadMembers(); } },
      error: error => { if (requestVersion === this.projectRequestVersion) this.error.set(error?.error?.message || 'Unable to remove this project member.'); },
    });
  }

  loadActivity(): void {
    const requestVersion = this.projectRequestVersion;
    this.audit.getEntityActivity('PROJECT', this.projectId).subscribe({
      next: response => { if (requestVersion === this.projectRequestVersion) this.activities.set(response.data || []); },
      error: error => { if (requestVersion === this.projectRequestVersion) this.error.set(error?.error?.message || 'Unable to load project activity.'); },
    });
  }
}
