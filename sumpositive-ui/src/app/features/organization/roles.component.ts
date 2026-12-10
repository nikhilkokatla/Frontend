import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { finalize } from 'rxjs';
import { PermissionCatalogItem, RoleEntry, RoleMatrix } from '../../core/models/access-control.model';
import { AccessControlService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

@Component({
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="page">
      <header><div><nav>Organization / Access control</nav><h1>Roles & permissions</h1></div></header>
      @if (loading()) { <p class="muted">Loading role catalogue...</p> }
      @if (error()) { <div class="notice error" role="alert">{{ error() }}</div> }
      @if (notice()) { <div class="notice success" role="status">{{ notice() }}</div> }
      <div class="layout">
        <aside class="role-list"><h2>Organization roles</h2>@for(role of matrix()?.roles || [];track role.roleCode){<button type="button" [class.active]="selectedRoleCode()===role.roleCode" (click)="selectRole(role)"><strong>{{role.roleName}}</strong><small>{{role.roleCode}}</small></button>}</aside>
        <section class="role-detail">
          @if (selectedRole(); as role) {
            <div class="role-heading"><div><div class="eyebrow">{{role.systemDefault ? 'System role' : 'Organization role'}}</div><h2>{{role.roleName}}</h2><p>{{role.description}}</p></div><span>{{role.grantedPermissionCodes.length}} permissions</span></div>
            @if(role.roleCode==='ORG_ADMIN'){<div class="notice info">The backend does not allow restricting the Organization Admin role.</div>}
            @for(group of permissionGroups();track group.name){<section class="permission-group"><h3>{{group.name}}</h3>@for(permission of group.permissions;track permission.code){<label class="permission-row"><input type="checkbox" [checked]="selectedPermissions().has(permission.code)" [disabled]="role.roleCode==='ORG_ADMIN' || !permissions.hasOrganizationPermission('ORG_MANAGE_ROLES') || saving()" (change)="togglePermission(permission.code,$any($event.target).checked)"><span><strong>{{permission.name}}</strong><small>{{permission.code}} · {{permission.description}}</small></span></label>}</section>}
            @if(role.roleCode!=='ORG_ADMIN' && permissions.hasOrganizationPermission('ORG_MANAGE_ROLES')){<div class="actions"><button class="primary" type="button" [disabled]="saving() || selectedPermissions().size===0" (click)="savePermissions()">{{saving()?'Saving...':'Save permissions'}}</button></div>}
          } @else { <p class="muted">No organization roles are available.</p> }
        </section>
      </div>
      @if (permissions.effective(); as access) { <section class="effective"><div><div class="eyebrow">Current account</div><h2>{{access.fullName}}</h2><p>{{access.organizationRole || 'No organization role'}} · {{access.organizationPermissions.length}} organization permissions</p></div><div class="effective-codes">@for(code of access.organizationPermissions;track code){<span>{{code}}</span>}@empty{<span>No organization permissions</span>}</div></section> }
    </section>`,
  styles: [`
    .page header{margin-bottom:20px}.page nav{font-size:12px;color:var(--text-secondary)}h1{font-size:26px;margin:6px 0}.layout{display:grid;grid-template-columns:250px minmax(0,1fr);gap:24px}.role-list{border-right:1px solid var(--border-color);padding-right:16px}.role-list h2,.role-detail h2,.effective h2{font-size:16px;margin:0 0 12px}.role-list button{display:grid;gap:4px;width:100%;text-align:left;padding:11px 10px;margin-bottom:4px;border:0;border-left:3px solid transparent;background:transparent;color:var(--text-secondary)}.role-list button.active{border-left-color:var(--success-color);background:var(--success-bg)}.role-list small,.permission-row small{font-size:11px;color:var(--text-secondary)}.role-heading{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:16px;border-bottom:1px solid var(--border-color)}.role-heading h2{margin:4px 0}.role-heading p,.effective p{margin:0;color:var(--text-secondary);font-size:13px}.role-heading>span{font-size:12px;color:var(--text-secondary)}.eyebrow{font-size:10px;text-transform:uppercase;letter-spacing:1px;color:var(--success-color);font-weight:700}.permission-group{padding:15px 0;border-bottom:1px solid var(--border-color)}.permission-group h3{margin:0 0 8px;font-size:13px}.permission-row{display:flex;align-items:flex-start;gap:10px;padding:8px 2px}.permission-row input{margin-top:3px;accent-color:var(--success-color)}.permission-row span{display:grid;gap:3px}.permission-row strong{font-size:13px}.actions{display:flex;justify-content:flex-end;margin-top:16px}.primary{height:40px;padding:0 16px;border:0;border-radius:var(--radius);background:var(--primary-color);color:#fff;font-weight:700}.primary:disabled{opacity:.55}.notice{padding:12px;border-radius:var(--radius);margin:12px 0;font-size:13px}.info{background:var(--success-bg);color:var(--success-color)}.error{background:var(--error-bg);color:var(--error-color)}.success{background:var(--success-bg);color:var(--success-color)}.muted{color:var(--text-secondary)}.effective{margin-top:28px;padding-top:20px;border-top:1px solid var(--border-color)}.effective-codes{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.effective-codes span{font-size:11px;color:var(--success-color);border:1px solid var(--success-border);padding:5px 7px;border-radius:4px}
    @media(max-width:760px){.layout{grid-template-columns:1fr}.role-list{border-right:0;border-bottom:1px solid var(--border-color);padding:0 0 12px}.role-list button{display:inline-grid;width:auto;margin-right:6px}.role-heading{gap:12px}}
  `]
})
export class RolesComponent implements OnInit {
  readonly matrix = signal<RoleMatrix | null>(null);
  readonly selectedRoleCode = signal('');
  readonly selectedPermissions = signal<Set<string>>(new Set());
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  constructor(private accessControl: AccessControlService, readonly permissions: PermissionStore) {}

  ngOnInit(): void {
    this.load();

  }

  selectedRole(): RoleEntry | null {
    return this.matrix()?.roles.find(role => role.roleCode === this.selectedRoleCode()) || null;
  }

  permissionGroups(): Array<{ name: string; permissions: PermissionCatalogItem[] }> {
    const groups = new Map<string, PermissionCatalogItem[]>();
    for (const permission of this.matrix()?.availablePermissions || []) {
      const entries = groups.get(permission.module) || [];
      entries.push(permission);
      groups.set(permission.module, entries);
    }
    return [...groups.entries()].map(([name, permissions]) => ({ name, permissions }));
  }

  load(): void {
    this.loading.set(true);
    this.accessControl.getRoles().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        this.matrix.set(response.data);
        const selected = response.data.roles.find(role => role.roleCode === this.selectedRoleCode())
          || response.data.roles.find(role => role.roleCode !== 'ORG_ADMIN')
          || response.data.roles[0];
        if (selected) this.selectRole(selected);
      },
      error: error => this.error.set(error?.error?.message || 'Unable to load role catalogue.'),
    });
  }

  selectRole(role: RoleEntry): void {
    this.selectedRoleCode.set(role.roleCode);
    this.selectedPermissions.set(new Set(role.grantedPermissionCodes));
    this.notice.set('');
  }

  togglePermission(code: string, checked: boolean): void {
    const permissions = new Set(this.selectedPermissions());
    if (checked) permissions.add(code);
    else permissions.delete(code);
    this.selectedPermissions.set(permissions);
  }

  savePermissions(): void {
    const role = this.selectedRole();
    if (!role || role.roleCode === 'ORG_ADMIN' || !this.selectedPermissions().size || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.accessControl.updateOrgRolePermissions(role.roleCode, { permissions: [...this.selectedPermissions()] })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: response => {
          this.matrix.set(response.data);
          this.notice.set(`${role.roleName} permissions saved.`);
          this.selectRole(response.data.roles.find(item => item.roleCode === role.roleCode) || role);
          this.permissions.reload().subscribe({ error: () => this.error.set('Unable to refresh effective permissions.') });
        },
        error: error => this.error.set(error?.error?.message || 'Unable to save role permissions.'),
      });
  }
}
