import { DatePipe, JsonPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuditLog } from '../../core/models/audit.model';
import { AuditService } from '../../core/services/api-services';

@Component({
  standalone: true,
  imports: [DatePipe, JsonPipe, ReactiveFormsModule, RouterLink],
  template: `
    <h1>Activity & audit</h1>
    @if (loading()) { <p role="status">Loading audit records…</p> }
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @if (id) {
      <a routerLink="/activity">Back to audit log</a>
      @if (entry(); as record) {
        <h2>{{ record.summary }}</h2>
        <dl>
          <dt>Action</dt><dd>{{ record.action }}</dd>
          <dt>Entity</dt><dd>{{ record.entityType }} · {{ record.entityKey || record.entityId }}</dd>
          <dt>Actor</dt><dd>{{ record.actor?.fullName || 'System' }} @if (record.actor?.email) { ({{ record.actor?.email }}) }</dd>
          <dt>Recorded</dt><dd>{{ record.createdAt | date:'medium' }}</dd>
          @if (record.ipAddress) { <dt>IP address</dt><dd>{{ record.ipAddress }}</dd> }
          @if (record.userAgent) { <dt>User agent</dt><dd>{{ record.userAgent }}</dd> }
        </dl>
        <div class="changes"><section><h3>Previous values</h3><pre>{{ record.oldValues | json }}</pre></section>
          <section><h3>New values</h3><pre>{{ record.newValues | json }}</pre></section></div>
      }
    } @else {
      <form [formGroup]="filters" (ngSubmit)="search()">
        <label>Search <input formControlName="search" placeholder="Key, summary, or action"></label>
        <label>Entity type <input formControlName="entityType" placeholder="TICKET or PROJECT"></label>
        <label>Entity key <input formControlName="entityKey"></label>
        <label>Entity ID <input formControlName="entityId"></label>
        <label>Actor user ID <input formControlName="actorUserId"></label>
        <label>Action <input formControlName="action" placeholder="STATUS_CHANGED"></label>
        <label>From <input type="date" formControlName="from"></label>
        <label>Through <input type="date" formControlName="to"></label>
        <button type="submit" [disabled]="loading()">Apply filters</button>
      </form>
      @if (entries().length) {
        <div class="table"><table><thead><tr><th>Activity</th><th>Actor</th><th>Entity</th><th>Date</th></tr></thead>
          <tbody>@for (record of entries(); track record.id) {
            <tr><td><a [routerLink]="['/activity', record.id]">{{ record.summary }}</a></td>
              <td>{{ record.actor?.fullName || 'System' }}</td><td>{{ record.entityKey || record.entityType }}</td>
              <td>{{ record.createdAt | date:'medium' }}</td></tr>
          }</tbody></table></div>
      } @else if (!loading() && !error()) { <p>No audit records match these filters.</p> }
      @if (totalPages() > 1) {
        <nav aria-label="Audit log pages"><button type="button" (click)="load(page() - 1)" [disabled]="loading() || page() === 0">Previous</button>
          <span>Page {{ page() + 1 }} of {{ totalPages() }}</span>
          <button type="button" (click)="load(page() + 1)" [disabled]="loading() || page() + 1 >= totalPages()">Next</button></nav>
      }
    }
  `,
  styles: [`
    form, nav, .changes { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; margin-block: 20px; }
    label { display: grid; gap: 4px; } input, button { min-height: 36px; }
    .table { overflow-x: auto; } table { width: 100%; border-collapse: collapse; }
    th, td { padding: 12px; text-align: left; border-bottom: 1px solid var(--border-color); }
    .changes > section { flex: 1 1 280px; min-width: 0; } pre { overflow: auto; background: var(--surface-muted); padding: 12px; }
    dt { font-weight: 700; } dd { margin: 0 0 12px; overflow-wrap: anywhere; } [role=alert] { color: var(--error-color); }
  `],
})
export class AuditComponent implements OnInit {
  private readonly audit = inject(AuditService);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('auditLogId');
  readonly filters = inject(FormBuilder).nonNullable.group({
    search: '', entityType: '', entityKey: '', entityId: '', actorUserId: '', action: '', from: '', to: '',
  });
  readonly entries = signal<AuditLog[]>([]);
  readonly entry = signal<AuditLog | null>(null);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');
  private query: Record<string, string | undefined> = {};

  ngOnInit(): void {
    if (!this.id) { this.search(); return; }
    this.loading.set(true);
    this.audit.getAuditLog(this.id).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false))).subscribe({
      next: response => this.entry.set(response.data),
      error: error => this.error.set(error?.error?.message || 'Unable to load the audit record.'),
    });
  }

  search(): void {
    if (this.loading()) return;
    const { from, to, ...filters } = this.filters.getRawValue();
    if (from && to && from > to) { this.error.set('The end date must be on or after the start date.'); return; }
    const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
    if ([filters.entityId, filters.actorUserId].map(value => value.trim()).some(value => value && !uuid.test(value))) {
      this.error.set('Enter a valid UUID for the entity ID or actor user ID.');
      return;
    }
    this.query = {
      ...Object.fromEntries(Object.entries(filters).map(([key, value]) => [key, value.trim() || undefined])),
      fromTimestamp: from ? new Date(`${from}T00:00:00`).toISOString() : undefined,
      toTimestamp: to ? new Date(`${to}T23:59:59.999`).toISOString() : undefined,
    };
    this.load(0);
  }

  load(page: number): void {
    if (page < 0 || this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.audit.getAuditLogs({ ...this.query, page, size: 20 }).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false))).subscribe({
      next: ({ data }) => { this.entries.set(data.content); this.page.set(page); this.totalPages.set(data.totalPages); },
      error: error => { this.entries.set([]); this.totalPages.set(0); this.error.set(error?.error?.message || 'Unable to load the audit log.'); },
    });
  }
}
