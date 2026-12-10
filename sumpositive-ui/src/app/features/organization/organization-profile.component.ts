import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { OrganizationDetail, OrganizationSettings, UpdateOrganizationSettingsRequest } from '../../core/models/organization.model';
import { OrganizationService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <header><div><nav>Organization / Profile</nav><h1>Organization profile</h1></div><span class="state" [class.inactive]="organization() && !organization()?.active">{{ organization()?.active ? 'Active' : 'Inactive' }}</span></header>
      @if (loading()) { <p class="state-message">Loading organization profile...</p> }
      @if (error()) { <div class="notice error" role="alert">{{ error() }}</div> }
      @if (notice()) { <div class="notice success" role="status">{{ notice() }}</div> }
      @if (organization(); as org) {
        <section class="identity" aria-label="Organization identity">
          <div class="monogram">{{ initials(org.name) }}</div>
          <div><h2>{{ org.name }}</h2><p>{{ org.primaryDomain }}</p><small>Created {{ org.createdAt | date:'mediumDate' }}</small></div>
        </section>
        <section class="section">
          <div class="section-heading"><div><h2>Business details</h2><p>Organization identity and contact domain</p></div></div>
          <form [formGroup]="profileForm" (ngSubmit)="saveProfile()">
            <div class="fields">
              <label>Organization name<input formControlName="name" maxlength="120" autocomplete="organization"></label>
              <label>Primary domain<input [value]="org.primaryDomain" disabled></label>
              <label class="wide">Description<textarea formControlName="description" maxlength="500" rows="3"></textarea></label>
              <label class="wide">Logo URL<input formControlName="logoUrl" maxlength="500" type="url" placeholder="https://..."></label>
            </div>
            @if (canEdit()) { <div class="actions"><button class="primary" type="submit" [disabled]="profileForm.invalid || savingProfile()">{{ savingProfile() ? 'Saving...' : 'Save profile' }}</button></div> }
          </form>
        </section>
        @if (org.settings; as settings) {
          <section class="section">
            <div class="section-heading"><div><h2>Workspace settings</h2><p>Defaults and notification preferences for this organization</p></div></div>
            <form [formGroup]="settingsForm" (ngSubmit)="saveSettings()">
              <div class="fields">
                <label>Timezone<input formControlName="timezone" maxlength="60"></label>
                <label>Date format<input formControlName="dateFormat" maxlength="30"></label>
                <label>Ticket prefix<input formControlName="ticketPrefix" maxlength="5"></label>
                <label>Support request prefix<input formControlName="supportPrefix" maxlength="5"></label>
                <label>Default ticket priority<select formControlName="defaultPriority"><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select></label>
                <label>Maximum attachment size (MB)<input type="number" formControlName="maxAttachmentMb" min="1" max="100"></label>
              </div>
              <fieldset><legend>Preferences</legend>
                <label class="toggle"><input type="checkbox" formControlName="reopenResolvedOnReply"> Reopen resolved requests when the requester replies</label>
                <label class="toggle"><input type="checkbox" formControlName="m365SsoEnabled"> Microsoft 365 single sign-on</label>
                <label class="toggle"><input type="checkbox" formControlName="notifyOnTicketAssigned"> Notify when a ticket is assigned</label>
                <label class="toggle"><input type="checkbox" formControlName="notifyOnStatusChanged"> Notify when status changes</label>
                <label class="toggle"><input type="checkbox" formControlName="notifyOnCommentAndMention"> Notify on comments and mentions</label>
                <label class="toggle"><input type="checkbox" formControlName="dailySummaryEmailEnabled"> Daily summary email</label>
              </fieldset>
              @if (canEdit()) { <div class="actions"><button class="primary" type="submit" [disabled]="settingsForm.invalid || savingSettings()">{{ savingSettings() ? 'Saving...' : 'Save settings' }}</button></div> }
            </form>
          </section>
        } @else { <section class="section"><p class="state-message">Workspace settings are not configured for this organization.</p></section> }
      }
    </section>`,
  styles: [`
    .page header{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:20px}.page nav{font-size:12px;color:var(--text-secondary)}h1{font-size:26px;margin:6px 0}.state{font-size:12px;padding:6px 9px;border-radius:4px;background:var(--success-bg);color:var(--success-color)}.state.inactive{background:var(--error-bg);color:var(--error-color)}
    .identity{display:flex;align-items:center;gap:16px;padding:18px 0 24px;border-bottom:1px solid var(--border-color)}.monogram{width:52px;height:52px;display:grid;place-items:center;border-radius:var(--radius);background:var(--success-bg);color:var(--success-color);font-weight:800;font-size:18px}.identity h2{margin:0 0 4px;font-size:18px}.identity p,.identity small{margin:0;color:var(--text-secondary)}.identity small{font-size:12px}
    .section{padding:24px 0;border-bottom:1px solid var(--border-color)}.section-heading{margin-bottom:18px}.section-heading h2{margin:0;font-size:17px}.section-heading p{margin:5px 0 0;color:var(--text-secondary);font-size:13px}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.fields label{display:grid;gap:7px;font-size:13px;font-weight:650}.fields input,.fields textarea,.fields select{width:100%;height:42px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px;background:var(--surface-color)}.fields textarea{height:auto;padding:10px;resize:vertical}.fields input:disabled{background:var(--background-color);color:var(--text-secondary)}.wide{grid-column:1/-1}
    fieldset{margin:20px 0 0;padding:16px;border:1px solid var(--border-color);border-radius:var(--radius);display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}legend{padding:0 6px;font-size:13px;font-weight:700}.toggle{display:flex;align-items:center;gap:8px;font-size:13px}.toggle input{accent-color:var(--success-color)}
    .actions{display:flex;justify-content:flex-end;margin-top:16px}.primary{height:40px;padding:0 16px;border:0;border-radius:var(--radius);background:var(--primary-color);color:#fff;font-weight:700}.primary:disabled{opacity:.55}.notice{padding:12px;border-radius:var(--radius);margin:12px 0}.error{background:var(--error-bg);color:var(--error-color)}.success{background:var(--success-bg);color:var(--success-color)}.state-message{color:var(--text-secondary)}
    @media(max-width:700px){.fields,fieldset{grid-template-columns:1fr}.page header{align-items:center}.wide{grid-column:auto}}
  `]
})
export class OrganizationProfileComponent implements OnInit {
  readonly organization = signal<OrganizationDetail | null>(null);
  readonly loading = signal(false);
  readonly savingProfile = signal(false);
  readonly savingSettings = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly profileForm;
  readonly settingsForm;

  constructor(fb: FormBuilder, private organizations: OrganizationService, readonly permissions: PermissionStore) {
    this.profileForm = fb.nonNullable.group({
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
      description: ['', Validators.maxLength(500)],
      logoUrl: ['', Validators.maxLength(500)],
    });
    this.settingsForm = fb.nonNullable.group({
      timezone: ['', [Validators.required, Validators.maxLength(60)]],
      dateFormat: ['', [Validators.required, Validators.maxLength(30)]],
      ticketPrefix: ['', [Validators.required, Validators.pattern(/^[A-Z]{2,5}$/)]],
      supportPrefix: ['', [Validators.required, Validators.pattern(/^[A-Z]{2,5}$/)]],
      defaultPriority: ['MEDIUM' as OrganizationSettings['defaultPriority'], Validators.required],
      maxAttachmentMb: [25, [Validators.required, Validators.min(1), Validators.max(100)]],
      reopenResolvedOnReply: [false],
      m365SsoEnabled: [false],
      notifyOnTicketAssigned: [false],
      notifyOnStatusChanged: [false],
      notifyOnCommentAndMention: [false],
      dailySummaryEmailEnabled: [false],
    });
  }

  ngOnInit(): void { this.load(); }

  canEdit(): boolean { return this.permissions.hasOrganizationPermission('ORG_EDIT_SETTINGS'); }

  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.organizations.get().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        const org = response.data;
        this.organization.set(org);
        this.profileForm.patchValue({ name: org.name, description: org.description || '', logoUrl: org.logoUrl || '' });
        if (org.settings) this.settingsForm.patchValue(org.settings);
      },
      error: error => this.error.set(error?.error?.message || 'Unable to load organization details.'),
    });
  }

  saveProfile(): void {
    if (!this.canEdit() || this.profileForm.invalid || this.savingProfile()) return;
    this.savingProfile.set(true);
    this.notice.set('');
    this.organizations.patch(this.profileForm.getRawValue()).pipe(finalize(() => this.savingProfile.set(false))).subscribe({
      next: response => { this.organization.set(response.data); this.notice.set('Organization profile saved.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to save organization profile.'),
    });
  }

  saveSettings(): void {
    if (!this.canEdit() || this.settingsForm.invalid || this.savingSettings()) return;
    this.savingSettings.set(true);
    this.notice.set('');
    const request = this.settingsForm.getRawValue() as UpdateOrganizationSettingsRequest;
    this.organizations.updateSettings(request).pipe(finalize(() => this.savingSettings.set(false))).subscribe({
      next: response => { this.organization.set(response.data); this.notice.set('Workspace settings saved.'); },
      error: error => this.error.set(error?.error?.message || 'Unable to save workspace settings.'),
    });
  }
}
