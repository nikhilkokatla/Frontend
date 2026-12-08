import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Department } from '../../core/models/department.model';
import { CreateProjectRequest, ProjectMemberRequest, ProjectRole, ProjectTemplate, TicketPriority } from '../../core/models/project.model';
import { DepartmentService, PlatformService, ProjectService, UserService } from '../../core/services/api-services';

interface UserOption { id: string; fullName: string; email: string; status: string; }

const dateRangeValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const start = control.get('startDate')?.value;
  const end = control.get('targetEndDate')?.value;
  return start && end && start > end ? { invalidDateRange: true } : null;
};

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="page">
      <header><div><nav><a routerLink="/projects">Projects</a> / Create</nav><h1>Create project</h1></div></header>
      @if (error()) { <div class="notice error" role="alert">{{ error() }}</div> }
      <form [formGroup]="form" (ngSubmit)="submit()">
        <section class="section"><h2>Project details</h2><div class="fields">
          <label>Project name<input formControlName="name" maxlength="120" autocomplete="off"></label>
          <label>Project key<input formControlName="projectKey" maxlength="10" autocapitalize="characters" (input)="normalizeKey($event)" placeholder="e.g. NORTHWIND"><small>2–10 uppercase letters or numbers; must start with a letter.</small>@if(form.controls.projectKey.touched && form.controls.projectKey.invalid){<small class="field-error">Use 2–10 uppercase alphanumeric characters starting with a letter.</small>}</label>
          <label>Project template<select formControlName="templateId"><option value="">No template</option>@for(template of templates();track template.id){<option [value]="template.id">{{template.name}} · {{template.templateCode}}</option>}</select></label>
          <label>Department<select formControlName="departmentId"><option value="">No department</option>@for(department of departments();track department.id){<option [value]="department.id">{{department.name}}</option>}</select></label>
          <label class="wide">Description<textarea formControlName="description" maxlength="1000" rows="4"></textarea></label>
          <label>Project lead<select formControlName="leadUserId"><option value="">Select an active organization user</option>@for(user of activeUsers();track user.id){<option [value]="user.id">{{user.fullName}} · {{user.email}}</option>}</select><small>The project lead is made a Project Admin if no other Project Admin is included.</small></label>
          <label>Default ticket priority<select formControlName="defaultPriority"><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select></label>
          <label>Start date<input type="date" formControlName="startDate"></label>
          <label>Target end date<input type="date" formControlName="targetEndDate"></label>
        </div>@if(form.hasError('invalidDateRange')){<p class="field-error">Target end date must be on or after the start date.</p>}</section>
        <section class="section"><div class="section-heading"><div><h2>Initial project members</h2><p>Only active users from this organization are available.</p></div></div>
          <div class="member-add"><label>Member<select [value]="memberUserId()" (change)="memberUserId.set($any($event.target).value)"><option value="">Select member</option>@for(user of availableMembers();track user.id){<option [value]="user.id">{{user.fullName}} · {{user.email}}</option>}</select></label><label>Project role<select [value]="memberRole()" (change)="memberRole.set($any($event.target).value)">@for(role of projectRoles;track role){<option [value]="role">{{roleLabel(role)}}</option>}</select></label><button class="secondary" type="button" (click)="addInitialMember()" [disabled]="!memberUserId()">Add member</button></div>
          @for(member of initialMembers();track member.userId){<div class="member-row"><span>{{userName(member.userId)}}</span><span>{{roleLabel(member.projectRole)}}</span><button type="button" (click)="removeInitialMember(member.userId)" aria-label="Remove initial member">Remove</button></div>}@empty{<p class="empty">No additional members selected. The project lead will be added as Project Admin.</p>}
        </section>
        <p class="contract-note">Project type and visibility are not accepted by the current backend create-project DTO, so they are not requested here.</p>
        <div class="actions"><a class="secondary link-button" routerLink="/projects">Cancel</a><button class="primary" type="submit" [disabled]="form.invalid || submitting()">{{ submitting() ? 'Creating...' : 'Create project' }}</button></div>
      </form>
    </section>`,
  styles: [`
    .page header{margin-bottom:20px}.page nav{font-size:12px;color:#526071}.page nav a{color:inherit;text-decoration:none}h1{font-size:26px;margin:6px 0}.section{padding:20px 0;border-top:1px solid #dce2eb}.section h2{font-size:16px;margin:0 0 16px}.section-heading p{margin:5px 0 0;color:#526071;font-size:13px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}.fields label,.member-add label{display:grid;gap:6px;font-size:13px;font-weight:650}.fields input,.fields select,.fields textarea,.member-add select{height:42px;width:100%;border:1px solid #cbd4dc;border-radius:5px;padding:0 10px;background:#fff}.fields textarea{height:auto;padding:10px;resize:vertical}.fields small{font-size:11px;color:#526071;font-weight:400}.wide{grid-column:1/-1}.field-error{font-size:12px;color:#a61b1b}.member-add{display:grid;grid-template-columns:minmax(200px,1fr) minmax(180px,.7fr) auto;gap:12px;align-items:end}.member-row{display:grid;grid-template-columns:1fr 180px 100px;align-items:center;padding:10px 0;border-bottom:1px solid #edf0f4;font-size:13px}.member-row button{border:0;background:none;color:#a61b1b;text-align:right}.empty{color:#526071;font-size:13px}.contract-note{padding:12px;background:#edf3f0;color:#35564e;font-size:12px}.actions{display:flex;justify-content:flex-end;gap:10px;padding:20px 0}.primary,.secondary{height:42px;padding:0 16px;border-radius:5px;font-weight:700}.primary{border:0;background:#3069a8;color:#fff}.primary:disabled{opacity:.55}.secondary{display:inline-flex;align-items:center;border:1px solid #cbd4dc;background:#fff;color:#2d3b45;text-decoration:none}.notice{padding:12px;border-radius:5px;margin:12px 0}.error{background:#fdeaea;color:#a61b1b}
    @media(max-width:700px){.fields{grid-template-columns:1fr}.wide{grid-column:auto}.member-add{grid-template-columns:1fr}.member-row{grid-template-columns:1fr auto}.member-row button{grid-column:2}}
  `]
})
export class ProjectCreateComponent implements OnInit {
  readonly templates = signal<ProjectTemplate[]>([]);
  readonly departments = signal<Department[]>([]);
  readonly activeUsers = signal<UserOption[]>([]);
  readonly initialMembers = signal<ProjectMemberRequest[]>([]);
  readonly memberUserId = signal('');
  readonly memberRole = signal<ProjectRole>('DEVELOPER');
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly projectRoles: ProjectRole[] = ['PROJECT_ADMIN', 'PROJECT_MANAGER', 'SCRUM_MASTER', 'PRODUCT_OWNER', 'BUSINESS_ANALYST', 'TECHNICAL_LEAD', 'DEVELOPER', 'QA_ENGINEER', 'DEVOPS_ENGINEER', 'RELEASE_MANAGER', 'UI_UX_DESIGNER', 'TECHNICAL_REVIEWER', 'VIEWER', 'STAKEHOLDER'];
  readonly form;

  constructor(
    fb: FormBuilder,
    private router: Router,
    private projects: ProjectService,
    private platform: PlatformService,
    private departmentsApi: DepartmentService,
    private usersApi: UserService,
  ) {
    this.form = fb.nonNullable.group({
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
      projectKey: ['', [Validators.required, Validators.pattern(/^[A-Z][A-Z0-9]{1,9}$/)]],
      description: ['', Validators.maxLength(1000)],
      departmentId: [''],
      templateId: [''],
      leadUserId: ['', Validators.required],
      defaultPriority: ['MEDIUM' as TicketPriority, Validators.required],
      startDate: [''],
      targetEndDate: [''],
    }, { validators: dateRangeValidator });
  }

  ngOnInit(): void {
    this.platform.getTemplates().subscribe({ next: response => this.templates.set(response.data || []), error: error => this.error.set(error?.error?.message || 'Unable to load project templates.') });
    this.departmentsApi.getDepartments().subscribe({ next: response => this.departments.set(response.data || []) });
    this.usersApi.getUsers({ status: 'ACTIVE', size: 100, sort: 'fullName,asc' }).subscribe({ next: response => this.activeUsers.set(response.data?.content || []) });
  }

  normalizeKey(event: Event): void {
    const input = event.target as HTMLInputElement;
    const normalized = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    input.value = normalized;
    this.form.controls.projectKey.setValue(normalized);
  }

  availableMembers(): UserOption[] {
    const selected = new Set(this.initialMembers().map(member => member.userId));
    return this.activeUsers().filter(user => !selected.has(user.id));
  }

  userName(userId: string): string {
    const user = this.activeUsers().find(item => item.id === userId);
    return user ? `${user.fullName} · ${user.email}` : userId;
  }

  roleLabel(role: string): string { return role.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()); }

  addInitialMember(): void {
    const userId = this.memberUserId();
    if (!userId || this.initialMembers().some(member => member.userId === userId)) return;
    this.initialMembers.update(members => [...members, { userId, projectRole: this.memberRole() }]);
    this.memberUserId.set('');
  }

  removeInitialMember(userId: string): void { this.initialMembers.update(members => members.filter(member => member.userId !== userId)); }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    const request: CreateProjectRequest = {
      ...value,
      description: value.description || undefined,
      departmentId: value.departmentId || undefined,
      templateId: value.templateId || undefined,
      startDate: value.startDate || undefined,
      targetEndDate: value.targetEndDate || undefined,
      initialMembers: this.initialMembers(),
    };
    this.projects.create(request).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: response => void this.router.navigate(['/projects', response.data.id]),
      error: error => this.error.set(error?.error?.message || 'Unable to create project.'),
    });
  }
}
