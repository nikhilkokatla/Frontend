import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, expand, finalize, reduce, switchMap } from 'rxjs';
import { UserSummary } from '../../core/models/user.model';
import { Department, DepartmentRequest } from '../../core/models/department.model';
import { DepartmentService, UserService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

interface UserOption { id: string; fullName: string; email: string; status: string; }

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="page">
      <header><div><nav><a routerLink="/organization">Organization</a> / Departments</nav><h1>{{ department() ? department()?.name : 'Departments' }}</h1></div>@if(!departmentId && canManage()){<button class="primary" type="button" (click)="beginCreate()">Create department</button>}</header>
      @if (loading()) { <p class="muted">Loading departments...</p> }
      @if (error()) { <div class="notice error" role="alert">{{ error() }}</div> }
      @if (notice()) { <div class="notice success" role="status">{{ notice() }}</div> }
        @if (editing()) {
          <form class="form-panel" [formGroup]="form" (ngSubmit)="save()">
            <h2>{{ editingId() ? 'Edit department' : 'New department' }}</h2>
            <div class="fields">
              <label>Department name<input formControlName="name" maxlength="100"></label>
              <label>Department head<select formControlName="headUserId"><option value="">No department head</option>@for(user of activeUsers();track user.id){<option [value]="user.id">{{user.fullName}} · {{user.email}}</option>}</select></label>
              <label class="wide">Description<textarea formControlName="description" maxlength="500" rows="3"></textarea></label>
            </div>
            <div class="actions"><button class="secondary" type="button" (click)="cancelEdit()">Cancel</button><button class="primary" type="submit" [disabled]="form.invalid || saving()">{{ saving() ? 'Saving...' : 'Save department' }}</button></div>
          </form>
        }
      @if (departmentId) {
        @if (department(); as item) {
          <section class="detail">
            <dl><div><dt>Name</dt><dd>{{ item.name }}</dd></div><div><dt>Department head</dt><dd>{{ item.headFullName || 'Not assigned' }}</dd></div><div><dt>Teams</dt><dd>{{ item.teamsCount }}</dd></div><div><dt>Team members</dt><dd>{{ item.membersCount }}</dd></div><div class="wide"><dt>Description</dt><dd>{{ item.description || 'No description' }}</dd></div></dl>
            @if (canManage()) { <button class="secondary" type="button" (click)="beginEdit(item)">Edit department</button> }
            <section class="form-panel" id="members">
              <h2>Department members</h2>
              @if (membersLoading()) { <p role="status">Loading members...</p> }
              @if (canManageMembers() && !membersLoading()) {
                <div class="fields"><label>Add an employee<select #employee><option value="">Select employee</option>
                  @for (candidate of eligibleUsers(); track candidate.id) { <option [value]="candidate.id">{{ candidate.fullName }} ({{ candidate.departmentName || "No department" }})</option> }
                </select></label></div>
                <button class="secondary" type="button" [disabled]="saving()" (click)="addMember(employee.value)">Add employee</button>
                <div class="fields"><label>Transfer destination<select #destination><option value="">Select department</option>
                  @for (other of departmentOptions(); track other.id) { <option [value]="other.id">{{ other.name }}</option> }
                </select></label></div>
                @for (member of members(); track member.id) {
                  <p class="member-actions"><a [routerLink]="['/users', member.id]">{{ member.fullName }}</a>
                    <button class="secondary" type="button" [disabled]="saving()" (click)="transferMember(member, destination.value)">Transfer</button>
                    <button class="secondary" type="button" [disabled]="saving()" (click)="changeMembership(member, null)">Remove member</button>
                  </p>
                } @empty { <p>No employees are assigned to this department.</p> }
              } @else if (!membersLoading()) {
                @for (member of members(); track member.id) { <p>{{ member.fullName }}</p> } @empty { <p>No employees are assigned to this department.</p> }
              }
            </section>
            <a class="back" routerLink="/departments">Back to departments</a>
          </section>
        }
      } @else {
        <div class="toolbar"><label>Search departments<input [value]="search()" (input)="setSearch($event)" placeholder="Name or description"></label></div>
        <section class="table-panel">
          <div class="table-head"><span>Department</span><span>Department head</span><span>Teams</span><span>Team members</span><span>Actions</span></div>
          @for(item of filteredDepartments();track item.id){
            <article class="row"><a class="name" [routerLink]="['/departments', item.id]"><strong>{{ item.name }}</strong><small>{{ item.description || 'No description' }}</small></a><span>{{ item.headFullName || 'Not assigned' }}</span><span>{{ item.teamsCount }}</span><span>{{ item.membersCount }}</span><div class="row-actions"><a [routerLink]="['/departments',item.id]">View Department Details</a><a [routerLink]="['/departments',item.id]" fragment="members">Manage Members</a>@if(canManage()){<button type="button" (click)="beginEdit(item)">Edit Department</button><button type="button" class="danger-action" [disabled]="saving()" (click)="removal.set(item); removalError.set(''); removalDialog.showModal()">Remove Department</button>}</div></article>
          } @empty { <p class="empty">No departments match this search.</p> }
        </section>
      }
      <dialog #removalDialog class="removal-dialog" aria-labelledby="department-removal-title">
        @if (removal(); as item) {
          <h2 id="department-removal-title">Remove {{ item.name }}?</h2>
          <p>{{ item.teamsCount }} associated teams &middot; {{ item.membersCount }} distinct team members</p>
          @if (item.teamsCount > 0) {
            <p>Move every team to another department before removing {{ item.name }}. Moving a team preserves its members and their project access.</p>
          } @else {
            <p>Removing the department clears its references from related records. Employees, projects, tickets and access assignments are preserved.</p>
          }
          @if (removalError()) { <p class="notice error" role="alert">{{ removalError() }}</p> }
          <div class="actions">
            <button class="secondary" type="button" (click)="removalDialog.close()">Cancel</button>
            @if (item.teamsCount > 0 || removalError()) {
              <a class="secondary manage-teams" routerLink="/teams" [queryParams]="{ departmentId: item.id }" (click)="removalDialog.close()">Manage Teams</a>
            }
            @if (item.teamsCount === 0) {
              <button class="primary" type="button" [disabled]="saving()" (click)="remove(item, removalDialog)">Remove Department</button>
            }
          </div>
        }
      </dialog>
    </section>`,
  styles: [`
    .page header{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:20px}.page nav{font-size:12px;color:var(--text-secondary)}.page nav a{color:inherit;text-decoration:none}h1{font-size:26px;margin:6px 0}.primary,.secondary{height:40px;padding:0 15px;border-radius:var(--radius);font-weight:700}.primary{border:0;background:var(--primary-color);color:#fff}.secondary{border:1px solid var(--input-border-color);background:var(--surface-color);color:var(--text-secondary)}.toolbar{margin-bottom:14px}.toolbar label{display:grid;gap:6px;max-width:380px;font-size:12px;font-weight:700}.toolbar input{height:40px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px}
    .form-panel,.table-panel,.detail{border-top:1px solid var(--border-color);padding:20px 0;margin-bottom:18px}.form-panel h2{font-size:16px;margin:0 0 16px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.fields label{display:grid;gap:7px;font-size:13px;font-weight:650}.fields input,.fields select,.fields textarea{width:100%;height:42px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px;background:var(--surface-color)}.fields textarea{height:auto;padding:10px;resize:vertical}.wide{grid-column:1/-1}.actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
    .table-head,.row{display:grid;grid-template-columns:minmax(200px,2fr) minmax(140px,1.3fr) 70px 80px 150px;gap:12px;align-items:center}.table-head{padding:10px 12px;color:var(--text-secondary);background:var(--surface-muted);font-size:12px;font-weight:700}.row{min-height:64px;padding:10px 12px;border-bottom:1px solid var(--border-color)}.name{display:grid;gap:4px;text-decoration:none;color:var(--success-color)}.name small{font-size:12px;color:var(--text-secondary);font-weight:400}.row-actions{display:flex;gap:8px}.row-actions button{border:0;background:none;color:var(--link-color);padding:5px}.row-actions .danger-action{color:var(--error-color)}.row-actions button:disabled{opacity:.45;cursor:not-allowed}.empty,.muted{padding:24px;color:var(--text-secondary)}.notice{padding:12px;border-radius:var(--radius);margin:12px 0}.error{background:var(--error-bg);color:var(--error-color)}.success{background:var(--success-bg);color:var(--success-color)}
    .detail{max-width:760px}.detail dl{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:0 0 20px}.detail dl div{border-bottom:1px solid var(--border-color);padding-bottom:12px}.detail dt{font-size:12px;color:var(--text-secondary)}.detail dd{margin:5px 0 0;font-weight:650}.detail .wide{grid-column:1/-1}.back{margin-left:14px}
    .row-actions,.member-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } .row-actions a { padding: 5px; } .form-panel > .secondary { margin-block: 8px 16px; }
    .removal-dialog { width: min(480px, 90vw); padding: 20px; } .removal-dialog h2 { margin: 0; } .removal-dialog .actions { flex-wrap: wrap; } .manage-teams { display: inline-flex; align-items: center; text-decoration: none; }
    @media(max-width:760px){.fields,.detail dl{grid-template-columns:1fr}.wide{grid-column:auto}.table-head{display:none}.row{grid-template-columns:1fr 1fr}.name{grid-column:1/-1}.row-actions{grid-column:1/-1}}
  `]
})
export class DepartmentsComponent implements OnInit {
  readonly directory = signal<UserSummary[]>([]);
  readonly membersLoading = signal(false);
  readonly departments = signal<Department[]>([]);
  readonly activeUsers = signal<UserOption[]>([]);
  readonly department = signal<Department | null>(null);
  readonly departmentId: string;
  readonly search = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly editing = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly error = signal('');
  readonly removal = signal<Department | null>(null);
  readonly removalError = signal('');
  readonly notice = signal('');
  readonly form;

  constructor(
    fb: FormBuilder,
    route: ActivatedRoute,
    private departmentsApi: DepartmentService,
    private usersApi: UserService,
    readonly permissions: PermissionStore,
  ) {
    this.departmentId = route.snapshot.paramMap.get('departmentId') || '';
    this.form = fb.nonNullable.group({
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      description: ['', Validators.maxLength(500)],
      headUserId: [''],
    });
  }

  ngOnInit(): void {
    if (this.departmentId) {
      this.loadDetail();
      this.loadMembers();
      if (this.canManageMembers()) this.loadList();
    }
    else this.loadList();
    if (this.canManage() && (!this.departmentId || !this.canManageMembers())) {
      this.usersApi.getUsers({ status: 'ACTIVE', size: 100, sort: 'fullName,asc' }).subscribe({
        next: response => this.activeUsers.set((response.data?.content || []) as UserOption[]),
      });
    }
  }

  canManage(): boolean { return this.permissions.hasOrganizationPermission('ORG_MANAGE_TEAMS'); }

  canManageMembers(): boolean { return this.permissions.hasOrganizationPermission('ORG_MANAGE_USERS'); }
  members(): UserSummary[] { return this.directory().filter(user => user.departmentId === this.departmentId); }
  eligibleUsers(): UserSummary[] { return this.directory().filter(user => user.status === "ACTIVE" && user.departmentId !== this.departmentId); }
  departmentOptions(): Department[] { return this.departments().filter(item => item.id !== this.departmentId); }

  private loadMembers(): void {
    this.membersLoading.set(true);
    const query = this.canManageMembers() ? {} : { departmentId: this.departmentId };
    const page = (index: number) => this.usersApi.getUsers({ ...query, page: index, size: 100, sort: "fullName,asc" });
    page(0).pipe(
      expand(({ data }) => data.pageNumber + 1 < data.totalPages ? page(data.pageNumber + 1) : EMPTY),
      reduce((users, { data }) => users.concat(data.content), [] as UserSummary[]),
      finalize(() => this.membersLoading.set(false)),
    ).subscribe({
      next: users => { this.directory.set(users); if (this.canManageMembers()) this.activeUsers.set(users.filter(user => user.status === "ACTIVE")); },
      error: error => this.error.set(error?.error?.message || "Unable to load department members."),
    });
  }

  addMember(userId: string): void {
    const user = this.eligibleUsers().find(candidate => candidate.id === userId);
    if (user && this.department()) this.changeMembership(user, this.department());
  }

  transferMember(user: UserSummary, departmentId: string): void {
    const destination = this.departmentOptions().find(item => item.id === departmentId);
    if (destination) this.changeMembership(user, destination);
  }

  changeMembership(user: UserSummary, destination: Department | null): void {
    if (!this.canManageMembers() || this.saving()) return;
    const message = destination
      ? "Move " + user.fullName + " from " + (user.departmentName || "no department") + " to " + destination.name + "?"
      : "Remove " + user.fullName + " from this department?";
    if (!confirm(message)) return;
    this.saving.set(true);
    this.error.set("");
    this.notice.set("");
    this.usersApi.getUser(user.id).pipe(
      switchMap(({ data }) => {
        if (data.departmentId !== user.departmentId) throw new Error("The employee department changed. Review the updated membership and try again.");
        return this.usersApi.updateUser(user.id, { fullName: data.fullName, jobTitle: data.jobTitle || undefined,
          phoneNumber: data.phoneNumber || undefined, departmentId: destination?.id ?? null });
      }),
      finalize(() => this.saving.set(false)),
    ).subscribe({
      next: ({ data }) => {
        this.directory.update(users => users.map(item => item.id === user.id ? data : item));
        this.notice.set(destination ? "Employee department updated." : "Employee removed from the department.");
        this.loadDetail();
        this.loadMembers();
      },
      error: error => {
        this.error.set(error?.error?.message || error?.message || "Unable to update department membership.");
        this.loadMembers();
      },
    });
  }

  filteredDepartments(): Department[] {
    const query = this.search().trim().toLowerCase();
    return query ? this.departments().filter(item => `${item.name} ${item.description || ''}`.toLowerCase().includes(query)) : this.departments();
  }

  setSearch(event: Event): void { this.search.set((event.target as HTMLInputElement).value); }

  loadList(): void {
    this.loading.set(true);
    this.error.set('');
    this.departmentsApi.getDepartments({ search: this.search() || undefined }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.departments.set(response.data || []),
      error: error => this.error.set(error?.error?.message || 'Unable to load departments.'),
    });
  }

  loadDetail(): void {
    this.loading.set(true);
    this.departmentsApi.getDepartment(this.departmentId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.department.set(response.data),
      error: error => this.error.set(error?.error?.message || 'Unable to load department details.'),
    });
  }

  beginCreate(): void {
    this.editingId.set(null);
    this.form.reset({ name: '', description: '', headUserId: '' });
    this.editing.set(true);
    this.error.set('');
  }

  beginEdit(item: Department): void {
    this.editingId.set(item.id);
    this.form.reset({ name: item.name, description: item.description || '', headUserId: item.headUserId || '' });
    this.editing.set(true);
    this.error.set('');
  }

  cancelEdit(): void { this.editing.set(false); this.editingId.set(null); }

  save(): void {
    if (!this.canManage() || this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    const value = this.form.getRawValue();
    const request: DepartmentRequest = { ...value, headUserId: value.headUserId || null };
    const id = this.editingId();
    const operation = id ? this.departmentsApi.update(id, request) : this.departmentsApi.create(request);
    operation.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => { this.cancelEdit(); this.notice.set(id ? 'Department updated.' : 'Department created.'); if (this.departmentId) this.loadDetail(); else this.loadList(); },
      error: error => this.error.set(error?.error?.message || 'Unable to save department.'),
    });
  }

  remove(item: Department, dialog: HTMLDialogElement): void {
    if (!this.canManage() || item.teamsCount > 0 || this.saving()) return;
    this.saving.set(true);
    this.removalError.set('');
    this.notice.set('');
    this.departmentsApi.delete(item.id).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        dialog.close();
        this.notice.set('Department removed.');
        this.loadList();
      },
      error: error => {
        this.removalError.set(error?.error?.message || 'Unable to remove department.');
      },
    });
  }
}
