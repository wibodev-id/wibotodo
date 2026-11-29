import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { IconComponent } from '../../shared/icon.component';
import { MonthlyBudgetComponent } from './monthly-budget.component';

@Component({
  selector: 'app-budget-page',
  standalone: true,
  imports: [IconComponent, MonthlyBudgetComponent, RouterLink],
  template: `
    <div class="min-h-screen bg-slate-50">
      <header class="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div class="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-md">
              <app-icon name="wallet" [size]="17" />
            </span>
            <div class="min-w-0">
              <h1 class="text-base font-semibold text-slate-900 leading-tight">RAB Bulanan</h1>
              <p class="text-xs text-slate-500 leading-tight truncate">{{ auth.user()?.name || auth.user()?.email }}</p>
            </div>
          </div>
          <button type="button" (click)="logout()" title="Sign out"
            class="h-10 px-3 text-sm font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700 rounded-lg transition inline-flex items-center gap-1.5">
            <app-icon name="log-out" [size]="16" />
            <span class="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <main class="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
        <app-monthly-budget [userId]="auth.user()?.id ?? 'guest'" />
      </main>

      <footer class="max-w-7xl mx-auto px-4 sm:px-6 py-6 text-center text-xs text-slate-400">
        <p class="mb-2">
          wibotodo · made by
          <a href="https://wibosystems.com" target="_blank" rel="noopener" class="text-slate-500 hover:text-indigo-600 underline-offset-2 hover:underline">Wibo Systems</a>
        </p>
        <div class="flex items-center justify-center gap-4">
          <a routerLink="/terms" class="hover:text-slate-600 transition">Terms of Service</a>
          <span aria-hidden="true">·</span>
          <a routerLink="/privacy" class="hover:text-slate-600 transition">Privacy Policy</a>
        </div>
      </footer>
    </div>
  `,
})
export class BudgetPageComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
