import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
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
      @if (departmentId) {
        @if (department(); as item) {
          <section class="detail">
            <dl><div><dt>Name</dt><dd>{{ item.name }}</dd></div><div><dt>Department head</dt><dd>{{ item.headFullName || 'Not assigned' }}</dd></div><div><dt>Teams</dt><dd>{{ item.teamsCount }}</dd></div><div><dt>Members</dt><dd>{{ item.membersCount }}</dd></div><div class="wide"><dt>Description</dt><dd>{{ item.description || 'No description' }}</dd></div></dl>
            @if (canManage()) { <button class="secondary" type="button" (click)="beginEdit(item)">Edit department</button> }
            <a class="back" routerLink="/departments">Back to departments</a>
          </section>
        }
      } @else {
        <div class="toolbar"><label>Search departments<input [value]="search()" (input)="setSearch($event)" placeholder="Name or description"></label></div>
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
        <section class="table-panel">
          <div class="table-head"><span>Department</span><span>Department head</span><span>Teams</span><span>Members</span><span>Actions</span></div>
          @for(item of filteredDepartments();track item.id){
            <article class="row"><a class="name" [routerLink]="['/departments', item.id]"><strong>{{ item.name }}</strong><small>{{ item.description || 'No description' }}</small></a><span>{{ item.headFullName || 'Not assigned' }}</span><span>{{ item.teamsCount }}</span><span>{{ item.membersCount }}</span><div class="row-actions">@if(canManage()){<button type="button" (click)="beginEdit(item)">Edit</button><button type="button" class="danger-action" [disabled]="item.teamsCount > 0" [title]="item.teamsCount ? 'Move or delete its teams first' : 'Delete department'" (click)="remove(item)">Delete</button>}</div></article>
          } @empty { <p class="empty">No departments match this search.</p> }
        </section>
      }
    </section>`,
  styles: [`
    .page header{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:20px}.page nav{font-size:12px;color:var(--text-secondary)}.page nav a{color:inherit;text-decoration:none}h1{font-size:26px;margin:6px 0}.primary,.secondary{height:40px;padding:0 15px;border-radius:var(--radius);font-weight:700}.primary{border:0;background:var(--primary-color);color:#fff}.secondary{border:1px solid var(--input-border-color);background:var(--surface-color);color:var(--text-secondary)}.toolbar{margin-bottom:14px}.toolbar label{display:grid;gap:6px;max-width:380px;font-size:12px;font-weight:700}.toolbar input{height:40px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px}
    .form-panel,.table-panel,.detail{border-top:1px solid var(--border-color);padding:20px 0;margin-bottom:18px}.form-panel h2{font-size:16px;margin:0 0 16px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.fields label{display:grid;gap:7px;font-size:13px;font-weight:650}.fields input,.fields select,.fields textarea{width:100%;height:42px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px;background:var(--surface-color)}.fields textarea{height:auto;padding:10px;resize:vertical}.wide{grid-column:1/-1}.actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
    .table-head,.row{display:grid;grid-template-columns:minmax(200px,2fr) minmax(140px,1.3fr) 70px 80px 150px;gap:12px;align-items:center}.table-head{padding:10px 12px;color:var(--text-secondary);background:var(--surface-muted);font-size:12px;font-weight:700}.row{min-height:64px;padding:10px 12px;border-bottom:1px solid var(--border-color)}.name{display:grid;gap:4px;text-decoration:none;color:var(--success-color)}.name small{font-size:12px;color:var(--text-secondary);font-weight:400}.row-actions{display:flex;gap:8px}.row-actions button{border:0;background:none;color:var(--link-color);padding:5px}.row-actions .danger-action{color:var(--error-color)}.row-actions button:disabled{opacity:.45;cursor:not-allowed}.empty,.muted{padding:24px;color:var(--text-secondary)}.notice{padding:12px;border-radius:var(--radius);margin:12px 0}.error{background:var(--error-bg);color:var(--error-color)}.success{background:var(--success-bg);color:var(--success-color)}
    .detail{max-width:760px}.detail dl{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:0 0 20px}.detail dl div{border-bottom:1px solid var(--border-color);padding-bottom:12px}.detail dt{font-size:12px;color:var(--text-secondary)}.detail dd{margin:5px 0 0;font-weight:650}.detail .wide{grid-column:1/-1}.back{margin-left:14px}
    @media(max-width:760px){.fields,.detail dl{grid-template-columns:1fr}.wide{grid-column:auto}.table-head{display:none}.row{grid-template-columns:1fr 1fr}.name{grid-column:1/-1}.row-actions{grid-column:1/-1}}
  `]
})
export class DepartmentsComponent implements OnInit {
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
    if (this.departmentId) this.loadDetail();
    else this.loadList();
    if (this.canManage()) {
      this.usersApi.getUsers({ status: 'ACTIVE', size: 100, sort: 'fullName,asc' }).subscribe({
        next: response => this.activeUsers.set((response.data?.content || []) as UserOption[]),
      });
    }
  }

  canManage(): boolean { return this.permissions.hasOrganizationPermission('ORG_MANAGE_TEAMS'); }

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
      next: () => { this.cancelEdit(); this.notice.set(id ? 'Department updated.' : 'Department created.'); this.loadList(); },
      error: error => this.error.set(error?.error?.message || 'Unable to save department.'),
    });
  }

  remove(item: Department): void {
    if (!this.canManage() || item.teamsCount > 0 || !confirm(`Delete department “${item.name}”?`)) return;
    this.error.set('');
    this.departmentsApi.delete(item.id).subscribe({
      next: () => { this.notice.set('Department deleted.'); this.loadList(); },
      error: error => this.error.set(error?.error?.message || 'Unable to delete department.'),
    });
  }
}
