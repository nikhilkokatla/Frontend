import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PageResponse } from '../../core/models/api.model';
import { ProjectCard, ProjectStatus } from '../../core/models/project.model';
import { PermissionStore } from '../../core/services/permission-store.service';
import { ProjectService } from '../../core/services/api-services';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <section class="projects-page">
      <header class="page-header">
        <div>
          <nav class="breadcrumb">Workspace / Projects</nav>
          <h1>Projects</h1>
          <p>Plan delivery, manage teams and track project work.</p>
        </div>
        @if (permissions.canCreateProject()) {
          <a class="primary-action" routerLink="/projects/create">Create project</a>
        }
      </header>

      <div class="toolbar">
        <label class="search-field">
          <span aria-hidden="true">⌕</span>
          <input [(ngModel)]="search" (keyup.enter)="applyFilters()" placeholder="Search projects" aria-label="Search projects">
        </label>
        <select [(ngModel)]="statusFilter" (change)="applyFilters()" aria-label="Filter by status">
          <option value="">All statuses</option>
          @for (status of statuses; track status) { <option [value]="status">{{ statusLabel(status) }}</option> }
        </select>
        <select [(ngModel)]="visibilityFilter" (change)="applyFilters()" aria-label="Filter by scope">
          <option value="">All scopes</option>
          <option value="ACTIVE">Active</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <div class="view-switch" aria-label="View mode">
          <button type="button" [class.active]="view() === 'grid'" (click)="view.set('grid')" aria-label="Grid view">▦</button>
          <button type="button" [class.active]="view() === 'table'" (click)="view.set('table')" aria-label="Table view">☷</button>
        </div>
      </div>

      @if (error()) { <div class="notice error" role="alert">{{ error() }}</div> }
      @if (loading()) { <div class="loading" role="status">Loading projects...</div> }

      @if (!loading()) {
        @if (view() === 'grid') {
          <div class="project-grid">
            @for (project of visibleProjects(); track project.id) {
              <article class="project-card">
                <div class="card-header">
                  <div class="project-mark">{{ project.projectKey.slice(0, 2) }}</div>
                  <div class="card-title">
                    <a [routerLink]="projectLink(project)" (click)="openProject(project,$event)">{{ project.name }}</a>
                    <span>{{ project.projectKey }}</span>
                  </div>
                  @if (projectMenuAllowed(project)) {
                    <div class="action-menu">
                      <button type="button" [attr.aria-expanded]="openMenu() === project.id" (click)="openMenu.set(openMenu() === project.id ? '' : project.id)" aria-label="Project actions">•••</button>
                      @if (openMenu() === project.id) {
                        <div class="menu-panel">
                          @if (permissions.hasProjectPermission(project.id, 'PROJECT_VIEW')) { <a [routerLink]="['/projects', project.id]" (click)="openProject(project,$event)">View project</a> }
                          @if (permissions.hasProjectPermission(project.id, 'PROJECT_EDIT_SETTINGS')) { <a [routerLink]="['/projects', project.id, 'settings']" (click)="openProject(project,$event,'settings')">Edit project</a> }
                          @if (permissions.hasProjectPermission(project.id, 'PROJECT_MANAGE_MEMBERS')) { <a [routerLink]="['/projects', project.id, 'members']" (click)="openProject(project,$event,'members')">Manage members</a> }
                          @if (permissions.projectSettingsAllowed(project.id)) { <a [routerLink]="['/projects', project.id, 'settings']" (click)="openProject(project,$event,'settings')">Project settings</a> }
                          @if (permissions.projectSettingsAllowed(project.id) && project.status !== 'ARCHIVED') { <button type="button" (click)="archive(project)">Archive project</button> }
                          @if (permissions.projectSettingsAllowed(project.id) && project.status === 'ARCHIVED') { <button type="button" (click)="restore(project)">Restore project</button> }
                        </div>
                      }
                    </div>
                  }
                </div>
                <p class="description">{{ project.description || 'No project description provided.' }}</p>
                <dl class="project-facts">
                  <div><dt>Lead</dt><dd>{{ project.leadFullName }}</dd></div>
                  <div><dt>Members</dt><dd>{{ project.membersCount }}</dd></div>
                  <div><dt>Tickets</dt><dd>{{ project.totalTicketsCount }}</dd></div>
                </dl>
                <div class="progress-row"><span>Progress</span><strong>{{ projectProgress(project) }}%</strong></div>
                <div class="progress"><span [style.width.%]="projectProgress(project)"></span></div>
                <div class="card-footer"><span class="status" [class.archived]="project.status === 'ARCHIVED'">{{ statusLabel(project.status) }}</span><span>{{ project.startDate || 'No start date' }} · {{ project.targetEndDate || 'No target date' }}</span></div>
              </article>
            } @empty { <div class="empty">No projects match these filters.</div> }
          </div>
        } @else {
          <div class="project-table">
            <div class="thead"><span>Project</span><span>Lead</span><span>Status</span><span>Members</span><span>Tickets</span><span>Progress</span><span></span></div>
            @for (project of visibleProjects(); track project.id) {
              <div class="tr">
                <a [routerLink]="projectLink(project)" (click)="openProject(project,$event)"><strong>{{ project.name }}</strong><small>{{ project.projectKey }}</small></a>
                <span>{{ project.leadFullName }}</span>
                <span class="status">{{ statusLabel(project.status) }}</span>
                <span>{{ project.membersCount }}</span>
                <span>{{ project.totalTicketsCount }}</span>
                <span>{{ projectProgress(project) }}%</span>
                <div class="row-actions">
                  @if (permissions.projectSettingsAllowed(project.id)) { <a [routerLink]="['/projects', project.id, 'settings']" (click)="openProject(project,$event,'settings')">Settings</a> }
                  @if (permissions.projectSettingsAllowed(project.id) && project.status !== 'ARCHIVED') { <button type="button" (click)="archive(project)">Archive</button> }
                  @if (permissions.projectSettingsAllowed(project.id) && project.status === 'ARCHIVED') { <button type="button" (click)="restore(project)">Restore</button> }
                </div>
              </div>
            } @empty { <div class="empty">No projects match these filters.</div> }
          </div>
        }
      }

      <footer class="pagination">
        <span>{{ totalElements() }} projects</span>
        <div><button type="button" [disabled]="page() === 0 || loading()" (click)="changePage(-1)">Previous</button><span>Page {{ page() + 1 }} of {{ totalPages() }}</span><button type="button" [disabled]="page() + 1 >= totalPages() || loading()" (click)="changePage(1)">Next</button></div>
      </footer>
    </section>
  `,
  styles: [`
    .projects-page{max-width:1400px}.page-header{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:20px}.breadcrumb{font-size:12px;color:var(--text-secondary)}h1{font-size:28px;margin:5px 0}.page-header p{margin:0;color:var(--text-secondary)}.primary-action{height:42px;display:inline-flex;align-items:center;border-radius:var(--radius);background:var(--primary-color);color:#fff;text-decoration:none;padding:0 15px;font-weight:700}.toolbar{display:flex;gap:10px;margin-bottom:16px}.toolbar select,.search-field{height:42px;border:1px solid var(--input-border-color);border-radius:var(--radius);background:var(--surface-color)}.toolbar select{min-width:160px;padding:0 10px}.search-field{display:flex;align-items:center;flex:1;min-width:220px;padding:0 10px}.search-field input{width:100%;height:40px;border:0;outline:0;background:transparent}.view-switch{height:42px;display:flex;border:1px solid var(--input-border-color);border-radius:var(--radius);overflow:hidden}.view-switch button{width:42px;border:0;border-right:1px solid var(--input-border-color);background:var(--surface-color);color:var(--text-secondary)}.view-switch button:last-child{border-right:0}.view-switch button.active{background:var(--primary-light);color:var(--link-color)}.project-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.project-card{position:relative;border:1px solid var(--border-color);border-radius:8px;background:var(--surface-color);padding:16px}.card-header{display:flex;align-items:center;gap:10px}.project-mark{width:38px;height:38px;display:grid;place-items:center;border-radius:7px;background:var(--success-bg);color:var(--success-color);font-weight:800}.card-title{display:grid;gap:3px;min-width:0}.card-title a{font-size:15px;font-weight:750;color:var(--text-primary);text-decoration:none}.card-title span{font-size:11px;color:var(--link-color)}.action-menu{margin-left:auto;position:relative}.action-menu>button{width:34px;height:34px;border:0;background:transparent;color:var(--text-secondary)}.menu-panel{position:absolute;right:0;top:38px;z-index:20;width:170px;padding:6px;border:1px solid var(--border-color);border-radius:7px;background:var(--surface-color);box-shadow:0 12px 30px rgba(20,32,51,.12)}.menu-panel a,.menu-panel button{display:block;width:100%;height:36px;border:0;background:transparent;text-align:left;text-decoration:none;color:var(--text-primary);padding:0 9px;font-size:12px}.menu-panel a:hover,.menu-panel button:hover{background:var(--surface-muted)}.description{min-height:40px;margin:14px 0;font-size:12px;line-height:1.55;color:var(--text-secondary)}.project-facts{display:grid;grid-template-columns:1fr 70px 70px;margin:0;padding:12px 0;border-top:1px solid var(--surface-muted);border-bottom:1px solid var(--surface-muted)}.project-facts div{display:grid;gap:4px}.project-facts dt{font-size:10px;color:var(--text-secondary)}.project-facts dd{margin:0;font-size:12px;font-weight:700}.progress-row{display:flex;justify-content:space-between;margin-top:12px;font-size:11px;color:var(--text-secondary)}.progress{height:5px;margin-top:7px;background:var(--border-color)}.progress span{display:block;height:100%;background:var(--success-color)}.card-footer{display:flex;justify-content:space-between;gap:8px;margin-top:12px;font-size:10px;color:var(--text-secondary)}.status{font-size:11px;color:var(--success-color)}.status.archived{color:var(--text-secondary)}.project-table{border-top:1px solid var(--border-color)}.thead,.tr{display:grid;grid-template-columns:minmax(180px,1.6fr) 1fr 100px 70px 70px 70px 150px;gap:12px;align-items:center}.thead{height:42px;padding:0 12px;background:var(--surface-muted);font-size:11px;font-weight:700;color:var(--text-secondary)}.tr{min-height:64px;padding:8px 12px;border-bottom:1px solid var(--border-color);font-size:12px}.tr>a{display:grid;text-decoration:none;color:var(--text-primary)}.tr>a small{color:var(--link-color)}.row-actions{display:flex;gap:8px}.row-actions a,.row-actions button{border:0;background:transparent;color:var(--link-color);text-decoration:none;font-size:11px}.pagination{display:flex;justify-content:space-between;align-items:center;padding:14px 0;font-size:12px;color:var(--text-secondary)}.pagination div{display:flex;align-items:center;gap:10px}.pagination button{height:34px;border:1px solid var(--input-border-color);border-radius:var(--radius);background:var(--surface-color);color:var(--text-secondary)}.notice,.loading,.empty{padding:20px;color:var(--text-secondary)}.error{background:var(--error-bg);color:var(--error-color)}
    @media(max-width:1100px){.project-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.project-table{overflow-x:auto}.thead,.tr{min-width:850px}}@media(max-width:700px){.page-header{align-items:flex-start}.toolbar{flex-wrap:wrap}.search-field{flex-basis:100%}.project-grid{grid-template-columns:1fr}.toolbar select{flex:1}}
  `]
})
export class ProjectsListComponent implements OnInit {
  readonly statuses: ProjectStatus[] = ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED'];
  readonly projects = signal<ProjectCard[]>([]);
  readonly view = signal<'grid' | 'table'>('grid');
  readonly openMenu = signal('');
  readonly loading = signal(false);
  readonly error = signal('');
  readonly page = signal(0);
  readonly totalPages = signal(1);
  readonly totalElements = signal(0);
  search = '';
  statusFilter = '';
  visibilityFilter = '';

  constructor(private projectService: ProjectService, readonly permissions: PermissionStore, private router: Router) {}

  ngOnInit(): void { this.load(); }

  visibleProjects(): ProjectCard[] {
    let list = this.projects();
    if (this.statusFilter) list = list.filter(project => project.status === this.statusFilter);
    if (this.visibilityFilter === 'ACTIVE') list = list.filter(project => project.status !== 'ARCHIVED');
    if (this.visibilityFilter === 'ARCHIVED') list = list.filter(project => project.status === 'ARCHIVED');
    return list;
  }

  load(): void {
    this.error.set('');
    this.loading.set(true);
    this.projectService.getProjects({ search: this.search || undefined, page: this.page(), size: 20 }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.setPage(response.data),
      error: error => this.error.set(error?.error?.message || 'Unable to load projects.')
    });
  }

  private setPage(data: PageResponse<ProjectCard>): void {
    const memberships = this.permissions.projectRoles();
    this.projects.set((data?.content || []).filter(project => memberships[project.id]?.projectId === project.id));
    this.totalPages.set(Math.max(data?.totalPages || 1, 1));
    this.totalElements.set(data?.totalElements || 0);
  }

  applyFilters(): void { this.page.set(0); this.load(); }
  changePage(delta: number): void { this.page.update(value => Math.max(0, value + delta)); this.load(); }
  statusLabel(status: string): string { return status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()); }
  projectProgress(project: ProjectCard): number { return project.totalTicketsCount ? Math.round(project.openTicketsCount / project.totalTicketsCount * 100) : 0; }
  projectLink(project: ProjectCard): string[] {
    if (this.permissions.hasProjectPermission(project.id, 'PROJECT_VIEW')) return ['/projects', project.id];
    if (this.permissions.hasProjectPermission(project.id, 'PROJECT_MANAGE_MEMBERS')) return ['/projects', project.id, 'members'];
    if (this.permissions.hasProjectPermission(project.id, 'PROJECT_EDIT_SETTINGS')) return ['/projects', project.id, 'settings'];
    return ['/projects'];
  }
  projectMenuAllowed(project: ProjectCard): boolean { return this.permissions.hasProjectPermission(project.id, 'PROJECT_VIEW') || this.permissions.projectSettingsAllowed(project.id) || this.permissions.hasProjectPermission(project.id, 'PROJECT_MANAGE_MEMBERS'); }

  openProject(project: ProjectCard, event: Event, destination: 'dashboard' | 'settings' | 'members' = 'dashboard'): void {
    event.preventDefault();
    let target = destination;
    if (target === 'dashboard' && !this.permissions.hasProjectPermission(project.id, 'PROJECT_VIEW')) {
      target = this.permissions.hasProjectPermission(project.id, 'PROJECT_MANAGE_MEMBERS')
        ? 'members'
        : this.permissions.hasProjectPermission(project.id, 'PROJECT_EDIT_SETTINGS') ? 'settings' : 'dashboard';
    }
    const requiredPermission = target === 'dashboard' ? 'PROJECT_VIEW'
      : target === 'members' ? 'PROJECT_MANAGE_MEMBERS' : 'PROJECT_EDIT_SETTINGS';
    if (!this.permissions.hasProjectPermission(project.id, requiredPermission)) {
      this.error.set('You do not have permission to open this project workspace.');
      return;
    }
    const path = target === 'dashboard' ? ['/projects', project.id] : ['/projects', project.id, target];
    this.permissions.activateProject(project.id).subscribe({
      next: () => { void this.router.navigate(path); },
      error: error => this.error.set(error?.message || 'Unable to open this project.'),
    });
  }

  archive(project: ProjectCard): void {
    if (!this.permissions.projectSettingsAllowed(project.id) || !confirm(`Archive ${project.name}?`)) return;
    this.projectService.archive(project.id).subscribe({ next: () => this.load(), error: error => this.error.set(error?.error?.message || 'Unable to archive project.') });
  }

  restore(project: ProjectCard): void {
    if (!this.permissions.projectSettingsAllowed(project.id) || !confirm(`Restore ${project.name}?`)) return;
    this.projectService.restore(project.id).subscribe({ next: () => this.load(), error: error => this.error.set(error?.error?.message || 'Unable to restore project.') });
  }
}
