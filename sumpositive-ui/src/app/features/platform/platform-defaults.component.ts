import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { PlatformService } from '../../core/services/api-services';
import { PermissionStore } from '../../core/services/permission-store.service';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <h1>Platform defaults</h1>
    <p>These defaults apply when a new organization is created.</p>
    @if (loading()) { <p role="status">Loading defaults…</p> }
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @if (notice()) { <p role="status">{{ notice() }}</p> }
    @if (ready() && canManage()) {
      <form [formGroup]="form" (ngSubmit)="save()">
        <label>Ticket prefix<input formControlName="defaultTicketPrefix" maxlength="5"></label>
        <label>Support prefix<input formControlName="defaultSupportPrefix" maxlength="5"></label>
        <label>Maximum attachment size (MB)<input type="number" formControlName="defaultMaxAttachmentMb" min="1" max="100"></label>
        <label>Support SLA (hours)<input type="number" formControlName="defaultSupportSlaHours" min="1" max="168"></label>
        <label>Timezone<input formControlName="defaultTimezone" maxlength="60"></label>
        <p>Prefixes use 2–5 uppercase letters.</p>
        <button type="submit" [disabled]="form.invalid || saving()">{{ saving() ? 'Saving…' : 'Save defaults' }}</button>
      </form>
    } @else if (!loading() && canManage()) {
      <button type="button" (click)="load()">Retry</button>
    }
  `,
  styles: [`
    form, label { display: grid; gap: 8px; } form { max-width: 420px; gap: 14px; }
    input, button { min-height: 38px; padding: 8px; border: 1px solid var(--input-border-color); border-radius: var(--radius); }
    button { width: max-content; background: var(--primary-color); color: #fff; } button:disabled { opacity: .55; }
    [role=alert] { color: var(--error-color); }
  `],
})
export class PlatformDefaultsComponent implements OnInit {
  private readonly platform = inject(PlatformService);
  private readonly permissions = inject(PermissionStore);
  readonly canManage = () => this.permissions.hasPlatformPermission('PLATFORM_MANAGE_DEFAULTS');
  readonly form = inject(FormBuilder).nonNullable.group({
    defaultTicketPrefix: ['', [Validators.required, Validators.pattern(/^[A-Z]{2,5}$/)]],
    defaultSupportPrefix: ['', [Validators.required, Validators.pattern(/^[A-Z]{2,5}$/)]],
    defaultMaxAttachmentMb: [0, [Validators.required, Validators.min(1), Validators.max(100), Validators.pattern(/^\d+$/)]],
    defaultSupportSlaHours: [0, [Validators.required, Validators.min(1), Validators.max(168), Validators.pattern(/^\d+$/)]],
    defaultTimezone: ['', [Validators.required, Validators.maxLength(60)]],
  });
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly ready = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  ngOnInit(): void { this.load(); }

  load(): void {
    if (this.loading() || !this.canManage()) return;
    this.loading.set(true);
    this.error.set('');
    this.platform.getDefaults().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: ({ data }) => { this.form.reset(data); this.ready.set(true); },
      error: error => this.error.set(error?.error?.message || 'Unable to load platform defaults.'),
    });
  }

  save(): void {
    if (!this.canManage() || !this.ready() || this.saving() || this.form.invalid) return;
    const defaults = this.form.getRawValue();
    defaults.defaultTimezone = defaults.defaultTimezone.trim();
    if (!defaults.defaultTimezone) { this.error.set('Enter a timezone.'); return; }
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.platform.updateDefaults(defaults).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => this.notice.set('Platform defaults saved.'),
      error: error => this.error.set(error?.error?.message || 'Unable to save platform defaults.'),
    });
  }
}
