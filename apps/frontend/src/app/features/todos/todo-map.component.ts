import { CommonModule, DatePipe } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, signal } from '@angular/core';
import { Todo, UpdateTodoPayload } from '../../core/models/todo.model';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-todo-map',
  standalone: true,
  imports: [CommonModule, DatePipe, IconComponent],
  template: `
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <div>
          <h3 class="text-sm font-semibold text-slate-900">Task map</h3>
          <p class="text-xs text-slate-500">Drag cards, pan the background, or connect a parent to a child.</p>
        </div>
        <div class="flex-1"></div>
        @if (linkingSource()) {
          <span class="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            Choose a child for “{{ titleFor(linkingSource()!) }}”
          </span>
          <button type="button" (click)="linkingSource.set(null)" class="map-button">Cancel</button>
        }
        <button type="button" (click)="autoArrange()" class="map-button">Auto arrange</button>
        <button type="button" (click)="zoomBy(-0.1)" class="map-button" aria-label="Zoom out">−</button>
        <span class="w-12 text-center text-xs text-slate-500">{{ roundedZoom() }}%</span>
        <button type="button" (click)="zoomBy(0.1)" class="map-button" aria-label="Zoom in">+</button>
        <button type="button" (click)="resetView()" class="map-button">Reset view</button>
        <button type="button" (click)="addRoot()" class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
          <app-icon name="plus" [size]="12" /> Root task
        </button>
      </div>

      <div
        class="map-viewport relative h-[68vh] min-h-[520px] cursor-grab overflow-hidden bg-slate-50 active:cursor-grabbing"
        (pointerdown)="startPan($event)"
        (wheel)="onWheel($event)"
      >
        <div
          class="absolute left-0 top-0 h-[1400px] w-[2200px] origin-top-left"
          [style.transform]="transform()"
        >
          <svg class="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            <defs>
              <marker id="todo-map-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M 0 0 L 8 4 L 0 8 z" fill="#94a3b8" />
              </marker>
            </defs>
            @for (todo of todos; track todo.id) {
              @if (parentOf(todo); as parent) {
                <path
                  [attr.d]="edgePath(parent, todo)"
                  fill="none"
                  stroke="#94a3b8"
                  stroke-width="2"
                  marker-end="url(#todo-map-arrow)"
                />
              }
            }
          </svg>

          @for (todo of todos; track todo.id) {
            <article
              class="group absolute w-60 select-none rounded-2xl border bg-white p-3 shadow-sm transition-shadow hover:shadow-lg"
              [class.border-emerald-300]="todo.isCompleted"
              [class.bg-emerald-50]="todo.isCompleted"
              [class.border-rose-300]="isOverdue(todo)"
              [class.border-indigo-400]="linkingSource() === todo.id"
              [class.ring-4]="linkingSource() === todo.id"
              [class.ring-indigo-100]="linkingSource() === todo.id"
              [style.left.px]="todo.positionX"
              [style.top.px]="todo.positionY"
              (click)="chooseLinkTarget(todo, $event)"
              (pointerdown)="$event.stopPropagation()"
            >
              <div class="flex items-start gap-2">
                <button
                  type="button"
                  class="mt-0.5 cursor-grab touch-none text-slate-400 hover:text-slate-700 active:cursor-grabbing"
                  (pointerdown)="startNodeDrag(todo, $event)"
                  aria-label="Drag todo"
                ><app-icon name="grip" [size]="15" /></button>
                <button type="button" (click)="toggle.emit(todo); $event.stopPropagation()" class="mt-0.5 text-indigo-600" aria-label="Toggle todo">
                  <app-icon [name]="todo.isCompleted ? 'check-circle' : 'circle'" [size]="17" />
                </button>
                <div class="min-w-0 flex-1">
                  <h4 class="line-clamp-2 text-sm font-semibold text-slate-900" [class.line-through]="todo.isCompleted">{{ todo.title }}</h4>
                  @if (todo.dueDate) {
                    <p class="mt-1 text-[11px]" [class.text-rose-600]="isOverdue(todo)" [class.text-slate-500]="!isOverdue(todo)">
                      {{ todo.dueDate | date: 'd MMM, HH:mm' }}
                    </p>
                  }
                </div>
              </div>
              <div class="mt-3 flex items-center gap-1 border-t border-slate-100 pt-2">
                <button type="button" (click)="addChild(todo, $event)" class="node-action"><app-icon name="plus" [size]="11" /> Child</button>
                <button type="button" (click)="startLink(todo, $event)" class="node-action">→ Connect</button>
                @if (todo.parentId) {
                  <button type="button" (click)="unlink(todo, $event)" class="node-action">Unlink</button>
                }
                <div class="flex-1"></div>
                <button type="button" (click)="remove.emit(todo); $event.stopPropagation()" class="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Delete todo">
                  <app-icon name="trash" [size]="12" />
                </button>
              </div>
            </article>
          }

          @if (todos.length === 0) {
            <button type="button" (click)="addRoot(); $event.stopPropagation()" class="absolute left-24 top-24 rounded-2xl border border-dashed border-slate-300 bg-white px-8 py-10 text-sm text-slate-500 hover:border-indigo-400 hover:text-indigo-700">
              <app-icon name="plus" [size]="16" /> Add your first task
            </button>
          }
        </div>
      </div>
    </section>
  `,
  styles: [`
    .map-viewport { background-image: radial-gradient(#cbd5e1 1px, transparent 1px); background-size: 24px 24px; }
    .map-button { border: 1px solid #cbd5e1; border-radius: .5rem; padding: .45rem .7rem; color: #475569; font-size: .75rem; font-weight: 600; background: white; }
    .map-button:hover { background: #f8fafc; color: #0f172a; }
    .node-action { display: inline-flex; align-items: center; gap: .2rem; border-radius: .375rem; padding: .25rem .4rem; color: #64748b; font-size: .65rem; font-weight: 600; }
    .node-action:hover { background: #eef2ff; color: #4338ca; }
  `],
})
export class TodoMapComponent implements OnChanges {
  @Input({ required: true }) todos: Todo[] = [];
  @Output() readonly changed = new EventEmitter<{ todo: Todo; patch: UpdateTodoPayload }>();
  @Output() readonly createTask = new EventEmitter<{ title: string; parentId: string | null; positionX: number; positionY: number }>();
  @Output() readonly toggle = new EventEmitter<Todo>();
  @Output() readonly remove = new EventEmitter<Todo>();

  readonly zoom = signal(1);
  readonly panX = signal(0);
  readonly panY = signal(0);
  readonly linkingSource = signal<string | null>(null);
  private normalizedInitialPositions = false;

  ngOnChanges(changes: SimpleChanges) {
    if (!changes['todos'] || this.normalizedInitialPositions || this.todos.length < 2) return;
    const positions = new Set(this.todos.map((todo) => `${todo.positionX}:${todo.positionY}`));
    if (positions.size < this.todos.length) {
      this.normalizedInitialPositions = true;
      queueMicrotask(() => this.autoArrange());
    }
  }

  transform() { return `translate(${this.panX()}px, ${this.panY()}px) scale(${this.zoom()})`; }
  roundedZoom() { return Math.round(this.zoom() * 100); }
  titleFor(id: string) { return this.todos.find((todo) => todo.id === id)?.title ?? 'task'; }
  parentOf(todo: Todo) { return this.todos.find((candidate) => candidate.id === todo.parentId); }
  edgePath(parent: Todo, child: Todo) {
    const x1 = parent.positionX + 240;
    const y1 = parent.positionY + 54;
    const x2 = child.positionX - 8;
    const y2 = child.positionY + 54;
    const bend = Math.max(60, Math.abs(x2 - x1) / 2);
    return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
  }
  isOverdue(todo: Todo) { return !!todo.dueDate && !todo.isCompleted && new Date(todo.dueDate).getTime() < Date.now(); }

  zoomBy(delta: number) { this.zoom.set(Math.min(1.6, Math.max(0.45, this.zoom() + delta))); }
  resetView() { this.zoom.set(1); this.panX.set(0); this.panY.set(0); }
  onWheel(event: WheelEvent) { event.preventDefault(); this.zoomBy(event.deltaY > 0 ? -0.08 : 0.08); }

  startPan(event: PointerEvent) {
    if (event.button !== 0) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const originX = this.panX();
    const originY = this.panY();
    const move = (next: PointerEvent) => { this.panX.set(originX + next.clientX - startX); this.panY.set(originY + next.clientY - startY); };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
  }

  startNodeDrag(todo: Todo, event: PointerEvent) {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startY = event.clientY;
    const originX = todo.positionX;
    const originY = todo.positionY;
    const move = (next: PointerEvent) => {
      todo.positionX = Math.round(originX + (next.clientX - startX) / this.zoom());
      todo.positionY = Math.round(originY + (next.clientY - startY) / this.zoom());
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      this.changed.emit({ todo, patch: { positionX: todo.positionX, positionY: todo.positionY } });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
  }

  addRoot() {
    const title = prompt('Root task title:')?.trim();
    if (title) this.createTask.emit({ title, parentId: null, positionX: 100, positionY: 100 + this.todos.filter((t) => !t.parentId).length * 150 });
  }
  addChild(parent: Todo, event: Event) {
    event.stopPropagation();
    const title = prompt(`New task under “${parent.title}”:`)?.trim();
    if (title) this.createTask.emit({ title, parentId: parent.id, positionX: parent.positionX + 340, positionY: parent.positionY + this.todos.filter((t) => t.parentId === parent.id).length * 140 });
  }
  startLink(todo: Todo, event: Event) { event.stopPropagation(); this.linkingSource.set(todo.id); }
  chooseLinkTarget(todo: Todo, event: Event) {
    event.stopPropagation();
    const source = this.linkingSource();
    if (!source || source === todo.id) return;
    this.changed.emit({ todo, patch: { parentId: source } });
    this.linkingSource.set(null);
  }
  unlink(todo: Todo, event: Event) { event.stopPropagation(); this.changed.emit({ todo, patch: { parentId: null } }); }

  autoArrange() {
    const byParent = new Map<string | null, Todo[]>();
    for (const todo of this.todos) byParent.set(todo.parentId, [...(byParent.get(todo.parentId) ?? []), todo]);
    let row = 0;
    const place = (node: Todo, depth: number) => {
      const children = byParent.get(node.id) ?? [];
      if (!children.length) {
        node.positionX = 80 + depth * 330;
        node.positionY = 70 + row++ * 145;
      } else {
        const startRow = row;
        children.forEach((child) => place(child, depth + 1));
        node.positionX = 80 + depth * 330;
        node.positionY = Math.round((70 + startRow * 145 + 70 + (row - 1) * 145) / 2);
      }
      this.changed.emit({ todo: node, patch: { positionX: node.positionX, positionY: node.positionY } });
    };
    const known = new Set(this.todos.map((todo) => todo.id));
    this.todos.filter((todo) => !todo.parentId || !known.has(todo.parentId)).forEach((root) => place(root, 0));
    this.resetView();
  }
}
