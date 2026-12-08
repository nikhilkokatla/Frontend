import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ProjectDetail, ProjectMember, ProjectRole } from '../../core/models/project.model';
import { AuditService, ProjectMemberService, ProjectService, TicketService, UserService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

interface TicketRow { id: string; ticketKey: string; title: string; status: string; priority: string; assignee?: { fullName: string }; dueDate?: string; }
interface ActivityRow { id: string; actorFullName?: string; action?: string; summary?: string; createdAt: string; }
interface UserOption { id: string; fullName: string; email: string; status: string; }

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="project-page">
      <header><nav><a routerLink="/projects">Projects</a> / {{project()?.projectKey || 'Project'}}</nav><h1>{{project()?.name || 'Project'}}</h1>@if(permission.projectSettingsAllowed(projectId)){<a class="settings" [routerLink]="['/projects',projectId,'settings']">Project settings</a>}</header>
      <nav class="tabs"><a [class.active]="tab()==='Overview'" [routerLink]="['/projects',projectId]">Overview</a><a [class.active]="tab()==='Board'" [routerLink]="['/projects',projectId,'board']">Board</a><a [class.active]="tab()==='Tickets'" [routerLink]="['/projects',projectId,'tickets']">Tickets</a>@if(canManageMembers()){<a [class.active]="tab()==='Members'" [routerLink]="['/projects',projectId,'members']">Members</a>}<button [class.active]="tab()==='Activity'" type="button" (click)="showActivity()">Activity</button></nav>
      @if (loading()) { <p class="muted">Loading project...</p> }
      @if(error()){<div class="error" role="alert">{{error()}}</div>}
      @if(notice()){<div class="success" role="status">{{notice()}}</div>}
      @if(tab()==='Overview' && project(); as current){
        <div class="overview"><section class="panel"><div class="panel-heading"><h2>Project overview</h2><span class="status">{{current.status}}</span></div><p>{{current.description||'No description'}}</p><dl><div><dt>Project key</dt><dd>{{current.projectKey}}</dd></div><div><dt>Project lead</dt><dd>{{current.leadFullName}}</dd></div><div><dt>Template</dt><dd>{{current.templateName||'No template'}}</dd></div><div><dt>Dates</dt><dd>{{current.startDate||'—'}} to {{current.targetEndDate||'—'}}</dd></div></dl></section>
          <section class="panel"><h2>Ticket progress</h2><div class="progress"><span [style.width.%]="completion()"></span></div><strong>{{completion()}}% complete</strong><div class="metrics"><span>{{current.ticketMetrics.totalTickets}} total</span><span>{{current.ticketMetrics.openTickets}} open</span><span>{{current.ticketMetrics.inProgressTickets}} in progress</span></div></section></div>
      }
      @if(tab()==='Board' || tab()==='Tickets'){
        <div class="ticket-toolbar"><h2>{{tab()==='Board'?'Project board':'Project tickets'}}</h2>@if(permission.hasProjectPermission(projectId,'TICKET_CREATE')){<a class="create" [routerLink]="['/tickets/create']" [queryParams]="{projectId:projectId}">Create ticket</a>}</div>
        @if(tab()==='Board'){<div class="board">@for(status of boardStatuses;track status){<section class="column"><header><h3>{{statusLabel(status)}}</h3><span>{{ticketsFor(status).length}}</span></header>@for(ticket of ticketsFor(status);track ticket.id){<a class="ticket-card" [routerLink]="['/tickets',ticket.id]"><strong>{{ticket.ticketKey}}</strong><span>{{ticket.title}}</span><small>{{ticket.priority}} @if(ticket.assignee){ · {{ticket.assignee.fullName}} }</small></a>}@empty{<p class="empty">No tickets</p>}</section>}</div>}
        @else{<section class="ticket-list"><div class="thead"><span>ID</span><span>Title</span><span>Priority</span><span>Status</span><span>Assignee</span></div>@for(ticket of tickets();track ticket.id){<a class="ticket-row" [routerLink]="['/tickets',ticket.id]"><b>{{ticket.ticketKey}}</b><span>{{ticket.title}}</span><span>{{ticket.priority}}</span><span>{{statusLabel(ticket.status)}}</span><span>{{ticket.assignee?.fullName||'Unassigned'}}</span></a>}@empty{<p class="empty">No accessible tickets in this project.</p>}</section>}
      }
      @if(tab()==='Members'){
        <section class="panel"><div class="panel-heading"><h2>Project members</h2><span>{{members().length}} members</span></div>
          @if(canManageMembers()){<form class="add-member" (submit)="$event.preventDefault();addMember()"><label>Active organization member<select [value]="newMemberId()" (change)="newMemberId.set($any($event.target).value)"><option value="">Select member</option>@for(user of availableUsers();track user.id){<option [value]="user.id">{{user.fullName}} · {{user.email}}</option>}</select></label><label>Project role<select [value]="newMemberRole()" (change)="newMemberRole.set($any($event.target).value)">@for(role of projectRoles;track role){<option [value]="role">{{roleLabel(role)}}</option>}</select></label><button class="primary" type="submit" [disabled]="!newMemberId() || saving()">Add member</button></form>}
          <div class="member-list">@for(member of members();track member.userId){<article class="member-row"><div><strong>{{member.fullName}}</strong><small>{{member.email}}</small></div>@if(canManageMembers()){<select [value]="member.projectRole" (change)="updateMemberRole(member,$event)" [disabled]="saving()"><option [value]="member.projectRole">{{roleLabel(member.projectRole)}}</option>@for(role of projectRoles;track role){@if(role!==member.projectRole){<option [value]="role">{{roleLabel(role)}}</option>}}</select>}@else{<span>{{roleLabel(member.projectRole)}}</span>}@if(member.projectLead){<span class="lead">Project lead</span>}@if(canManageMembers() && !member.projectLead){<button class="remove" type="button" (click)="removeMember(member)">Remove</button>}</article>}@empty{<p class="empty">No project members loaded.</p>}</div>
        </section>
      }
      @if(tab()==='Activity'){<section class="panel"><h2>Project activity</h2>@for(activity of activities();track activity.id){<article class="activity-row"><div><strong>{{activity.actorFullName||'System'}}</strong><span>{{activity.summary||activity.action||'Project activity'}}</span></div><time>{{activity.createdAt|date:'medium'}}</time></article>}@empty{<p class="empty">No project activity is available.</p>}</section>}
    </section>`,
  styles: [`
    .project-page header{position:relative;margin-bottom:16px}.project-page header nav{font-size:12px;color:#526071}.project-page header nav a{color:inherit;text-decoration:none}.project-page h1{font-size:26px;margin:6px 0 18px}.settings{position:absolute;right:0;top:0;border:1px solid #cbd4dc;border-radius:5px;padding:9px 11px;text-decoration:none;color:#2d3b45;font-size:12px}.tabs{display:flex;gap:4px;border-bottom:1px solid #dce2eb;margin-bottom:18px;overflow-x:auto}.tabs a,.tabs button{white-space:nowrap;height:40px;border:0;border-bottom:3px solid transparent;background:transparent;padding:0 12px;color:#43535a;text-decoration:none;font-size:13px}.tabs .active{border-bottom-color:#18794e;color:#18794e;font-weight:700}.overview{display:grid;grid-template-columns:1.6fr 1fr;gap:18px}.panel{padding:18px 0;border-top:1px solid #dce2eb}.panel h2,.ticket-toolbar h2{font-size:16px;margin:0 0 12px}.panel p{line-height:1.6;color:#43535a}.panel-heading{display:flex;align-items:center;justify-content:space-between}.panel-heading h2{margin:0}.status{font-size:11px;color:#18794e}.panel dl{display:grid;grid-template-columns:1fr 1fr;gap:14px}.panel dl div{display:grid;gap:4px}.panel dt,.metrics{font-size:12px;color:#526071}.panel dd{margin:0;font-size:13px;font-weight:650}.progress{height:8px;background:#e8ecec;margin:18px 0 8px;overflow:hidden}.progress span{display:block;height:100%;background:#18794e}.metrics{display:flex;flex-wrap:wrap;gap:12px;margin-top:18px}.ticket-toolbar{display:flex;align-items:center;justify-content:space-between}.create,.primary{display:inline-flex;align-items:center;justify-content:center;height:38px;border:0;border-radius:5px;background:#3069a8;color:#fff;text-decoration:none;padding:0 13px;font-weight:700}.ticket-list{border-top:1px solid #dce2eb}.thead,.ticket-row{display:grid;grid-template-columns:100px minmax(160px,2fr) 100px 120px minmax(100px,1fr);gap:10px;align-items:center}.thead{padding:10px 8px;background:#edf1f3;color:#526071;font-size:12px;font-weight:700}.ticket-row{min-height:54px;padding:8px;border-bottom:1px solid #dce2eb;text-decoration:none;color:#141414;font-size:13px}.ticket-row b{color:#214f49}.board{display:grid;grid-template-columns:repeat(6,minmax(170px,1fr));gap:10px;overflow-x:auto;padding-bottom:8px}.column{min-height:300px;background:#f0f3f3;padding:10px}.column header{display:flex;justify-content:space-between;align-items:center;margin:0 0 10px}.column header h3{font-size:12px;margin:0}.column header span{font-size:11px;color:#526071}.ticket-card{display:grid;gap:8px;background:#fff;border:1px solid #dce2eb;border-radius:4px;padding:11px;margin-bottom:8px;color:#141414;text-decoration:none}.ticket-card strong{font-size:11px;color:#3069a8}.ticket-card span{font-size:13px}.ticket-card small{font-size:11px;color:#526071}.add-member{display:grid;grid-template-columns:minmax(220px,1fr) minmax(180px,.7fr) auto;gap:12px;align-items:end;margin:18px 0}.add-member label{display:grid;gap:6px;font-size:12px;font-weight:650}.add-member select,.member-row select{height:38px;border:1px solid #cbd4dc;border-radius:5px;padding:0 8px;background:#fff}.member-row{display:grid;grid-template-columns:minmax(180px,1fr) 200px 120px auto;gap:12px;align-items:center;padding:12px 0;border-top:1px solid #edf0f4;font-size:13px}.member-row div{display:grid;gap:4px}.member-row small{color:#526071;font-size:11px}.lead{font-size:11px;color:#18794e}.remove{border:0;background:none;color:#a61b1b;text-align:right}.activity-row{display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid #edf0f4}.activity-row div{display:grid;gap:4px}.activity-row span,.activity-row time{font-size:12px;color:#526071}.empty,.muted{color:#526071;padding:16px 0}.error,.success{padding:12px;border-radius:5px;margin:10px 0}.error{background:#fdeaea;color:#a61b1b}.success{background:#e7f5ed;color:#18794e}
    @media(max-width:850px){.overview{grid-template-columns:1fr}}@media(max-width:650px){.add-member{grid-template-columns:1fr}.member-row{grid-template-columns:1fr 1fr}.member-row div{grid-column:1/-1}.member-row .remove{grid-column:2}.panel dl{grid-template-columns:1fr 1fr}}
  `]
})
export class ProjectDetailComponent implements OnInit {
  readonly projectId: string;
  readonly tab = signal('Overview');
  readonly project = signal<ProjectDetail | null>(null);
  readonly tickets = signal<TicketRow[]>([]);
  readonly members = signal<ProjectMember[]>([]);
  readonly activeUsers = signal<UserOption[]>([]);
  readonly activities = signal<ActivityRow[]>([]);
  readonly newMemberId = signal('');
  readonly newMemberRole = signal<ProjectRole>('DEVELOPER');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly boardStatuses = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'IN_REVIEW', 'RESOLVED', 'CLOSED'];
  readonly projectRoles: ProjectRole[] = ['PROJECT_ADMIN', 'PROJECT_MANAGER', 'SCRUM_MASTER', 'PRODUCT_OWNER', 'BUSINESS_ANALYST', 'TECHNICAL_LEAD', 'DEVELOPER', 'QA_ENGINEER', 'DEVOPS_ENGINEER', 'RELEASE_MANAGER', 'UI_UX_DESIGNER', 'TECHNICAL_REVIEWER', 'VIEWER', 'STAKEHOLDER'];

  constructor(
    route: ActivatedRoute,
    private projects: ProjectService,
    private ticketService: TicketService,
    private memberService: ProjectMemberService,
    private userService: UserService,
    private audit: AuditService,
    readonly permission: PermissionStore,
  ) {
    this.projectId = route.snapshot.paramMap.get('projectId') || '';
    const routeTab = route.snapshot.data['tab'];
    if (routeTab) this.tab.set(routeTab);
  }

  ngOnInit(): void {
    this.loadProject();
    this.loadTickets();
    if (this.tab() === 'Members') this.loadMembers();
    if (this.tab() === 'Activity') this.loadActivity();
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

  showActivity(): void { this.tab.set('Activity'); this.loadActivity(); }

  loadProject(): void {
    this.loading.set(true);
    this.projects.getProject(this.projectId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.project.set(response.data),
      error: error => this.error.set(error?.error?.message || 'Unable to load project.'),
    });
  }

  loadTickets(): void {
    this.ticketService.getTickets({ projectId: this.projectId, page: 0, size: 100 }).subscribe({
      next: response => this.tickets.set((response.data?.content || []) as TicketRow[]),
      error: error => this.error.set(error?.error?.message || 'Unable to load project tickets.'),
    });
  }

  loadMembers(): void {
    this.memberService.getMembers(this.projectId).subscribe({
      next: response => { this.members.set(response.data || []); this.loadEligibleUsers(); },
      error: error => this.error.set(error?.error?.message || 'Unable to load project members.'),
    });
  }

  private loadEligibleUsers(): void {
    if (!this.canManageMembers()) return;
    this.userService.getUsers({ status: 'ACTIVE', size: 100, sort: 'fullName,asc' }).subscribe({
      next: response => this.activeUsers.set(response.data?.content || []),
      error: error => this.error.set(error?.error?.message || 'Unable to load eligible users.'),
    });
  }

  availableUsers(): UserOption[] {
    const members = new Set(this.members().map(member => member.userId));
    return this.activeUsers().filter(user => !members.has(user.id));
  }

  addMember(): void {
    const userId = this.newMemberId();
    if (!this.canManageMembers() || !userId || this.saving()) return;
    this.saving.set(true);
    this.memberService.addMember(this.projectId, { userId, projectRole: this.newMemberRole() }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.newMemberId.set(''); this.loadMembers(); this.notice.set('Project member added.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to add this project member.'),
    });
  }

  updateMemberRole(member: ProjectMember, event: Event): void {
    const projectRole = (event.target as HTMLSelectElement).value as ProjectRole;
    if (!this.canManageMembers() || projectRole === member.projectRole || this.saving()) return;
    this.saving.set(true);
    this.memberService.updateRole(this.projectId, member.userId, { projectRole }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.notice.set('Project role updated.'); this.loadMembers(); },
      error: error => { this.error.set(error?.error?.message || 'Unable to update project role.'); this.loadMembers(); },
    });
  }

  removeMember(member: ProjectMember): void {
    if (!this.canManageMembers() || !confirm(`Remove ${member.fullName} from this project?`)) return;
    this.memberService.removeMember(this.projectId, member.userId).subscribe({
      next: () => { this.notice.set('Project member removed.'); this.loadMembers(); },
      error: error => this.error.set(error?.error?.message || 'Unable to remove this project member.'),
    });
  }

  loadActivity(): void {
    this.audit.getEntityActivity('PROJECT', this.projectId).subscribe({
      next: response => this.activities.set((response.data || []) as ActivityRow[]),
      error: error => this.error.set(error?.error?.message || 'Unable to load project activity.'),
    });
  }
}
