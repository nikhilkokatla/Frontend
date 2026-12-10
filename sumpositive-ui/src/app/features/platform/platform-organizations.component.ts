import { PermissionStore } from '../../core/services/permission-store.service';
import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { PlatformService } from '../../core/services/api-services';
import { OrganizationCreationRequest } from '../../core/models/organization.model';

interface OnboardingItem {
  organizationId: string;
  organizationName: string;
  primaryDomain: string;
  onboardedBy: string;
  onboardedAt: string;
}

interface PlatformAuditSummary {
  totalOrganizations: number;
  activeOrganizations: number;
  totalPlatformUsers: number;
  activeTemplatesCount: number;
  recentOnboardings: OnboardingItem[];
}

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <header><div><nav>Platform / Organizations</nav><h1>Organizations</h1></div>@if (canCreate()) { <button class="primary" type="button" (click)="showCreate.set(!showCreate())">{{showCreate()?'Close':'Create organization'}}</button> }</header>

      @if (canCreate() && showCreate()) {
        <form class="create-panel" [formGroup]="form" (ngSubmit)="submit()">
          <h2>Create organization</h2>
          <div class="fields">
            <label>Organization name<input formControlName="organizationName" maxlength="120" placeholder="Organization name">@if (form.controls.organizationName.touched && form.controls.organizationName.invalid) { <small class="field-error">Enter an organization name with at least 2 characters.</small> }</label>
            <label>Primary domain<input formControlName="primaryDomain" maxlength="100" placeholder="company.com">@if (form.controls.primaryDomain.touched && form.controls.primaryDomain.hasError('required')) { <small class="field-error">Enter the primary domain.</small> }</label>
            <label class="wide">Description<textarea formControlName="description" maxlength="500" rows="3" placeholder="Optional description"></textarea></label>
            <label>Initial Organization Admin name<input formControlName="adminFullName" maxlength="100" placeholder="Full name">@if (form.controls.adminFullName.touched && form.controls.adminFullName.invalid) { <small class="field-error">Enter a full name with at least 2 characters.</small> }</label>
            <label>Initial Organization Admin email<input type="email" formControlName="adminEmail" placeholder="admin@company.com">@if (form.controls.adminEmail.touched && form.controls.adminEmail.invalid) { <small class="field-error">Enter a valid email address.</small> }</label>
          </div>
          @if (message()) { <div class="success">{{message()}}</div> }
          @if (error()) { <div class="error">{{error()}}</div> }
          <div class="actions"><button type="button" class="secondary" (click)="showCreate.set(false)">Cancel</button><button class="primary" type="submit" [disabled]="form.invalid||submitting()">{{submitting()?'Creating...':'Create organization'}}</button></div>
        </form>
      }

      @if (summary()) {
        <div class="stats">
          <article><span>Total organizations</span><strong>{{summary()?.totalOrganizations||0}}</strong></article>
          <article><span>Active organizations</span><strong>{{summary()?.activeOrganizations||0}}</strong></article>
          <article><span>Platform users</span><strong>{{summary()?.totalPlatformUsers||0}}</strong></article>
          <article><span>Active templates</span><strong>{{summary()?.activeTemplatesCount||0}}</strong></article>
        </div>
      }

      <section class="table-panel">
        <h2>Recent organizations</h2>
        <div class="table">
          <div class="thead"><span>Organization</span><span>Domain</span><span>Onboarded by</span><span>Date</span></div>
          @for (organization of organizations(); track organization.organizationId) {
            <article class="tr"><b>{{organization.organizationName}}</b><span>{{organization.primaryDomain}}</span><span>{{organization.onboardedBy}}</span><span>{{organization.onboardedAt|date:'medium'}}</span></article>
          } @empty { <p class="empty">No organization onboarding records are available from the backend.</p> }
        </div>
      </section>
    </section>`,
  styles:[`.page header{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:18px}.page header nav{font-size:12px;color:var(--text-secondary)}.page h1{margin:6px 0}.primary{height:40px;border:0;border-radius:var(--radius);background:var(--primary-color);color:#fff;padding:0 16px}.create-panel,.table-panel{background:var(--surface-color);border:1px solid var(--border-color);border-radius:10px;padding:18px;margin-bottom:16px}.create-panel h2,.table-panel h2{margin:0 0 14px;font-size:16px}.fields{display:grid;grid-template-columns:1fr 1fr;gap:16px}.fields label{display:grid;gap:8px;font-size:13px;font-weight:700}.fields input,.fields textarea{width:100%;border:1px solid var(--border-color);border-radius:var(--radius);padding:10px}.fields input{height:44px}.fields .field-error{font-size:12px;font-weight:400;color:var(--error-color)}.wide{grid-column:1/-1}.actions{display:flex;justify-content:flex-end;gap:10px;margin-top:16px}.actions button{height:40px;border-radius:var(--radius);padding:0 16px}.secondary{border:1px solid var(--border-color);background:var(--surface-color)}.success,.error{margin-top:12px;padding:12px;border-radius:var(--radius)}.success{background:var(--success-bg);color:var(--success-color)}.error{background:var(--error-bg);color:var(--error-color)}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}.stats article{background:var(--surface-color);border:1px solid var(--border-color);border-radius:10px;padding:18px;display:grid}.stats span{font-size:13px;color:var(--text-secondary)}.stats strong{font-size:28px;margin-top:8px}.table{border:1px solid var(--surface-muted);border-radius:var(--radius);overflow:hidden}.thead,.tr{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;align-items:center}.thead{height:44px;padding:0 12px;background:var(--surface-muted);font-size:12px;color:var(--text-secondary)}.tr{min-height:64px;padding:10px 12px;border-top:1px solid var(--surface-muted)}.tr b{color:var(--link-color)}.empty{padding:32px;text-align:center;color:var(--text-secondary)}@media(max-width:900px){.stats{grid-template-columns:repeat(2,1fr)}}@media(max-width:700px){.fields{grid-template-columns:1fr}.table{overflow-x:auto}.thead,.tr{min-width:720px}.stats{grid-template-columns:1fr}}`]
})
export class PlatformOrganizationsComponent implements OnInit {
  readonly showCreate = signal(false);
  readonly submitting = signal(false);
  readonly message = signal('');
  readonly error = signal('');
  readonly summary = signal<PlatformAuditSummary|null>(null);
  readonly organizations = signal<OnboardingItem[]>([]);
  readonly form;

  constructor(fb: FormBuilder, private platform: PlatformService, route: ActivatedRoute, private permissions: PermissionStore) {
    this.showCreate.set(route.snapshot.url.some(segment => segment.path === 'create'));
    this.form = fb.nonNullable.group({
      organizationName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
      primaryDomain: ['', [Validators.required, Validators.maxLength(100)]],
      description: ['', Validators.maxLength(500)],
      adminFullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      adminEmail: ['', [Validators.required, Validators.email]],
    });
  }

  ngOnInit(): void { this.load(); }

  canCreate(): boolean { return this.permissions.hasPlatformPermission('PLATFORM_ONBOARD_ORG'); }

  load(): void {
    if (!this.permissions.hasPlatformPermission('PLATFORM_VIEW_AUDIT')) return;
    this.platform.getAuditSummary().subscribe({
      next: response => {
        const summary = response.data as PlatformAuditSummary;
        this.summary.set(summary);
        this.organizations.set(summary?.recentOnboardings || []);
      },
      error: error => this.error.set(error?.error?.message || 'Unable to load platform organization summary.')
    });
  }

  submit(): void {
    if (!this.canCreate() || this.form.invalid || this.submitting()) return;
    this.submitting.set(true);
    this.message.set('');
    this.error.set('');
    const formValue = this.form.getRawValue();
    const request: OrganizationCreationRequest = {
      organizationName: formValue.organizationName,
      primaryDomain: formValue.primaryDomain,
      description: formValue.description,
      adminFullName: formValue.adminFullName,
      adminEmail: formValue.adminEmail,
    };
    this.platform.createOrganization(request).subscribe({
      next: response => {
        const organizationId = String(response.data);
        this.message.set(`Organization created successfully. Organization ID: ${organizationId}`);
        this.submitting.set(false);
        this.form.reset();
        this.load();
      },
      error: error => {
        this.submitting.set(false);
        this.error.set(error?.error?.message || 'Unable to create organization.');
      }
    });
  }
}
