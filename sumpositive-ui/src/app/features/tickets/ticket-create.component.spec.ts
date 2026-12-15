import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { OrganizationService, ProjectMemberService, ProjectService, TicketCollaborationService, TicketService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';
import { TicketCreateComponent } from './ticket-create.component';

describe('TicketCreateComponent', () => {
  let fixture: ComponentFixture<TicketCreateComponent>;
  let grants: Set<string>;
  let createTicket: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    grants = new Set(['TICKET_CREATE']);
    createTicket = vi.fn(() => of({ data: { id: 'ticket-1' } }));
    await TestBed.configureTestingModule({
      imports: [TicketCreateComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: new URLSearchParams('projectId=project-1') } } },
        { provide: PermissionStore, useValue: { hasProjectPermission: (_projectId: string, permission: string) => grants.has(permission) } },
        {
          provide: ProjectService,
          useValue: { getProjects: () => of({ data: { content: [{ id: 'project-1', name: 'Northwind', projectKey: 'NORTH' }] } }) },
        },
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
    grants.add('TICKET_VIEW');
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fillRequiredFields();

    fixture.componentInstance.submit();

    expect(navigate).toHaveBeenCalledWith(['/tickets', 'ticket-1']);
  });
});