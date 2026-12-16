import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { OrganizationService, ProjectMemberService, TicketCollaborationService, TicketService } from '../../core/services/api-services';
import { ActiveProjectContext, PermissionStore } from '../../core/services/permission-store.service';
import { TicketCreateComponent } from './ticket-create.component';

describe('TicketCreateComponent', () => {
  let fixture: ComponentFixture<TicketCreateComponent>;
  let activeProject: ReturnType<typeof signal<ActiveProjectContext | null>>;
  let createTicket: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    activeProject = signal<ActiveProjectContext | null>({
      userId: 'user-1', organizationId: 'org-1', projectId: 'project-1', projectName: 'Northwind', projectKey: 'NORTH',
      assignedRoleId: 'role-1', assignedRoleCode: 'DEVELOPER', effectiveProjectPermissions: ['TICKET_CREATE'],
    });
    createTicket = vi.fn(() => of({ data: { id: 'ticket-1' } }));
    await TestBed.configureTestingModule({
      imports: [TicketCreateComponent],
      providers: [
        provideRouter([]),
        { provide: PermissionStore, useValue: { activeProject, hasProjectPermission: (projectId: string, permission: string) => activeProject()?.projectId === projectId && activeProject()?.effectiveProjectPermissions.includes(permission) } },
        { provide: OrganizationService, useValue: { get: () => of({ data: { settings: { maxAttachmentMb: 10 } } }) } },
        { provide: ProjectMemberService, useValue: { getMembers: () => of({ data: [] }) } },
        { provide: TicketService, useValue: { create: createTicket, getTickets: () => of({ data: { content: [] } }) } },
        { provide: TicketCollaborationService, useValue: { uploadAttachment: () => of({ data: null }) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(TicketCreateComponent);
    fixture.detectChanges();
  });

  function fillRequiredFields(): void {
    fixture.componentInstance.form.patchValue({ type: 'TASK', title: 'Prepare release notes' });
  }

  it('creates a ticket and keeps the success message when the user cannot view ticket details', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fillRequiredFields();

    fixture.componentInstance.submit();

    expect(createTicket).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'project-1', type: 'TASK' }));
    expect(fixture.componentInstance.createdTicketId()).toBe('ticket-1');
    expect(fixture.componentInstance.canViewCreatedTicket()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('opens the created ticket when the user also has ticket view permission', () => {
    activeProject.update(context => context ? { ...context, effectiveProjectPermissions: [...context.effectiveProjectPermissions, 'TICKET_VIEW'] } : context);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fillRequiredFields();

    fixture.componentInstance.submit();

    expect(navigate).toHaveBeenCalledWith(['/tickets', 'ticket-1']);
  });

  it('shows only the active project and clears project-specific values when the context changes', () => {
    const component = fixture.componentInstance;
    component.form.patchValue({ type: 'TASK', priority: 'HIGH', assigneeUserId: 'user-2', parentTicketId: 'parent-1', labels: 'old' });
    activeProject.set({
      userId: 'user-1', organizationId: 'org-1', projectId: 'project-2', projectName: 'Contoso', projectKey: 'CONT',
      assignedRoleId: 'role-2', assignedRoleCode: 'PROJECT_MANAGER', effectiveProjectPermissions: ['TICKET_CREATE'],
    });
    fixture.detectChanges();

    const projectDisplay = fixture.nativeElement.querySelector('input[readonly]') as HTMLInputElement;
    expect(projectDisplay.value).toBe('CONT · Contoso');
    expect(fixture.nativeElement.querySelector('select[formControlName="projectId"]')).toBeNull();
    expect((fixture.nativeElement.querySelector('input[type="hidden"][formControlName="projectId"]') as HTMLInputElement).value).toBe('project-2');
    expect(component.form.controls.projectId.value).toBe('project-2');
    expect(component.form.getRawValue()).toMatchObject({ type: '', priority: '', assigneeUserId: '', parentTicketId: '', labels: '' });
  });

  it('prompts for a project role and blocks ticket creation when no context is active', () => {
    activeProject.set(null);
    fixture.detectChanges();
    fillRequiredFields();

    fixture.componentInstance.submit();

    expect(fixture.nativeElement.textContent).toContain('Switch to a project role before creating a ticket.');
    expect(createTicket).not.toHaveBeenCalled();
  });
});