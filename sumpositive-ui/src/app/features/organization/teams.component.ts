import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Department } from '../../core/models/department.model';
import { Team, TeamRequest } from '../../core/models/team.model';
import { DepartmentService, TeamService, UserService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

interface UserOption { id: string; fullName: string; email: string; status: string; }

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="page">
      <header><div><nav><a routerLink="/organization">Organization</a> / Teams</nav><h1>{{ team() ? team()?.name : 'Teams' }}</h1></div>@if(!teamId && canManage()){<button class="primary" type="button" (click)="beginCreate()">Create team</button>}</header>
      @if (loading()) { <p class="muted">Loading teams...</p> }
      @if (error()) { <div class="notice error" role="alert">{{ error() }}</div> }
      @if (notice()) { <div class="notice success" role="status">{{ notice() }}</div> }
        @if (editing()) {
          <form class="form-panel" [formGroup]="form" (ngSubmit)="save()"><h2>{{ changingDepartment() ? 'Change team department' : editingId() ? 'Edit team' : 'New team' }}</h2>@if (originalTeam(); as original) { <p>Current department: {{ original.departmentName }}</p> }<div class="fields">@if (!changingDepartment()) { <label>Team name<input formControlName="name" maxlength="100"></label> }<label>Department<select formControlName="departmentId"><option value="">Select department</option>@for(dept of departments();track dept.id){<option [value]="dept.id">{{dept.name}}</option>}</select></label>@if (!changingDepartment()) { <label>Team lead<select formControlName="leadUserId"><option value="">No team lead</option>@if (retainedLead(); as lead) { <option [value]="lead.leadUserId">{{ lead.leadFullName }}</option> }@for(user of activeUsers();track user.id){<option [value]="user.id">{{user.fullName}} · {{user.email}}</option>}</select></label><label class="wide">Description<textarea formControlName="description" maxlength="500" rows="3"></textarea></label> }</div><div class="actions"><button class="secondary" type="button" (click)="editing.set(false)">Cancel</button><button class="primary" type="submit" [disabled]="form.invalid || saving() || (changingDepartment() && form.controls.departmentId.value === originalTeam()?.departmentId)">{{saving()?'Saving...':'Save team'}}</button></div></form>
        }
      @if (teamId) {
        @if (team(); as current) {
          <section class="detail">
            <div class="summary"><div><span>Department</span><strong>{{current.departmentName}}</strong></div><div><span>Team lead</span><strong>{{current.leadFullName || 'Not assigned'}}</strong></div><div><span>Members</span><strong>{{current.membersCount}}</strong></div></div>
            <p>{{current.description || 'No description'}}</p>
            @if (canManage()) {
              <div class="section-heading" id="members"><h2>Team members</h2><button class="secondary" type="button" (click)="beginEdit(current)">Edit team</button><button class="secondary" type="button" (click)="beginEdit(current, true)">Change Department</button></div>
              <form class="add-form" [formGroup]="memberForm" (ngSubmit)="addMember()"><label>Add active organization user<select formControlName="userId"><option value="">Select user</option>@for(user of availableUsers();track user.id){<option [value]="user.id">{{user.fullName}} · {{user.email}}</option>}</select></label><label class="check"><input type="checkbox" formControlName="teamLead"> Make team lead</label><button class="primary" type="submit" [disabled]="memberForm.invalid || saving()">Add member</button></form>
            }
            <div class="table-head"><span>Member</span><span>Role</span><span>Lead</span><span></span></div>
            @for(member of current.members;track member.userId){<article class="row"><div><strong>{{member.fullName}}</strong><small>{{member.email}}</small></div><span>{{member.roleLabel}}</span><span>{{member.teamLead ? 'Yes' : 'No'}}</span>@if(canManage()){<button class="danger-action" type="button" [disabled]="saving()" (click)="removeMember(member.userId, member.fullName)">Remove Member</button>}</article>}@empty{<p class="empty">No members in this team.</p>}
            <a class="back" routerLink="/teams">Back to teams</a>
          </section>
        }
      } @else {
        <div class="toolbar"><input [value]="search()" (input)="setSearch($event)" placeholder="Search teams"><select [value]="departmentFilter()" (change)="setDepartmentFilter($event)"><option value="">All departments</option>@for(dept of departments();track dept.id){<option [value]="dept.id">{{dept.name}}</option>}</select><button class="secondary" type="button" (click)="loadList()">Apply filters</button></div>
        <section class="table-panel"><div class="table-head team-directory"><span>Team</span><span>Department</span><span>Lead</span><span>Members</span><span>Actions</span></div>@for(item of filteredTeams();track item.id){<article class="row team-directory"><div><a [routerLink]="['/teams',item.id]"><strong>{{item.name}}</strong></a><small>{{item.description || 'No description'}}</small></div><span>{{item.departmentName}}</span><span>{{item.leadFullName || 'Not assigned'}}</span><span>{{item.membersCount}}</span><details><summary>Actions</summary><div><a [routerLink]="['/teams',item.id]">View Team Details</a>@if (canManage()) { <button type="button" (click)="beginEdit(item)">Edit Team</button><button type="button" (click)="beginEdit(item, true)">Change Department</button><a [routerLink]="['/teams',item.id]" fragment="members">Manage Members</a> }</div></details></article>}@empty{<p class="empty">No teams found.</p>}</section>
      }
    </section>`,
  styles: [`
    .page header{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:20px}.page nav{font-size:12px;color:var(--text-secondary)}.page nav a{color:inherit;text-decoration:none}h1{font-size:26px;margin:6px 0}.primary,.secondary{height:40px;padding:0 15px;border-radius:var(--radius);font-weight:700}.primary{border:0;background:var(--primary-color);color:#fff}.secondary{border:1px solid var(--input-border-color);background:var(--surface-color);color:var(--text-secondary)}.toolbar{display:flex;gap:8px;margin-bottom:14px}.toolbar input,.toolbar select{height:40px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px}.toolbar input{width:min(330px,50%)}
    .form-panel,.table-panel,.detail{border-top:1px solid var(--border-color);padding:20px 0;margin-bottom:18px}.form-panel h2,.section-heading h2{font-size:16px;margin:0 0 16px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.fields label,.add-form label{display:grid;gap:7px;font-size:13px;font-weight:650}.fields input,.fields select,.fields textarea,.add-form select{width:100%;height:42px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px;background:var(--surface-color)}.fields textarea{height:auto;padding:10px;resize:vertical}.wide{grid-column:1/-1}.actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}.summary{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;padding:4px 0 18px}.summary div{display:grid;gap:4px}.summary span,.row small{font-size:12px;color:var(--text-secondary)}.summary strong{font-size:14px}.section-heading{display:flex;justify-content:space-between;align-items:center;margin-top:24px}.add-form{display:grid;grid-template-columns:minmax(220px,1fr) auto auto;gap:12px;align-items:end;margin:16px 0}.check{display:flex;align-items:center;gap:7px;height:40px;font-size:13px}.table-head,.row{display:grid;grid-template-columns:minmax(200px,2fr) minmax(140px,1fr) minmax(90px,.7fr) 100px;gap:12px;align-items:center}.table-head{padding:10px 12px;color:var(--text-secondary);background:var(--surface-muted);font-size:12px;font-weight:700}.row{min-height:60px;padding:10px 12px;border-bottom:1px solid var(--border-color);text-decoration:none;color:var(--text-primary)}.row div{display:grid;gap:4px}.row button{border:0;background:none;color:var(--error-color);text-align:right}.empty,.muted{padding:24px;color:var(--text-secondary)}.notice{padding:12px;border-radius:var(--radius);margin:12px 0}.error{background:var(--error-bg);color:var(--error-color)}.success{background:var(--success-bg);color:var(--success-color)}.back{display:inline-block;margin-top:20px}
    .team-directory { grid-template-columns: minmax(130px,2fr) minmax(100px,1fr) minmax(90px,1fr) 65px 145px; } .team-directory details button { text-align: left; color: var(--link-color); } summary { cursor: pointer; }
    @media(max-width:700px){.fields,.summary{grid-template-columns:1fr}.wide{grid-column:auto}.toolbar{flex-wrap:wrap}.add-form{grid-template-columns:1fr}.table-head{display:none}.row{grid-template-columns:1fr 1fr}.row div{grid-column:1/-1}}
  `]
})
export class TeamsComponent implements OnInit {
  readonly teams = signal<Team[]>([]);
  readonly departments = signal<Department[]>([]);
  readonly activeUsers = signal<UserOption[]>([]);
  readonly team = signal<Team | null>(null);
  readonly teamId: string;
  readonly search = signal('');
  readonly departmentFilter = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly editing = signal(false);
  readonly changingDepartment = signal(false);
  readonly originalTeam = signal<Team | null>(null);
  readonly editingId = signal<string | null>(null);
  readonly error = signal('');
  readonly notice = signal('');
  readonly form;
  readonly memberForm;

  constructor(
    fb: FormBuilder,
    route: ActivatedRoute,
    private teamsApi: TeamService,
    private departmentsApi: DepartmentService,
    private usersApi: UserService,
    readonly permissions: PermissionStore,
  ) {
    this.teamId = route.snapshot.paramMap.get('teamId') || '';
    this.departmentFilter.set(route.snapshot.queryParamMap.get('departmentId') || '');
    this.form = fb.nonNullable.group({
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      description: ['', Validators.maxLength(500)],
      departmentId: ['', Validators.required],
      leadUserId: [''],
    });
    this.memberForm = fb.nonNullable.group({ userId: ['', Validators.required], teamLead: [false] });
  }

  ngOnInit(): void {
    this.departmentsApi.getDepartments().subscribe({ next: response => this.departments.set(response.data || []) });
    if (this.canManage()) {
      this.usersApi.getUsers({ status: 'ACTIVE', size: 100, sort: 'fullName,asc' }).subscribe({
        next: response => this.activeUsers.set((response.data?.content || []) as UserOption[]),
      });
    }
    if (this.teamId) this.loadDetail();
    else this.loadList();
  }

  canManage(): boolean { return this.permissions.hasOrganizationPermission('ORG_MANAGE_TEAMS'); }

  availableUsers(): UserOption[] {
    const existing = new Set(this.team()?.members.map(member => member.userId) || []);
    return this.activeUsers().filter(user => !existing.has(user.id));
  }

  filteredTeams(): Team[] {
    const search = this.search().trim().toLowerCase();
    return this.teams().filter(team =>
      (!this.departmentFilter() || team.departmentId === this.departmentFilter())
      && (!search || `${team.name} ${team.description || ''} ${team.departmentName}`.toLowerCase().includes(search))
    );
  }

  setSearch(event: Event): void { this.search.set((event.target as HTMLInputElement).value); }
  setDepartmentFilter(event: Event): void { this.departmentFilter.set((event.target as HTMLSelectElement).value); }

  loadList(): void {
    this.loading.set(true);
    this.error.set('');
    this.teamsApi.getTeams({ search: this.search() || undefined, departmentId: this.departmentFilter() || undefined }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.teams.set(response.data || []),
      error: error => this.error.set(error?.error?.message || 'Unable to load teams.'),
    });
  }

  loadDetail(): void {
    this.loading.set(true);
    this.teamsApi.getTeam(this.teamId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.team.set(response.data),
      error: error => this.error.set(error?.error?.message || 'Unable to load team details.'),
    });
  }

  beginCreate(): void {
    this.changingDepartment.set(false);
    this.originalTeam.set(null);
    this.editingId.set(null);
    this.form.reset({ name: '', description: '', departmentId: '', leadUserId: '' });
    this.editing.set(true);
    this.error.set('');
  }

  beginEdit(team: Team, departmentOnly = false): void {
    if (!this.canManage() || this.saving()) return;
    this.changingDepartment.set(departmentOnly);
    this.originalTeam.set(team);
    this.editingId.set(team.id);
    this.form.reset({ name: team.name, description: team.description || '', departmentId: team.departmentId, leadUserId: team.leadUserId || '' });
    this.editing.set(true);
    this.error.set('');
  }

  retainedLead(): Team | null {
    const team = this.originalTeam();
    return team?.leadUserId && !this.activeUsers().some(user => user.id === team.leadUserId) ? team : null;
  }

  save(): void {
    if (!this.canManage() || this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const team = this.originalTeam();
    const department = this.departments().find(item => item.id === value.departmentId);
    if (!department || (this.changingDepartment() && team?.departmentId === department.id)) return;
    if (team && team.departmentId !== department.id &&
        !confirm("Move " + team.name + " from " + team.departmentName + " to " + department.name + "?")) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    const request: TeamRequest = { ...value, leadUserId: value.leadUserId || null };
    const id = this.editingId();
    const operation = id ? this.teamsApi.update(id, request) : this.teamsApi.create(request);
    operation.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => {
        this.editing.set(false);
        this.notice.set(id ? 'Team updated.' : 'Team created.');
        if (this.teamId) this.team.set(response.data);
        else this.loadList();
      },
      error: error => this.error.set(error?.error?.message || 'Unable to save team.'),
    });
  }

  addMember(): void {
    const { userId, teamLead } = this.memberForm.getRawValue();
    if (!this.canManage() || !this.teamId || this.saving() || !this.availableUsers().some(user => user.id === userId)) return;
    this.saving.set(true);
    this.error.set('');
    this.teamsApi.addMember(this.teamId, { userId, teamLead }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { this.team.set(response.data); this.notice.set('Team member added.'); this.memberForm.reset({ userId: '', teamLead: false }); },
      error: error => this.error.set(error?.error?.message || 'Unable to add this user to the team.'),
    });
  }

  removeMember(userId: string, fullName: string): void {
    if (!this.canManage() || this.saving() || !this.team()?.members.some(member => member.userId === userId) || !confirm(`Remove ${fullName} from this team?`)) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.teamsApi.removeMember(this.teamId, userId).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { this.team.set(response.data); this.notice.set('Team member removed.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to remove team member.'),
    });
  }
}
