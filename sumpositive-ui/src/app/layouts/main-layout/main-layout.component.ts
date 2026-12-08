import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { AuthStore } from '../../core/services/auth-store.service';
import { PermissionStore } from '../../core/services/permission-store.service';

@Component({
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell">
      <aside class="sidebar" [class.open]="sidebarOpen()">
        <a class="brand" [routerLink]="isPlatformAdmin()?'/platform/organizations':'/my-work'"><span>S+</span><div><strong>SumPositive</strong><small>Ticketing Tool</small></div></a>
        <nav>
          @if (isPlatformAdmin()) {
            <b>Platform administration</b>
            <a routerLink="/platform/dashboard" routerLinkActive="active">Dashboard</a>
            <a routerLink="/platform/organizations" routerLinkActive="active">Organizations</a>
            <a routerLink="/platform/audit" routerLinkActive="active">Activity & audit</a>
          } @else {
            <b>Workspace</b>
            <a routerLink="/my-work" routerLinkActive="active">My work</a>
            @if (permissions.hasOrganizationPermission('ORG_CREATE_PROJECT') || permissions.hasOrganizationPermission('PROJECT_VIEW') || permissions.hasAnyProjectPermission('PROJECT_VIEW')) { <a routerLink="/projects" routerLinkActive="active">Projects</a> }
            @if (permissions.hasAnyProjectPermission('TICKET_VIEW')) { <a routerLink="/tickets" routerLinkActive="active">Tickets</a> }
            @if (permissions.hasOrganizationPermission('SUPPORT_SUBMIT_REQUEST') || permissions.hasOrganizationPermission('SUPPORT_WORK_QUEUE')) { <a routerLink="/it-support" routerLinkActive="active">IT Support</a> }
          }
          @if (!isPlatformAdmin() && permissions.hasAdministrationAccess()) {
            <b>Administration</b>
            @if (permissions.hasOrganizationPermission('ORG_MANAGE_TEAMS')) { <a routerLink="/departments" routerLinkActive="active">Departments</a> }
            @if (permissions.hasOrganizationPermission('ORG_MANAGE_TEAMS')) { <a routerLink="/teams" routerLinkActive="active">Teams</a> }
            @if (permissions.hasOrganizationPermission('ORG_MANAGE_USERS')) { <a routerLink="/users" routerLinkActive="active">Users</a> }
            @if (permissions.hasOrganizationPermission('ORG_MANAGE_ROLES')) { <a routerLink="/roles" routerLinkActive="active">Roles & permissions</a> }
            @if (permissions.hasOrganizationPermission('ORG_VIEW_AUDIT_LOG')) { <a routerLink="/activity" routerLinkActive="active">Activity & audit</a> }
            @if (permissions.hasOrganizationPermission('ORG_EDIT_SETTINGS')) { <a routerLink="/organization" routerLinkActive="active">Organization</a> }
          }
        </nav>
      </aside>
      <section class="workspace">
        <header class="topbar">
          <button class="menu" (click)="sidebarOpen.set(!sidebarOpen())">☰</button>
          @if (!isPlatformAdmin()) { <div class="search"><span>⌕</span><input placeholder="Search tickets, projects, users..."></div> }
          <button class="profile" (click)="profileOpen.set(!profileOpen())"><span class="avatar">{{initials()}}</span><span><strong>{{auth.session()?.fullName}}</strong><small>{{headerRole()}}</small></span></button>
          @if(profileOpen()){<div class="profile-menu"><a routerLink="/profile">My profile</a><a routerLink="/change-password">Change password</a><button (click)="logout()">Logout</button></div>}
        </header>
        <main><router-outlet /></main>
      </section>
    </div>`,
  styles: [`
    :host{display:block}.shell{min-height:100vh;display:grid;grid-template-columns:220px 1fr}.sidebar{position:fixed;inset:0 auto 0 0;width:220px;background:#fff;border-right:1px solid #dce2eb;z-index:30}.brand{height:68px;display:flex;align-items:center;gap:10px;padding:0 18px;border-bottom:1px solid #edf0f4;text-decoration:none}.brand>span{display:grid;place-items:center;width:38px;height:38px;border-radius:8px;background:#3069a8;color:#fff;font-weight:800}.brand div{display:grid}.brand small{color:#526071}.sidebar nav{display:grid;padding:14px 10px}.sidebar nav b{font-size:11px;color:#8792a0;text-transform:uppercase;margin:14px 10px 6px}.sidebar nav a{height:42px;display:flex;align-items:center;padding:0 12px;border-radius:7px;color:#3d4b5c;text-decoration:none;font-weight:700}.sidebar nav a.active{background:#3069a8;color:#fff}.workspace{grid-column:2;min-width:0}.topbar{position:sticky;top:0;height:68px;background:#fff;border-bottom:1px solid #dce2eb;display:flex;align-items:center;gap:16px;padding:0 24px;z-index:20}.search{width:min(420px,44%);height:40px;border:1px solid #dce2eb;border-radius:7px;display:flex;align-items:center;padding:0 12px;margin:auto}.search input{border:0;outline:0;width:100%;padding:0 8px}.notification{margin-left:auto;border:0;background:transparent;color:#3069a8}.profile{border:0;background:transparent;display:flex;align-items:center;gap:8px}.avatar{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#3069a8;color:#fff;font-weight:800}.profile span:last-child{display:grid;text-align:left}.profile small{color:#526071}.profile-menu{position:absolute;right:20px;top:58px;width:180px;background:#fff;border:1px solid #dce2eb;border-radius:8px;padding:6px}.profile-menu a,.profile-menu button{display:block;width:100%;border:0;background:transparent;text-align:left;text-decoration:none;color:#141414;padding:10px 12px}.menu{display:none}.workspace main{min-height:calc(100vh - 68px);background:#f2f4f7;padding:24px}@media(max-width:900px){.shell{grid-template-columns:1fr}.sidebar{transform:translateX(-100%);transition:.16s}.sidebar.open{transform:translateX(0);box-shadow:12px 0 30px #0002}.workspace{grid-column:1}.menu{display:block;border:0;background:transparent;font-size:20px}.search{width:min(360px,50%)}.profile span:last-child{display:none}.workspace main{padding:16px}}@media(max-width:600px){.topbar{padding:0 12px}.search{width:auto;flex:1}.notification{display:none}}
  `]
})
export class MainLayoutComponent implements OnInit {
  readonly sidebarOpen = signal(false);
  readonly profileOpen = signal(false);
  constructor(readonly auth: AuthStore, readonly permissions: PermissionStore, private router: Router) {}
  ngOnInit(): void { const session = this.auth.session(); if (session?.userId) this.permissions.load(session.userId).subscribe({ error: () => this.permissions.clear() }); }
  initials(): string { const name = this.auth.session()?.fullName ?? 'User'; return name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase(); }
  headerRole(): string { const roles = Object.values(this.permissions.projectRoles()); return roles[0]?.projectRole || this.auth.session()?.orgRole || 'User'; }
  isPlatformAdmin(): boolean { return this.permissions.platformSuperAdmin() || this.auth.session()?.orgRole === 'PLATFORM_ADMIN'; }
  logout(): void { this.permissions.clear(); this.auth.clearSession(); void this.router.navigate(['/login']); }
}
