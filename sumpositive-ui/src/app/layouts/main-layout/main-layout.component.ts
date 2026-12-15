import { Component, computed, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { AuthStore } from '../../core/services/auth-store.service';
import { PermissionStore } from '../../core/services/permission-store.service';
import { catchError, of } from 'rxjs';

@Component({
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <aside id="workspace-navigation" class="sidebar" [class.open]="sidebarOpen()">
        <a class="brand" [routerLink]="isPlatformAdmin()?'/platform/organizations':'/my-work'"><img class="brand-lockup" src="/assets/sumpositive-wordmark-v2-300x58.png" alt="SumPositive, greater value by expertise"><img class="brand-mark" src="/assets/sumpositive-logo-v2-300x58-clean.png" alt=""></a>
        <nav aria-label="Main navigation" (click)="sidebarOpen.set(false)">
          @if (isPlatformAdmin()) {
            <b>Platform administration</b>
            @if (permissions.hasPlatformPermission('PLATFORM_VIEW_AUDIT')) { <a routerLink="/platform/dashboard" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">▦</span>Dashboard</a> }
            @if (permissions.hasPlatformPermission('PLATFORM_ONBOARD_ORG') || permissions.hasPlatformPermission('PLATFORM_VIEW_AUDIT')) { <a routerLink="/platform/organizations" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">◫</span>Organizations</a> }
            <a routerLink="/platform/templates" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">▤</span>Templates</a>
            @if (permissions.hasPlatformPermission('PLATFORM_MANAGE_DEFAULTS')) { <a routerLink="/platform/defaults" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">⚙</span>Defaults</a> }
            @if (permissions.hasPlatformPermission('PLATFORM_VIEW_AUDIT')) { <a routerLink="/platform/audit" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">◷</span>Activity & audit</a> }
          } @else {
            <b>Workspace</b>
            <a routerLink="/my-work" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">◷</span>My work</a>
            @if (permissions.canAccessProjects()) { <a routerLink="/projects" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">▦</span>Projects</a> }
            @if (permissions.activeProject(); as active) {
              <b class="active-project-nav-title">{{active.projectKey}} workspace</b>
              @if (permissions.hasProjectPermission(active.projectId, 'PROJECT_VIEW')) { <a [routerLink]="['/projects',active.projectId]" routerLinkActive="active" [routerLinkActiveOptions]="{exact:true}" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">⌂</span>Project dashboard</a> }
              @if (permissions.hasProjectPermission(active.projectId, 'TICKET_VIEW')) { <a [routerLink]="['/projects',active.projectId,'tickets']" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">▤</span>Project tickets</a> }
              @if (permissions.hasProjectPermission(active.projectId, 'PROJECT_MANAGE_MEMBERS')) { <a [routerLink]="['/projects',active.projectId,'members']" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">♙</span>Project members</a> }
              @if (permissions.hasProjectPermission(active.projectId, 'PROJECT_EDIT_SETTINGS')) { <a [routerLink]="['/projects',active.projectId,'settings']" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">⚙</span>Project settings</a> }
            }
            @if (permissions.hasAnyProjectPermission('TICKET_VIEW')) { <a routerLink="/tickets" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">▤</span>Tickets</a> }
            @if (permissions.canAccessSupport()) { <a routerLink="/it-support" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">✳</span>IT Support</a> }
          }
          @if (!isPlatformAdmin() && permissions.hasAdministrationAccess()) {
            <b>Administration</b>
            @if (permissions.hasOrganizationPermission('ORG_MANAGE_TEAMS')) { <a routerLink="/departments" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">▥</span>Departments</a> }
            @if (permissions.hasOrganizationPermission('ORG_MANAGE_TEAMS')) { <a routerLink="/teams" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">♧</span>Teams</a> }
            @if (permissions.hasOrganizationPermission('ORG_MANAGE_USERS') || permissions.hasOrganizationPermission('ORG_MANAGE_ROLES')) { <a routerLink="/users" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">♙</span>Users</a> }
            @if (permissions.hasOrganizationPermission('ORG_MANAGE_ROLES')) { <a routerLink="/roles" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">⬡</span>Roles & permissions</a> }
            @if (permissions.hasOrganizationPermission('ORG_VIEW_AUDIT_LOG')) { <a routerLink="/activity" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">◷</span>Activity & audit</a> }
            @if (permissions.hasOrganizationPermission('ORG_EDIT_SETTINGS')) { <a routerLink="/organization" routerLinkActive="active" ariaCurrentWhenActive="page"><span class="nav-icon" aria-hidden="true">⚙</span>Organization</a> }
          }
        </nav>
      </aside>
      @if(sidebarOpen()){<button type="button" class="sidebar-backdrop" aria-label="Close navigation" (click)="sidebarOpen.set(false)"></button>}
      <section class="workspace">
        <header class="topbar">
          <button type="button" class="menu" aria-label="Toggle navigation" aria-controls="workspace-navigation" [attr.aria-expanded]="sidebarOpen()" (click)="sidebarOpen.set(!sidebarOpen())">☰</button>
          <a class="header-brand" [routerLink]="isPlatformAdmin()?'/platform/organizations':'/my-work'"><img src="/assets/sumpositive-logo-v2-300x58-clean.png" alt="SumPositive, greater value by expertise"></a>
          @if (!isPlatformAdmin()) { <div class="search"><span aria-hidden="true">⌕</span><input aria-label="Search workspace" placeholder="Search tickets, projects, users..."></div> }
          <button type="button" class="profile" aria-label="Account menu" [attr.aria-expanded]="profileOpen()" (click)="profileOpen.set(!profileOpen())"><span class="avatar">{{initials()}}</span><span><strong>{{auth.session()?.fullName}}</strong><small>{{headerRole()}}</small></span></button>
          @if(profileOpen()){
            <div class="profile-menu">
              <div class="profile-identity"><strong>{{auth.session()?.fullName}}</strong><small>{{auth.session()?.email}}</small></div>
              @if(permissions.activeProject(); as active){<div class="active-project"><span>Active project</span><strong>{{active.projectName}}</strong><small>{{active.projectKey}} · {{roleLabel(active.assignedRoleCode)}}</small></div>}
              <a routerLink="/profile" (click)="profileOpen.set(false)">My Profile</a>
              @if(!isPlatformAdmin() && (projectMemberships().length || organizationRole())){
                <button class="switch-trigger" type="button" [attr.aria-expanded]="switchProjectsOpen()" (click)="switchProjectsOpen.set(!switchProjectsOpen())">Switch Project / Role <span aria-hidden="true">⌄</span></button>
                @if(switchProjectsOpen()){
                  <div class="project-options" aria-label="Your project memberships">
                    @if(organizationRole(); as orgRole){
                      <button type="button" class="project-option" [class.current]="!permissions.activeProject()" [disabled]="switching()" (click)="switchOrganizationRole()">
                        <span class="project-icon" aria-hidden="true">▤</span><span class="project-label"><strong>Organization</strong><small>Organization · {{roleLabel(orgRole)}}</small></span>
                        @if(!permissions.activeProject()){<span class="active-indicator" aria-label="Active organization role">✓</span>}
                      </button>
                    }
                    @for(project of projectMemberships(); track project.projectId){
                      <button type="button" class="project-option" [class.current]="permissions.activeProject()?.projectId === project.projectId" [disabled]="switching()" (click)="switchProject(project.projectId)">
                        <span class="project-icon" aria-hidden="true">▦</span><span class="project-label"><strong>{{project.projectName}}</strong><small>{{project.projectKey}} · {{roleLabel(project.projectRole)}}</small></span>
                        @if(permissions.activeProject()?.projectId === project.projectId){<span class="active-indicator" aria-label="Active project">✓</span>}
                      </button>
                    }
                  </div>
                }
              }
              @if(switchError()){<p class="switch-error" role="alert">{{switchError()}}</p>}
              <a routerLink="/change-password" (click)="profileOpen.set(false)">Change Password</a>
              <button type="button" (click)="logout()">Logout</button>
            </div>
          }
        </header>
        <main><router-outlet /></main>
      </section>
    </div>`,
  styleUrl: './main-layout.component.scss'
})
export class MainLayoutComponent implements OnInit {
  readonly sidebarOpen = signal(false);
  readonly profileOpen = signal(false);
  readonly switchProjectsOpen = signal(false);
  readonly switching = signal(false);
  readonly switchError = signal('');
  readonly projectMemberships = computed(() => Object.values(this.permissions.projectRoles()));
  readonly organizationRole = computed(() => this.auth.session()?.orgRole || null);
  constructor(readonly auth: AuthStore, readonly permissions: PermissionStore, private router: Router) {}
  ngOnInit(): void {
    this.permissions.restoreActiveProject().pipe(catchError(() => of(null))).subscribe();
  }
  initials(): string { const name = this.auth.session()?.fullName ?? 'User'; return name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase(); }
  headerRole(): string { return this.permissions.activeProject()?.assignedRoleCode || this.auth.session()?.orgRole || 'User'; }
  roleLabel(role: string): string { return role.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()); }
  isPlatformAdmin(): boolean { return this.permissions.platformSuperAdmin(); }
  switchOrganizationRole(): void {
    this.permissions.clearActiveProject();
    this.profileOpen.set(false);
    this.switchProjectsOpen.set(false);
    void this.router.navigate(['/my-work']);
  }
  switchProject(projectId: string): void {
    if (this.switching()) return;
    this.switching.set(true);
    this.switchError.set('');
    this.permissions.activateProject(projectId).pipe(catchError(error => {
      this.switchError.set(error?.message || 'Unable to switch project.');
      return of(null);
    })).subscribe(context => {
      this.switching.set(false);
      if (!context) return;
      this.profileOpen.set(false);
      this.switchProjectsOpen.set(false);
      void this.router.navigate(['/projects', context.projectId]);
    });
  }
  logout(): void { this.permissions.clearActiveProject(); this.permissions.clear(); this.auth.clearSession(); void this.router.navigate(['/login']); }
}
