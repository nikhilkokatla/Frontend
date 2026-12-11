import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { AuditComponent } from './audit.component';

describe('AuditComponent', () => {
  const record = {
    id: 'entry-1', entityType: 'TICKET', entityKey: 'TEST-1', action: 'STATUS_CHANGED',
    summary: 'Updated TEST-1', actor: { fullName: 'Project Manager' },
    createdAt: '2026-01-01T10:00:00Z', oldValues: { status: 'OPEN' }, newValues: { status: 'CLOSED' },
  };

  function createPage(id: string | null = null) {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => id } } } },
    ] });
    const fixture = TestBed.createComponent(AuditComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('loads paginated records and applies the backend filters', () => {
    const fixture = createPage();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(request => request.url === '/api/v1/audit-logs' &&
      request.params.get('page') === '0' && request.params.keys().sort().join(',') === 'page,size')
      .flush({ data: { content: [record], totalPages: 2 } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Project Manager');
    expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe('/activity/entry-1');

    fixture.componentInstance.filters.patchValue({ entityType: ' TICKET ', action: 'STATUS_CHANGED' });
    fixture.componentInstance.search();
    http.expectOne(request => request.url === '/api/v1/audit-logs' && request.params.get('entityType') === 'TICKET' &&
      request.params.get('action') === 'STATUS_CHANGED').flush({ data: { content: [], totalPages: 0 } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No audit records match these filters.');
    http.verify();
  });

  it('loads the real detail endpoint and displays both versions of the record', () => {
    const fixture = createPage('entry-1');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/audit-logs/entry-1').flush({ data: record });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('OPEN');
    expect(fixture.nativeElement.textContent).toContain('CLOSED');
    http.verify();
  });

  it('distinguishes an empty organization from an unexpected API response', () => {
    const fixture = createPage();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(request => request.url === '/api/v1/audit-logs')
      .flush({ data: { content: [], totalPages: 0 } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No activity has been recorded for this organization.');

    fixture.componentInstance.filters.patchValue({ search: 'TEST-1' });
    fixture.componentInstance.reset();
    http.expectOne(request => request.url === '/api/v1/audit-logs' && !request.params.has('search'))
      .flush({ data: {} });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('unexpected response');
    expect(fixture.nativeElement.textContent).not.toContain('No activity has been recorded');
    http.verify();
  });

  it('refreshes the unfiltered first page and displays an HTTP failure', () => {
    const fixture = createPage();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(request => request.url === '/api/v1/audit-logs')
      .flush({ data: { content: [], totalPages: 0 } });
    fixture.componentInstance.filters.patchValue({ action: 'CREATED' });
    fixture.componentInstance.search();
    http.expectOne(request => request.params.get('action') === 'CREATED')
      .flush({ data: { content: [], totalPages: 0 } });
    fixture.detectChanges();

    const refresh = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(button => button.textContent.trim() === 'Refresh');
    refresh?.click();
    http.expectOne(request => request.url === '/api/v1/audit-logs' &&
      request.params.get('page') === '0' && !request.params.has('action'))
      .flush({ message: 'Audit service unavailable' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('Audit service unavailable');
    http.verify();
  });
});
