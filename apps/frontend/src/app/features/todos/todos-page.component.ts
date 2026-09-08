import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { Todo, TodoFilter, UpdateTodoPayload } from '../../core/models/todo.model';
import { TodoStats } from '../../core/models/stats.model';
import { TodoService } from '../../core/services/todo.service';
import { IconComponent, IconName } from '../../shared/icon.component';
import { ProductivityToolsTabComponent } from './components/productivity-tools-tab.component';
import { ReportsTabComponent } from './components/reports-tab.component';
import { MonthlyBudgetTabComponent } from './components/monthly-budget-tab.component';
import { TodoFormComponent } from './todo-form.component';
import { TodoItemComponent } from './todo-item.component';
import { TodoMapComponent } from './todo-map.component';

type Tab = 'todos' | 'reports' | 'tools' | 'budget';
type TodoView = 'map' | 'list';

interface TabDef {
  value: Tab;
  label: string;
  icon: IconName;
  description: string;
}

interface FilterOption {
  value: TodoFilter;
  label: string;
  icon: IconName;
  count: (s: TodoStats | null) => number | null;
}

@Component({
  selector: 'app-todos-page',
  standalone: true,
  imports: [
    CommonModule,
    TodoFormComponent,
    TodoItemComponent,
    TodoMapComponent,
    MonthlyBudgetTabComponent,
    ReportsTabComponent,
    ProductivityToolsTabComponent,
    IconComponent,
    RouterLink,
  ],
  template: `
    <div class="min-h-screen bg-slate-50">
      <header
        class="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200/80"
      >
        <div class="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span
              class="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-md"
            >
              <app-icon name="check-circle" [size]="18" />
            </span>
            <div>
              <h1 class="text-base font-semibold text-slate-900 leading-tight">wibotodo</h1>
              <p class="text-xs text-slate-500 leading-tight">
                {{ auth.user()?.name || auth.user()?.email }}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              (click)="refresh()"
              [disabled]="loading()"
              class="px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg disabled:opacity-50 transition inline-flex items-center gap-1.5"
              title="Refresh"
            >
              <app-icon name="refresh" [size]="14" />
            </button>

            <button
              type="button"
              (click)="logout()"
              class="px-3 py-2 text-sm font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700 rounded-lg transition inline-flex items-center gap-1.5"
            >
              <app-icon name="log-out" [size]="14" />
              <span class="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>

        <!-- Tab nav -->
        <div class="max-w-7xl mx-auto px-4 sm:px-6 overflow-x-auto">
          <nav class="flex gap-1 -mb-px min-w-max">
            @for (t of tabs; track t.value) {
              <button
                type="button"
                (click)="setTab(t.value)"
                class="px-4 py-2.5 text-sm font-medium border-b-2 transition inline-flex items-center gap-2"
                [class.border-indigo-600]="tab() === t.value"
                [class.text-indigo-700]="tab() === t.value"
                [class.border-transparent]="tab() !== t.value"
                [class.text-slate-500]="tab() !== t.value"
                [class.hover:text-slate-700]="tab() !== t.value"
                [class.hover:border-slate-300]="tab() !== t.value"
              >
                <app-icon [name]="t.icon" [size]="14" />
                {{ t.label }}
              </button>
            }
          </nav>
        </div>
      </header>

      <main class="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <!-- ════════════════════════ TODOS TAB ════════════════════════ -->
        @if (tab() === 'todos') {
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="text-2xl font-semibold text-slate-900">Your tasks</h2>
              <p class="text-sm text-slate-500">Map the work visually or switch to the focused list.</p>
            </div>
            <div class="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <button type="button" (click)="todoView.set('map')" class="rounded-lg px-4 py-2 text-sm font-medium transition" [class.bg-indigo-600]="todoView() === 'map'" [class.text-white]="todoView() === 'map'" [class.text-slate-600]="todoView() !== 'map'">Map</button>
              <button type="button" (click)="todoView.set('list')" class="rounded-lg px-4 py-2 text-sm font-medium transition" [class.bg-indigo-600]="todoView() === 'list'" [class.text-white]="todoView() === 'list'" [class.text-slate-600]="todoView() !== 'list'">List</button>
            </div>
          </div>

          @if (todoView() === 'map') {
            <app-todo-map
              [todos]="allTodos()"
              (changed)="onMapChange($event)"
              (createTask)="onMapCreate($event)"
              (toggle)="onToggle($event)"
              (remove)="onRemove($event)"
            />
          } @else {
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div class="lg:col-span-1 space-y-4">
              <app-todo-form (created)="onCreated()" />

              <div class="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
                <div class="flex items-center gap-2 text-slate-900 mb-3">
                  <app-icon name="filter" [size]="14" />
                  <h3 class="text-sm font-semibold">Filter</h3>
                </div>
                <div class="space-y-1">
                  @for (f of filters; track f.value) {
                    <button
                      type="button"
                      (click)="setFilter(f.value)"
                      class="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition"
                      [class.bg-indigo-50]="filter() === f.value"
                      [class.text-indigo-700]="filter() === f.value"
                      [class.font-medium]="filter() === f.value"
                      [class.text-slate-700]="filter() !== f.value"
                      [class.hover:bg-slate-50]="filter() !== f.value"
                    >
                      <span class="flex items-center gap-2.5">
                        <app-icon [name]="f.icon" [size]="14" />
                        {{ f.label }}
                      </span>
                      @if (f.count(stats()) !== null) {
                        <span
                          class="text-xs px-1.5 py-0.5 rounded-md"
                          [class.bg-white]="filter() === f.value"
                          [class.text-indigo-700]="filter() === f.value"
                          [class.bg-slate-100]="filter() !== f.value"
                          [class.text-slate-600]="filter() !== f.value"
                        >
                          {{ f.count(stats()) }}
                        </span>
                      }
                    </button>
                  }
                </div>
              </div>
            </div>

            <div class="lg:col-span-2 space-y-3">
              <div class="flex items-baseline justify-between">
                <h3 class="text-sm font-semibold text-slate-900">
                  {{ activeFilterLabel() }}
                </h3>
                <p class="text-xs text-slate-500">
                  {{ todos().length }} item{{ todos().length === 1 ? '' : 's' }}
                </p>
              </div>

              @if (loading()) {
                <div class="space-y-3">
                  @for (i of [1, 2, 3]; track i) {
                    <div class="bg-white border border-slate-200/80 rounded-2xl p-4 animate-pulse">
                      <div class="flex gap-3">
                        <div class="w-5 h-5 bg-slate-200 rounded-md"></div>
                        <div class="flex-1 space-y-2">
                          <div class="h-4 bg-slate-200 rounded w-3/4"></div>
                          <div class="h-3 bg-slate-200 rounded w-1/2"></div>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              } @else if (todos().length === 0) {
                <div
                  class="text-center py-16 bg-white border border-dashed border-slate-300 rounded-2xl"
                >
                  <div class="inline-flex p-3 bg-slate-100 rounded-2xl text-slate-400 mb-3">
                    <app-icon name="check-circle" [size]="24" />
                  </div>
                  <p class="text-sm font-medium text-slate-700">No todos in this view</p>
                  <p class="text-xs text-slate-500 mt-1">
                    Add one using the form on the left to get started.
                  </p>
                </div>
              } @else {
                <div class="space-y-3">
                  @for (todo of todos(); track todo.id) {
                    <app-todo-item
                      [todo]="todo"
                      (toggle)="onToggle($event)"
                      (remove)="onRemove($event)"
                    />
                  }
                </div>
              }
            </div>
          </div>
          }
        }

        <!-- ════════════════════════ REPORTS TAB ════════════════════════ -->
        @if (tab() === 'reports') {
          <div class="flex items-baseline gap-3">
            <h2 class="text-2xl font-semibold text-slate-900">Reports</h2>
            <p class="text-sm text-slate-500 hidden sm:block">
              Filter by date and export as PDF or Excel
            </p>
          </div>
          <app-reports-tab [todos]="allTodos()" />
        }

        <!-- ════════════════════════ TOOLS PRODUKTIVITY TAB ════════════════════════ -->
        @if (tab() === 'tools') {
          <div class="flex items-baseline gap-3">
            <h2 class="text-2xl font-semibold text-slate-900">Tools Produktivity</h2>
            <p class="text-sm text-slate-500 hidden sm:block">
              Quick text & data utilities
            </p>
          </div>
          <app-productivity-tools-tab />
        }

        @if (tab() === 'budget') {
          <div class="flex items-baseline gap-3">
            <h2 class="text-2xl font-semibold text-slate-900">RAB Bulanan</h2>
            <p class="text-sm text-slate-500 hidden sm:block">
              Rencanakan pemasukan, pengeluaran, dan kebutuhan mingguan
            </p>
          </div>
          <app-monthly-budget-tab [userId]="auth.user()?.id ?? 'guest'" />
        }
      </main>

      <footer class="max-w-7xl mx-auto px-4 sm:px-6 py-6 text-center text-xs text-slate-400">
        <p class="mb-2">
          wibotodo · made by
          <a
            href="https://wibosystems.com"
            target="_blank"
            rel="noopener"
            class="text-slate-500 hover:text-indigo-600 underline-offset-2 hover:underline"
          >
            Wibo Systems
          </a>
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
export class TodosPageComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly todoService = inject(TodoService);
  private readonly router = inject(Router);

  readonly tabs: TabDef[] = [
    { value: 'todos', label: 'Todos', icon: 'list', description: 'Manage your todo list' },
    { value: 'reports', label: 'Reports', icon: 'download', description: 'Export PDF & Excel' },
    { value: 'budget', label: 'RAB', icon: 'wallet', description: 'Kelola anggaran bulanan' },
    {
      value: 'tools',
      label: 'Tools Produktivity',
      icon: 'tools',
      description: 'Handy text & data utilities',
    },
  ];

  readonly filters: FilterOption[] = [
    { value: 'all', label: 'All open', icon: 'list', count: (s) => s?.openCount ?? null },
    { value: 'today', label: 'Today', icon: 'clock', count: (s) => s?.dueTodayCount ?? null },
    { value: 'week', label: 'This week', icon: 'calendar', count: () => null },
    {
      value: 'overdue',
      label: 'Overdue',
      icon: 'alert-triangle',
      count: (s) => s?.overdueCount ?? null,
    },
    {
      value: 'completed',
      label: 'Completed',
      icon: 'check-circle',
      count: (s) => s?.completedCount ?? null,
    },
  ];

  readonly tab = signal<Tab>('todos');
  readonly todoView = signal<TodoView>('map');
  readonly filter = signal<TodoFilter>('all');
  readonly todos = signal<Todo[]>([]);
  readonly allTodos = signal<Todo[]>([]);
  readonly stats = signal<TodoStats | null>(null);
  readonly loading = signal(false);

  readonly activeFilterLabel = computed(
    () => this.filters.find((f) => f.value === this.filter())?.label ?? 'Todos',
  );

  readonly firstName = computed(() => {
    const user = this.auth.user();
    if (user?.name) return user.name.split(' ')[0];
    return user?.email.split('@')[0] ?? 'there';
  });

  readonly greeting = computed(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  });

  ngOnInit() {
    this.refresh();
  }

  setTab(value: Tab) {
    this.tab.set(value);
  }

  setFilter(value: TodoFilter) {
    if (this.filter() === value) return;
    this.filter.set(value);
    this.loadTodos();
  }

  refresh() {
    this.loading.set(true);
    forkJoin({
      todos: this.todoService.list(this.filter()),
      allTodos: this.todoService.list('all', true),
      stats: this.todoService.stats(),
    }).subscribe({
      next: ({ todos, allTodos, stats }) => {
        this.todos.set(todos);
        this.allTodos.set(allTodos);
        this.stats.set(stats);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  loadTodos() {
    this.loading.set(true);
    this.todoService.list(this.filter()).subscribe({
      next: (items) => {
        this.todos.set(items);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onCreated() {
    this.refresh();
  }

  onToggle(todo: Todo) {
    this.todoService.toggle(todo).subscribe({
      next: () => this.refresh(),
    });
  }

  onMapChange(event: { todo: Todo; patch: UpdateTodoPayload }) {
    this.todoService.update(event.todo.id, event.patch).subscribe({
      error: () => this.refresh(),
    });
  }

  onMapCreate(event: { title: string; parentId: string | null; positionX: number; positionY: number }) {
    this.todoService.create(event).subscribe({ next: () => this.refresh() });
  }

  onRemove(todo: Todo) {
    if (!confirm(`Delete "${todo.title}"?`)) return;
    this.todoService.remove(todo.id).subscribe({
      next: () => this.refresh(),
    });
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
