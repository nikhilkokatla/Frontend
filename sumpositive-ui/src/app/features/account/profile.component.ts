import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { UserDetail } from '../../core/models/user.model';
import { UserService } from '../../core/services/api-services';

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
        <section class="details"><h2>Account details</h2><dl><div><dt>Organization</dt><dd>{{user.organizationName}}</dd></div><div><dt>Role</dt><dd>{{user.orgRole || 'No organization role'}}</dd></div><div><dt>Job title</dt><dd>{{user.jobTitle || 'Not set'}}</dd></div><div><dt>Department</dt><dd>{{user.departmentName || 'Not assigned'}}</dd></div><div><dt>Phone</dt><dd>{{user.phoneNumber || 'Not set'}}</dd></div><div><dt>Last sign in</dt><dd>{{user.lastLoginAt ? (user.lastLoginAt|date:'medium') : 'Not available'}}</dd></div></dl></section>
        <section class="memberships"><div><h2>Team memberships</h2>@for(team of user.teams;track team.teamId){<p>{{team.teamName}} @if(team.teamLead){<small>Team lead</small>}</p>}@empty{<p class="muted">No team memberships.</p>}</div><div><h2>Project memberships</h2>@for(project of user.projects;track project.projectId){<p><b>{{project.projectKey}}</b> · {{project.projectName}} <small>{{project.projectRole}}</small></p>}@empty{<p class="muted">No project memberships.</p>}</div></section>
      }
    </section>`,
  styles: [`
    .page header{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:20px}.page nav{font-size:12px;color:#526071}h1{font-size:26px;margin:6px 0}.secondary{height:38px;display:inline-flex;align-items:center;padding:0 12px;border:1px solid #cbd4dc;border-radius:5px;color:#2d3b45;text-decoration:none;font-size:13px;font-weight:650}.identity{display:flex;align-items:center;gap:14px;padding:20px 0;border-top:1px solid #dce2eb;border-bottom:1px solid #dce2eb}.avatar{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:#e5efeb;color:#12695a;font-weight:800}.identity h2{margin:0 0 4px;font-size:17px}.identity p{margin:0;color:#526071}.status{margin-left:auto;font-size:11px;background:#e7f5ed;color:#18794e;padding:5px 8px;border-radius:4px}.details,.memberships{padding:22px 0;border-bottom:1px solid #dce2eb}.details h2,.memberships h2{font-size:16px;margin:0 0 14px}.details dl{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin:0}.details dl div{display:grid;gap:5px}.details dt{font-size:12px;color:#526071}.details dd{margin:0;font-size:13px;font-weight:650}.memberships{display:grid;grid-template-columns:1fr 1fr;gap:22px}.memberships p{font-size:13px;padding:8px 0;border-bottom:1px solid #edf0f4}.memberships small{display:block;color:#526071}.muted{color:#526071}.error{padding:12px;background:#fdeaea;color:#a61b1b;border-radius:5px}@media(max-width:700px){.details dl,.memberships{grid-template-columns:1fr}}
  `]
})
export class ProfileComponent implements OnInit {
  readonly profile = signal<UserDetail | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  constructor(private users: UserService) {}
  ngOnInit(): void {
    this.loading.set(true);
    this.users.getMe().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.profile.set(response.data),
      error: error => this.error.set(error?.error?.message || 'Unable to load your profile.'),
    });
  }
  initials(name: string): string { return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
}
