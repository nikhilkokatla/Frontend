import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { Department } from '../../core/models/department.model';
import { PermissionStore } from '../../core/services/permission-store.service';
import { DepartmentsComponent } from './departments.component';

describe('Department removal', () => {
  const department: Department = {
    id: 'department', name: 'IT', description: null, headUserId: null, headFullName: null,
    teamsCount: 2, membersCount: 4, createdAt: '', updatedAt: '',
  };

  function setup(item: Department, permitted = true) {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
      { provide: PermissionStore, useValue: { hasOrganizationPermission: () => permitted } },
    ] });
    const fixture = TestBed.createComponent(DepartmentsComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/v1/departments').flush({ data: [item] });
    if (permitted) http.expectOne(request => request.url === '/api/v1/users').flush({ data: { content: [] } });
    fixture.detectChanges();
    return { fixture, http, dialog: fixture.nativeElement.querySelector('dialog') as HTMLDialogElement };
  }

  it('offers the team-management link and blocks DELETE when teams remain', () => {
    const { fixture, http, dialog } = setup(department);
    const trigger = fixture.nativeElement.querySelector('.danger-action') as HTMLButtonElement;
    expect(trigger.disabled).toBe(false);
    fixture.componentInstance.removal.set(department);
    fixture.detectChanges();
    expect(dialog.textContent).toContain('2 associated teams');
    expect(dialog.textContent).toContain('4 distinct team members');
    expect(dialog.querySelector('a')?.getAttribute('href')).toBe('/teams?departmentId=department');
    expect(dialog.querySelector('.primary')).toBeNull();
    fixture.componentInstance.remove(department, dialog);
    http.expectNone('/api/v1/departments/department');
    http.verify();
  });

  it('shows server validation and refreshes the directory only after successful removal', () => {
    const item = { ...department, teamsCount: 0, membersCount: 0 };
    const { fixture, http, dialog } = setup(item);
    dialog.close = vi.fn();
    fixture.componentInstance.removal.set(item);
    fixture.componentInstance.remove(item, dialog);
    http.expectOne({ method: 'DELETE', url: '/api/v1/departments/department' })
      .flush({ message: 'Move all associated teams before removing this department.' }, { status: 422, statusText: 'Unprocessable Entity' });
    fixture.detectChanges();
    expect(dialog.querySelector('[role=alert]')?.textContent).toContain('Move all associated teams');
    expect(fixture.componentInstance.notice()).toBe('');
    fixture.componentInstance.remove(item, dialog);
    http.expectOne({ method: 'DELETE', url: '/api/v1/departments/department' }).flush({ success: true });
    http.expectOne('/api/v1/departments').flush({ data: [] });
    expect(fixture.componentInstance.notice()).toBe('Department removed.');
    expect(fixture.componentInstance.departments()).toEqual([]);
    http.verify();
  });

  it('does not expose removal without permission', () => {
    const { fixture, http, dialog } = setup(department, false);
    expect(fixture.nativeElement.querySelector('.danger-action')).toBeNull();
    fixture.componentInstance.remove({ ...department, teamsCount: 0 }, dialog);
    http.expectNone('/api/v1/departments/department');
    http.verify();
  });
});
