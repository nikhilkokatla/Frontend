import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page"><header><nav><a routerLink="/platform/dashboard">Platform</a> / Defaults</nav><h1>Platform defaults</h1></header><section class="message"><span class="eyebrow">Backend dependency</span><h2>Current defaults cannot be loaded</h2><p>The backend exposes an update endpoint but no read endpoint for current defaults. The form is unavailable to avoid replacing existing settings with guessed values.</p><a routerLink="/platform/dashboard">Return to dashboard</a></section></section>`,
  styles: [`
    .page nav{font-size:12px;color:#526071}.page nav a{color:inherit;text-decoration:none}.page h1{font-size:26px;margin:6px 0 22px}.message{max-width:660px;border-top:1px solid #dce2eb;padding:22px 0}.eyebrow{font-size:10px;color:#a65c00;text-transform:uppercase;letter-spacing:1px;font-weight:700}.message h2{font-size:17px;margin:8px 0}.message p{line-height:1.55;color:#526071}.message a{font-size:13px}
  `]
})
export class PlatformDefaultsComponent {}
