import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PermissionStore } from '../../core/services/permission-store.service';
import { PlatformDefaultsComponent } from './platform-defaults.component';

describe('PlatformDefaultsComponent', () => {
  const url = '/api/v1/platform/defaults';
  const stored = {
    defaultTicketPrefix: 'WORK', defaultSupportPrefix: 'HELP', defaultMaxAttachmentMb: 15,
    defaultSupportSlaHours: 32, defaultTimezone: 'UTC',
  };

  function createPage(allowed: boolean) {
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(),
      { provide: PermissionStore, useValue: { hasPlatformPermission: () => allowed } },
    ] });
    const fixture = TestBed.createComponent(PlatformDefaultsComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('reads saved defaults and preserves untouched fields when saving', () => {
    const page = createPage(true);
    const http = TestBed.inject(HttpTestingController);
    const load = http.expectOne({ url, method: 'GET' });
    page.save();
    http.expectNone({ url, method: 'PUT' });

    load.flush({ data: stored });
    expect(page.form.getRawValue()).toEqual(stored);
    page.form.controls.defaultSupportSlaHours.setValue(48);
    page.save();

    const save = http.expectOne({ url, method: 'PUT' });
    expect(save.request.body).toEqual({ ...stored, defaultSupportSlaHours: 48 });
    save.flush({ data: null });
    expect(page.notice()).toBe('Platform defaults saved.');
    http.verify();
  });

  it('does not load or save defaults when permission is missing', () => {
    createPage(false).save();
    const http = TestBed.inject(HttpTestingController);
    http.expectNone(url);
    http.verify();
  });
});
