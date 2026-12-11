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
    <header class="page-header">
      <div><h1>Activity &amp; Audit</h1><p>Review changes across your organization.</p></div>
      @if (!id) { <button type="button" (click)="reset()" [disabled]="loading()">Refresh</button> }
    </header>
    @if (loading()) { <p role="status">Loading audit records…</p> }
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @if (id) {
      <a routerLink="/activity">Back to audit log</a>
      @if (entry(); as record) {
        <h2>{{ record.summary }}</h2>
        <dl class="panel detail">
          <dt>Record ID</dt><dd>{{ record.id }}</dd>
          <dt>Organization ID</dt><dd>{{ record.organizationId || "Unavailable" }}</dd>
          @if (record.projectId) { <dt>Project ID</dt><dd>{{ record.projectId }}</dd> }
          @if (record.actor?.id) { <dt>Actor user ID</dt><dd>{{ record.actor?.id }}</dd> }
          @if (record.actor?.role) { <dt>Actor role</dt><dd>{{ record.actor?.role }}</dd> }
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
      <form class="panel" aria-label="Audit filters" [formGroup]="filters" (ngSubmit)="search()">
        <label>Search <input formControlName="search" placeholder="Key, summary, or action"></label>
        <label>Entity type <input formControlName="entityType" placeholder="TICKET or PROJECT"></label>
        <label>Entity key <input formControlName="entityKey"></label>
        <label>Entity ID <input formControlName="entityId"></label>
        <label>Actor user ID <input formControlName="actorUserId"></label>
        <label>Action <input formControlName="action" placeholder="STATUS_CHANGED"></label>
        <label>From <input type="date" formControlName="from"></label>
        <label>Through <input type="date" formControlName="to"></label>
        <div class="actions">
          <button class="primary" type="submit" [disabled]="loading()">Apply filters</button>
          <button type="button" (click)="reset()" [disabled]="loading()">Clear filters</button>
        </div>
      </form>
      @if (entries().length) {
        <div class="table panel"><table><thead><tr><th>Activity</th><th>Actor</th><th>Entity</th><th>Date</th></tr></thead>
          <tbody>@for (record of entries(); track record.id) {
            <tr><td><a [routerLink]="['/activity', record.id]">{{ record.summary }}</a><small>{{ record.action }}</small></td>
              <td>{{ record.actor?.fullName || 'System' }}</td><td>{{ record.entityKey || record.entityType }}</td>
              <td>{{ record.createdAt | date:'medium' }}</td></tr>
          }</tbody></table></div>
      } @else if (!loading() && !error()) { <div class="panel empty">{{ hasFilters() ? "No audit records match these filters." : "No activity has been recorded for this organization." }}</div> }
      @if (totalPages() > 1) {
        <nav aria-label="Audit log pages"><button type="button" (click)="load(page() - 1)" [disabled]="loading() || page() === 0">Previous</button>
          <span>Page {{ page() + 1 }} of {{ totalPages() }}</span>
          <button type="button" (click)="load(page() + 1)" [disabled]="loading() || page() + 1 >= totalPages()">Next</button></nav>
      }
    }
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    .page-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px; }
    h1 { margin: 0; font-size: 1.65rem; }
    .page-header p { margin: 6px 0 0; color: var(--text-secondary); }
    .panel { border: 1px solid var(--border-color); border-radius: var(--radius); background: var(--surface-color); }
    form { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 165px), 1fr)); gap: 12px; padding: 16px; margin-bottom: 16px; }
    label { display: grid; gap: 5px; font-size: .8125rem; font-weight: 600; }
    input, button { min-height: 38px; border: 1px solid var(--input-border-color); border-radius: 6px; background: var(--surface-color); padding: 7px 11px; color: var(--text-primary); }
    input { width: 100%; font-weight: 400; }
    button { font-size: .875rem; font-weight: 600; }
    button:hover:not(:disabled) { background: var(--surface-muted); }
    button:disabled { opacity: .5; }
    button.primary { background: var(--primary-color); border-color: var(--primary-color); color: white; }
    button.primary:hover:not(:disabled) { background: var(--primary-hover); }
    .actions { grid-column: 1 / -1; }
    nav, .actions, .changes { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    nav { justify-content: flex-end; margin-top: 12px; color: var(--text-secondary); font-size: .875rem; }
    .table { overflow-x: auto; }
    table { width: 100%; min-width: 600px; border-collapse: collapse; }
    thead { background: var(--surface-muted); color: var(--text-secondary); font-size: .8125rem; }
    th, td { padding: 12px 16px; text-align: left; border-bottom: 1px solid var(--border-color); }
    tbody tr:last-child td { border-bottom: 0; }
    tbody tr:hover { background: var(--surface-muted); }
    td a { font-weight: 600; }
    td small { display: block; margin-top: 4px; color: var(--text-secondary); }
    .empty, .detail, .changes section { padding: 16px; }
    .empty { color: var(--text-secondary); }
    .changes { align-items: stretch; }
    .changes > section { flex: 1 1 280px; min-width: 0; border: 1px solid var(--border-color); border-radius: var(--radius); background: var(--surface-color); }
    .changes h3 { margin: 0 0 10px; font-size: .95rem; }
    pre { overflow: auto; margin: 0; background: var(--surface-muted); padding: 12px; }
    dt { font-weight: 600; }
    dd { margin: 4px 0 12px; overflow-wrap: anywhere; }
    dd:last-child { margin-bottom: 0; }
    [role=alert] { color: var(--error-color); }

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
  readonly hasFilters = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');
  private query: Record<string, string | undefined> = {};

  ngOnInit(): void {
    if (!this.id) { this.load(0); return; }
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
    this.hasFilters.set(Object.values(this.query).some(Boolean));
    this.load(0);
  }

  reset(): void {
    if (this.loading()) return;
    this.filters.reset();
    this.query = {};
    this.hasFilters.set(false);
    this.load(0);
  }

  load(page: number): void {
    if (page < 0 || this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.audit.getAuditLogs({ ...this.query, page, size: 20 }).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        const data = response?.data;
        if (response?.success === false || !Array.isArray(data?.content) || !Number.isInteger(data.totalPages)) {
          this.entries.set([]);
          this.totalPages.set(0);
          this.error.set("The audit log returned an unexpected response.");
          return;
        }
        this.entries.set(data.content);
        this.page.set(data.pageNumber ?? page);
        this.totalPages.set(data.totalPages);
      },
      error: error => { this.entries.set([]); this.totalPages.set(0); this.error.set(error?.error?.message || 'Unable to load the audit log.'); },
    });
  }
}
