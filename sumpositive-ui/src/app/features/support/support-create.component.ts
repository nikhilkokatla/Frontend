import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { Department } from '../../core/models/department.model';
import { SupportPriority } from '../../core/models/support.model';
import { DepartmentService, ItSupportService } from '../../core/services/api-services';

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <header><nav>IT Support / Raise request</nav><h1>Raise IT Support request</h1></header>
      @if (error()) { <div class="error" role="alert">{{ error() }}</div> }
      <form [formGroup]="form" (ngSubmit)="submit()">
        <section class="panel"><div class="fields">
          <label class="wide">Subject<input formControlName="subject" maxlength="250" placeholder="Briefly describe the issue"></label>
          <label class="wide">Description<textarea formControlName="description" maxlength="20000" rows="6" placeholder="Include the details needed to investigate"></textarea></label>
          <label>Category<select formControlName="category"><option value="">Select category</option><option>HARDWARE</option><option>SOFTWARE</option><option>ACCESS</option><option>NETWORK</option><option>EMAIL</option><option>OTHER</option></select></label>
          <label>Priority<select formControlName="priority"><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select></label>
          <label>Affected department<select formControlName="affectedDepartmentId"><option value="">Use my department</option>@for(department of departments();track department.id){<option [value]="department.id">{{department.name}}</option>}</select></label>
          <label>Asset tag <span class="optional">Optional</span><input formControlName="assetTag" maxlength="100"></label>
        </div></section>
        <div class="actions"><button type="button" class="secondary" (click)="cancel()">Cancel</button><button class="primary" [disabled]="form.invalid || submitting()" type="submit">{{submitting()?'Submitting...':'Submit request'}}</button></div>
      </form>
    </section>`,
  styles: [`
    .page header nav{font-size:12px;color:var(--text-secondary)}.page h1{font-size:26px;margin:6px 0 18px}.panel{border-top:1px solid var(--border-color);padding:20px 0}.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.fields label{display:grid;gap:7px;font-size:13px;font-weight:650}.wide{grid-column:1/-1}.fields input,.fields select,.fields textarea{width:100%;height:44px;border:1px solid var(--input-border-color);border-radius:var(--radius);padding:0 10px;background:var(--surface-color)}.fields textarea{height:auto;padding:10px;resize:vertical}.optional{font-size:11px;color:var(--text-secondary);font-weight:400}.actions{display:flex;justify-content:flex-end;gap:10px;margin-top:16px}.actions button{height:40px;padding:0 15px;border-radius:var(--radius);font-weight:700}.primary{border:0;background:var(--primary-color);color:#fff}.primary:disabled{opacity:.55}.secondary{border:1px solid var(--input-border-color);background:var(--surface-color);color:var(--text-secondary)}.error{padding:12px;background:var(--error-bg);color:var(--error-color);border-radius:var(--radius);margin-bottom:12px}@media(max-width:700px){.fields{grid-template-columns:1fr}.wide{grid-column:auto}}
  `]
})
export class SupportCreateComponent implements OnInit {
  readonly departments = signal<Department[]>([]);
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly form;

  constructor(fb: FormBuilder, private support: ItSupportService, private departmentsApi: DepartmentService, private router: Router) {
    this.form = fb.nonNullable.group({
      subject: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(250)]],
      description: ['', [Validators.required, Validators.maxLength(20000)]],
      category: ['', [Validators.required, Validators.maxLength(60)]],
      priority: ['MEDIUM' as SupportPriority, Validators.required],
      affectedDepartmentId: [''],
      assetTag: ['', Validators.maxLength(100)],
    });
  }

  ngOnInit(): void {
    this.departmentsApi.getDepartments().subscribe({ next: response => this.departments.set(response.data || []) });
  }

  submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    this.support.create({
      subject: value.subject,
      description: value.description,
      category: value.category,
      priority: value.priority,
      affectedDepartmentId: value.affectedDepartmentId || undefined,
      assetTag: value.assetTag || undefined,
    }).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: response => void this.router.navigate(['/it-support', response.data.id]),
      error: error => this.error.set(error?.error?.message || 'Unable to raise the support request.'),
    });
  }

  cancel(): void { void this.router.navigate(['/it-support']); }
}
