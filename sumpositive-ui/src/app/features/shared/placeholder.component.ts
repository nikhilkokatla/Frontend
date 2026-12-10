import { Component, input } from '@angular/core';

@Component({
  standalone: true,
  template: `
    <section class="page">
      <nav>Workspace / {{ title() }}</nav>
      <h1>{{ title() }}</h1>
      <div class="surface">
        <img class="brand-logo" src="/assets/sumpositive-logo-v2-300x58-clean.png" alt="SumPositive company logo">
        <h2>{{ title() }}</h2>
        <p>This authorized screen is ready for backend integration.</p>
      </div>
    </section>
  `,
  styles: [`
    .page nav{font-size:12px;color:var(--text-secondary)}
    .page h1{font-size:26px;margin:6px 0 18px}
    .surface{min-height:420px;background:var(--surface-color);border:1px solid var(--border-color);border-radius:12px;display:grid;place-content:center;text-align:center;padding:24px}
    .brand-logo{display:block;width:min(180px,100%);height:auto;margin:auto;object-fit:contain}
    .surface h2{margin:14px 0 6px}
    .surface p{margin:0;color:var(--text-secondary)}
  `]
})
export class PlaceholderComponent {
  readonly title = input('Workspace');
}
