import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ProjectService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';
import { ProjectsListComponent } from './projects-list.component';

describe('ProjectsListComponent', () => {
  let fixture: ComponentFixture<ProjectsListComponent>;
  let permissionsMock: {
    canCreateProject: ReturnType<typeof vi.fn>;
    hasProjectPermission: ReturnType<typeof vi.fn>;
    projectSettingsAllowed: ReturnType<typeof vi.fn>;
    activateProject: ReturnType<typeof vi.fn>;
    projectRoles: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    permissionsMock = {
      canCreateProject: vi.fn(() => true),
      hasProjectPermission: vi.fn(() => true),
      projectSettingsAllowed: vi.fn(() => true),
      activateProject: vi.fn(() => of({ projectId: 'project-1' })),
      projectRoles: vi.fn(() => ({ 'project-1': { projectId: 'project-1' } })),
    };
    await TestBed.configureTestingModule({
      imports: [ProjectsListComponent],
      providers: [
        provideRouter([]),
        {
          provide: ProjectService,
          useValue: {
            getProjects: () => of({
              data: {
                content: [{
                  id: 'project-1', name: 'Northwind', projectKey: 'NORTH', description: 'Migration', status: 'ACTIVE',
                  leadUserId: 'lead', leadFullName: 'Lead User', membersCount: 4, openTicketsCount: 2,
                  totalTicketsCount: 8, startDate: '2026-01-01', targetEndDate: '2026-03-31', updatedAt: '2026-01-01'
                }, {
                  id: 'project-2', name: 'Unassigned project', projectKey: 'OTHER', description: null, status: 'ACTIVE',
                  leadUserId: 'lead-2', leadFullName: 'Another Lead', membersCount: 3, openTicketsCount: 1,
                  totalTicketsCount: 3, startDate: null, targetEndDate: null, updatedAt: '2026-01-02'
                }],
                totalPages: 1,
                totalElements: 2
              }
            }),
            archive: () => of({ data: null }),
            restore: () => of({ data: null })
          }
        },
        {
          provide: PermissionStore,
          useValue: permissionsMock
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProjectsListComponent);
    fixture.detectChanges();
  });

  it('renders a project returned by the projects API', () => {
    expect(fixture.nativeElement.textContent).toContain('Northwind');
    expect(fixture.nativeElement.textContent).toContain('NORTH');
  });

  it('hides API projects the user is not a member of', () => {
    expect(fixture.nativeElement.textContent).not.toContain('Unassigned project');
    expect(fixture.componentInstance.projects().map(project => project.id)).toEqual(['project-1']);
  });

  it('shows project creation only through the permission check', () => {
    expect(fixture.nativeElement.textContent).toContain('Create project');
  });

  it('activates the selected project before navigating to its dashboard', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const preventDefault = vi.fn();
    const project = fixture.componentInstance.projects()[0];

    fixture.componentInstance.openProject(project, { preventDefault } as unknown as Event);

    expect(preventDefault).toHaveBeenCalled();
    expect(permissionsMock.activateProject).toHaveBeenCalledWith('project-1');
    expect(navigate).toHaveBeenCalledWith(['/projects', 'project-1']);
  });

  it('opens member management when that permission exists without requiring PROJECT_VIEW', () => {
    permissionsMock.hasProjectPermission.mockImplementation((_projectId: string, permission: string) => permission === 'PROJECT_MANAGE_MEMBERS');
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const preventDefault = vi.fn();
    const project = fixture.componentInstance.projects()[0];

    expect(fixture.componentInstance.projectLink(project)).toEqual(['/projects', 'project-1', 'members']);
    fixture.componentInstance.openProject(project, { preventDefault } as unknown as Event);

    expect(permissionsMock.activateProject).toHaveBeenCalledWith('project-1');
    expect(navigate).toHaveBeenCalledWith(['/projects', 'project-1', 'members']);
  });
});
