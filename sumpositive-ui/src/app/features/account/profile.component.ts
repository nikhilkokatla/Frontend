import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { UserDetail } from '../../core/models/user.model';
import { UserService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="page">
      <header><div><nav>Account / My profile</nav><h1>My profile</h1></div><a class="secondary" routerLink="/change-password">Change password</a></header>
      @if (loading()) { <p class="muted">Loading profile...</p> }
      @if (error()) { <div class="error" role="alert">{{ error() }}</div> }
      @if (profile(); as user) {
        <section class="identity"><div class="avatar">{{ initials(user.fullName) }}</div><div><h2>{{user.fullName}}</h2><p>{{user.email}}</p></div><span class="status">{{user.status}}</span></section>
        <section class="details"><h2>Account details</h2><dl><div><dt>Organization</dt><dd>{{user.organizationName}}</dd></div><div><dt>Role</dt><dd>{{displayRole(user.orgRole)}}</dd></div><div><dt>Job title</dt><dd>{{user.jobTitle || 'Not set'}}</dd></div><div><dt>Department</dt><dd>{{user.departmentName || 'Not assigned'}}</dd></div><div><dt>Phone</dt><dd>{{user.phoneNumber || 'Not set'}}</dd></div><div><dt>Last sign in</dt><dd>{{user.lastLoginAt ? (user.lastLoginAt|date:'medium') : 'Not available'}}</dd></div></dl></section>
        <section class="memberships"><div><h2>Team memberships</h2>@for(team of user.teams;track team.teamId){<p>{{team.teamName}} @if(team.teamLead){<small>Team lead</small>}</p>}@empty{<p class="muted">No team memberships.</p>}</div><div><h2>Project memberships</h2>@for(project of user.projects;track project.projectId){<p [class.current-project]="permissions.activeProject()?.projectId === project.projectId"><b>{{project.projectKey}}</b> · {{project.projectName}} @if(permissions.activeProject()?.projectId === project.projectId){<span class="active-label">Active</span>}<small>{{roleLabel(project.projectRole)}}</small></p>}@empty{<p class="muted">No project memberships.</p>}</div></section>
      }
    </section>`,
  styles: [`
    .page header{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:20px}.page nav{font-size:12px;color:var(--text-secondary)}h1{font-size:26px;margin:6px 0}.secondary{height:38px;display:inline-flex;align-items:center;padding:0 12px;border:1px solid var(--input-border-color);border-radius:var(--radius);color:var(--text-secondary);text-decoration:none;font-size:13px;font-weight:650}.identity{display:flex;align-items:center;gap:14px;padding:20px 0;border-top:1px solid var(--border-color);border-bottom:1px solid var(--border-color)}.avatar{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:var(--success-bg);color:var(--success-color);font-weight:800}.identity h2{margin:0 0 4px;font-size:17px}.identity p{margin:0;color:var(--text-secondary)}.status{margin-left:auto;font-size:11px;background:var(--success-bg);color:var(--success-color);padding:5px 8px;border-radius:4px}.details,.memberships{padding:22px 0;border-bottom:1px solid var(--border-color)}.details h2,.memberships h2{font-size:16px;margin:0 0 14px}.details dl{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin:0}.details dl div{display:grid;gap:5px}.details dt{font-size:12px;color:var(--text-secondary)}.details dd{margin:0;font-size:13px;font-weight:650}.memberships{display:grid;grid-template-columns:1fr 1fr;gap:22px}.memberships p{font-size:13px;padding:8px 0;border-bottom:1px solid var(--surface-muted)}.memberships small{display:block;color:var(--text-secondary)}.muted{color:var(--text-secondary)}.error{padding:12px;background:var(--error-bg);color:var(--error-color);border-radius:var(--radius)}@media(max-width:700px){.details dl,.memberships{grid-template-columns:1fr}}
  `, `
    .current-project{padding-inline:10px!important;background:var(--primary-light);border-radius:var(--radius)}.active-label{margin-left:8px;color:var(--success-color);font-size:10px;font-weight:700;text-transform:uppercase}
  `]
})
export class ProfileComponent implements OnInit {
  readonly profile = signal<UserDetail | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  constructor(private users: UserService, readonly permissions: PermissionStore) {}
  ngOnInit(): void {
    this.loading.set(true);
    this.users.getMe().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.profile.set(response.data),
      error: error => this.error.set(error?.error?.message || 'Unable to load your profile.'),
    });
  }
  initials(name: string): string { return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
  displayRole(organizationRole: string | null): string {
    const projectRole = this.permissions.activeProject()?.assignedRoleCode;
    return projectRole ? this.roleLabel(projectRole) : organizationRole ? this.roleLabel(organizationRole) : 'No role assigned';
  }
  roleLabel(role: string): string { return role.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()); }
}
