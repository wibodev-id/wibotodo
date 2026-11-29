import { CommonModule } from '@angular/common';
import { Component, Input, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from '../../shared/icon.component';
import { BudgetService, BudgetWireItem } from '../../core/services/budget.service';

type MoneyItem = { id: string; name: string; budget: number; actual: number; account?: string; done?: boolean };
type SimpleItem = { id: string; name: string; amount: number; account?: string; done?: boolean };
type BudgetData = {
  income: SimpleItem[];
  expenses: MoneyItem[];
  meals: SimpleItem[];
  homecoming: SimpleItem[];
  pending: SimpleItem[];
};

const DEFAULT_ACCOUNTS = ['BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'Jago', 'Jenius', 'SeaBank', 'GoPay', 'OVO', 'DANA', 'ShopeePay', 'Tunai'];

type AccountGroup = { key: string; label: string; total: number; actual: number; items: string[] };

const emptyData = (): BudgetData => ({
  income: [], expenses: [], meals: [], homecoming: [], pending: [],
});

@Component({
  selector: 'app-monthly-budget',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="space-y-4 sm:space-y-5">
      <datalist id="rab-accounts">
        @for (acc of knownAccounts(); track acc) { <option [value]="acc"></option> }
      </datalist>
      <div class="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4">
        <div class="w-full sm:w-auto">
          <label class="block text-xs font-medium uppercase tracking-wide text-slate-500 mb-1.5">Periode anggaran</label>
          <input type="month" [ngModel]="month()" (ngModelChange)="changeMonth($event)"
            class="w-full sm:w-56 h-11 px-3 border border-slate-300 rounded-lg text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <p class="text-xs" [class.text-emerald-600]="saveState() === 'saved'" [class.text-rose-600]="saveState() === 'error'" [class.text-slate-500]="saveState() === 'idle' || saveState() === 'saving'">
          {{ saveState() === 'saving' ? 'Menyimpan…' : saveState() === 'saved' ? '✓ Tersimpan di database' : saveState() === 'error' ? 'Gagal menyimpan' : 'Tersimpan otomatis ke database' }}
        </p>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        @for (card of summaryCards(); track card.label) {
          <div class="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-sm min-w-0">
            <p class="text-[11px] sm:text-xs font-medium uppercase tracking-wide text-slate-500">{{ card.label }}</p>
            <p class="mt-1 text-base sm:text-xl font-semibold tabular-nums truncate" [class]="card.tone">{{ rupiah(card.value) }}</p>
            <p class="mt-0.5 text-xs text-slate-400">{{ card.hint }}</p>
          </div>
        }
      </div>

      <div class="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-5">
        <section class="xl:col-span-1 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div class="p-4 border-b border-slate-200 flex justify-between items-center">
            <div><h3 class="font-semibold text-slate-900">Pemasukan</h3><p class="text-xs text-slate-500">Dana masuk bulan ini</p></div>
            <button (click)="addSimple('income')" class="btn-add"><app-icon name="plus" [size]="12" /> Tambah</button>
          </div>
          <div class="p-4 space-y-2">
            @for (item of data().income; track item.id) {
              <div draggable="true" (dragstart)="startDrag('income', item.id)" (dragover)="$event.preventDefault()" (drop)="dropOn('income', item.id)" class="grid grid-cols-[28px_1fr_36px] gap-2 items-center drag-row rounded-lg p-1 -m-1" [class.done-row]="item.done">
                <input type="checkbox" [(ngModel)]="item.done" (ngModelChange)="save()" class="done-check" title="Tandai sudah" />
                <input [(ngModel)]="item.name" (ngModelChange)="save()" placeholder="Contoh: Gaji" class="field" [class.done-field]="item.done" />
                <div class="col-span-full row-start-2 pl-9 grid grid-cols-2 gap-2">
                  <input [(ngModel)]="item.account" (ngModelChange)="save()" list="rab-accounts" placeholder="Rekening" title="Rekening tujuan dana masuk" class="field" />
                  <input type="text" inputmode="numeric" [value]="formatNumber(item.amount)" (input)="setSimpleAmount(item, $event)" placeholder="0" class="field text-right" />
                </div>
                <button (click)="removeSimple('income', item.id)" class="btn-trash col-start-3 row-start-1"><app-icon name="trash" [size]="13" /></button>
              </div>
            } @empty { <p class="empty">Belum ada pemasukan.</p> }
          </div>
        </section>

        <section class="xl:col-span-2 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div class="p-4 border-b border-slate-200 flex justify-between items-center">
            <div><h3 class="font-semibold text-slate-900">Pengeluaran</h3><p class="text-xs text-slate-500">Bandingkan rencana dengan realisasi</p></div>
            <button (click)="addExpense()" class="btn-add"><app-icon name="plus" [size]="12" /> Tambah</button>
          </div>
          <div class="md:hidden divide-y divide-slate-100">
            @for (item of data().expenses; track item.id) {
              <div class="p-3 space-y-2 drag-row" [class.done-row]="item.done">
                <div class="grid grid-cols-[28px_1fr_36px] gap-2 items-center">
                  <input type="checkbox" [(ngModel)]="item.done" (ngModelChange)="save()" class="done-check" title="Tandai sudah" />
                  <input [(ngModel)]="item.name" (ngModelChange)="save()" placeholder="Nama pengeluaran" class="field font-medium" [class.done-field]="item.done" />
                  <button (click)="removeExpense(item.id)" class="btn-trash"><app-icon name="trash" [size]="13" /></button>
                </div>
                <div class="pl-9 grid grid-cols-2 gap-2">
                  <label class="col-span-2 block"><span class="mini-label">Rekening</span><input [(ngModel)]="item.account" (ngModelChange)="save()" list="rab-accounts" placeholder="Pilih / ketik rekening" class="field" /></label>
                  <label class="block"><span class="mini-label">Budget</span><input type="text" inputmode="numeric" [value]="formatNumber(item.budget)" (input)="setExpenseAmount(item, 'budget', $event)" placeholder="0" class="field text-right" /></label>
                  <label class="block"><span class="mini-label">Realisasi</span><input type="text" inputmode="numeric" [value]="formatNumber(item.actual)" (input)="setExpenseAmount(item, 'actual', $event)" placeholder="0" class="field text-right" /></label>
                </div>
                <p class="pl-9 flex justify-between text-xs text-slate-500"><span>Sisa</span><span class="font-semibold tabular-nums" [class.text-rose-600]="item.actual > item.budget" [class.text-slate-700]="item.actual <= item.budget">{{ rupiah(item.budget - item.actual) }}</span></p>
              </div>
            } @empty { <p class="empty">Belum ada pengeluaran.</p> }
            <div class="p-3 bg-slate-50 border-t border-slate-200 text-sm space-y-1">
              <p class="flex justify-between"><span class="text-slate-500">Total budget</span><span class="font-semibold tabular-nums">{{ rupiah(expenseBudget()) }}</span></p>
              <p class="flex justify-between"><span class="text-slate-500">Total realisasi</span><span class="font-semibold tabular-nums">{{ rupiah(expenseActual()) }}</span></p>
              <p class="flex justify-between"><span class="text-slate-500">Sisa</span><span class="font-semibold tabular-nums">{{ rupiah(expenseRemaining()) }}</span></p>
            </div>
          </div>
          <div class="hidden md:block overflow-x-auto">
            <table class="w-full text-sm">
              <thead><tr class="text-left text-xs uppercase tracking-wide text-slate-500 bg-slate-50"><th class="pl-3 py-2.5 w-8"></th><th class="px-2 py-2.5">Keperluan</th><th class="px-2 py-2.5">Rekening</th><th class="px-2 py-2.5 text-right">Budget</th><th class="px-2 py-2.5 text-right">Realisasi</th><th class="px-2 py-2.5 text-right">Sisa</th><th></th></tr></thead>
              <tbody class="divide-y divide-slate-100">
                @for (item of data().expenses; track item.id) {
                  <tr draggable="true" (dragstart)="startDrag('expenses', item.id)" (dragover)="$event.preventDefault()" (drop)="dropOn('expenses', item.id)" class="drag-row" [class.done-row]="item.done">
                    <td class="pl-3 py-2"><input type="checkbox" [(ngModel)]="item.done" (ngModelChange)="save()" class="done-check" title="Tandai sudah" /></td>
                    <td class="px-2 py-2"><div class="flex items-center gap-1"><span class="drag-handle flex" title="Geser untuk mengubah urutan"><app-icon name="grip" [size]="16" /></span><input [(ngModel)]="item.name" (ngModelChange)="save()" placeholder="Nama pengeluaran" class="field" [class.done-field]="item.done" /></div></td>
                    <td class="px-2 py-2 min-w-[96px]"><input [(ngModel)]="item.account" (ngModelChange)="save()" list="rab-accounts" placeholder="Rekening" class="field" /></td>
                    <td class="px-2 py-2"><input type="text" inputmode="numeric" [value]="formatNumber(item.budget)" (input)="setExpenseAmount(item, 'budget', $event)" class="field text-right" /></td>
                    <td class="px-2 py-2"><input type="text" inputmode="numeric" [value]="formatNumber(item.actual)" (input)="setExpenseAmount(item, 'actual', $event)" class="field text-right" /></td>
                    <td class="px-2 py-2 text-right font-medium tabular-nums" [class.text-rose-600]="item.actual > item.budget">{{ rupiah(item.budget - item.actual) }}</td>
                    <td class="pr-3"><button (click)="removeExpense(item.id)" class="btn-trash"><app-icon name="trash" [size]="13" /></button></td>
                  </tr>
                } @empty { <tr><td colspan="7" class="empty">Belum ada pengeluaran.</td></tr> }
              </tbody>
              <tfoot><tr class="font-semibold bg-slate-50 border-t border-slate-200"><td></td><td class="px-2 py-3">Total</td><td></td><td class="px-2 py-3 text-right">{{ rupiah(expenseBudget()) }}</td><td class="px-2 py-3 text-right">{{ rupiah(expenseActual()) }}</td><td class="px-2 py-3 text-right">{{ rupiah(expenseRemaining()) }}</td><td></td></tr></tfoot>
            </table>
          </div>
        </section>
      </div>

      <section class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div class="p-4 border-b border-slate-200">
          <h3 class="font-semibold text-slate-900">Pembagian per rekening</h3>
          <p class="text-xs text-slate-500">Total budget pengeluaran di tiap rekening</p>
        </div>
        @if (accountGroups().length) {
          <div class="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            @for (group of accountGroups(); track group.key) {
              <div class="rounded-xl border p-3" [class]="group.key ? (group.key === mainAccountKey() ? 'border-indigo-200 bg-indigo-50/50' : 'border-slate-200') : 'border-amber-200 bg-amber-50/60'">
                <div class="flex items-center justify-between gap-2">
                  <p class="font-semibold text-slate-900 truncate">{{ group.label }}</p>
                  @if (group.key && group.key === mainAccountKey()) { <span class="text-[10px] font-semibold uppercase tracking-wide text-indigo-600">Utama</span> }
                </div>
                <p class="mt-1 text-lg font-semibold tabular-nums text-slate-900">{{ rupiah(group.total) }}</p>
                <p class="text-xs text-slate-500">terpakai {{ rupiah(group.actual) }}</p>
                <p class="mt-2 text-xs text-slate-500 leading-relaxed">{{ group.items.join(', ') }}</p>
              </div>
            }
          </div>
          @if (transferPlan().length) {
            <div class="px-4 pb-4">
              <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p class="text-xs font-medium uppercase tracking-wide text-slate-500 mb-2">Transfer saat gajian dari {{ mainAccountLabel() }}</p>
                <ol class="space-y-1.5 text-sm">
                  @for (t of transferPlan(); track t.key; let i = $index) {
                    <li class="flex justify-between gap-3"><span class="text-slate-700">{{ i + 1 }}. Ke {{ t.label }}</span><span class="font-medium tabular-nums">{{ rupiah(t.total) }}</span></li>
                  }
                </ol>
                <p class="mt-2 pt-2 border-t border-slate-200 text-xs text-slate-500 flex justify-between"><span>Total transfer keluar</span><span class="font-semibold text-slate-700 tabular-nums">{{ rupiah(transferTotal()) }}</span></p>
              </div>
            </div>
          } @else if (!mainAccountKey()) {
            <p class="px-4 pb-4 text-xs text-slate-500">Isi rekening di baris Pemasukan supaya rencana transfer saat gajian muncul.</p>
          }
        } @else {
          <p class="empty">Isi kolom Rekening di tabel pengeluaran untuk melihat pembagiannya.</p>
        }
      </section>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        @for (section of detailSections; track section.key) {
          <section class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div class="p-4 border-b border-slate-200 flex justify-between items-center">
              <div><h3 class="font-semibold text-slate-900">{{ section.title }}</h3><p class="text-xs text-slate-500">{{ section.subtitle }}</p></div>
              <button (click)="addSimple(section.key)" class="btn-add"><app-icon name="plus" [size]="12" /></button>
            </div>
            <div class="p-4 space-y-2">
              @for (item of simpleItems(section.key); track item.id) {
                <div draggable="true" (dragstart)="startDrag(section.key, item.id)" (dragover)="$event.preventDefault()" (drop)="dropOn(section.key, item.id)" class="grid grid-cols-[28px_1fr_110px_36px] md:grid-cols-[22px_28px_1fr_105px_30px] gap-2 items-center drag-row rounded-lg p-1 -m-1" [class.done-row]="item.done">
                  <span class="drag-handle hidden md:flex" title="Geser untuk mengubah urutan"><app-icon name="grip" [size]="16" /></span>
                  <input type="checkbox" [(ngModel)]="item.done" (ngModelChange)="save()" class="done-check" title="Tandai sudah" />
                  <input [(ngModel)]="item.name" (ngModelChange)="save()" placeholder="Keperluan" class="field" [class.done-field]="item.done" />
                  <input type="text" inputmode="numeric" [value]="formatNumber(item.amount)" (input)="setSimpleAmount(item, $event)" class="field text-right" />
                  <button (click)="removeSimple(section.key, item.id)" class="btn-trash"><app-icon name="trash" [size]="13" /></button>
                </div>
              } @empty { <p class="empty">Belum ada data.</p> }
            </div>
            <div class="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-between text-sm font-semibold"><span>Total</span><span>{{ rupiah(simpleTotal(section.key)) }}</span></div>
          </section>
        }
      </div>
    </div>
  `,
  styles: [`
    .field { width:100%; min-width:0; height:2.5rem; border:1px solid rgb(226 232 240); border-radius:.5rem; padding:.45rem .6rem; font-size:1rem; outline:none; background:#fff; }
    @media (min-width: 768px) { .field { height:auto; font-size:.875rem; } }
    .mini-label { display:block; font-size:.6875rem; font-weight:500; text-transform:uppercase; letter-spacing:.04em; color:rgb(100 116 139); margin-bottom:.2rem; }
    .field:focus { border-color:rgb(129 140 248); box-shadow:0 0 0 2px rgb(99 102 241 / .15); }
    .btn-add { display:inline-flex; align-items:center; gap:.3rem; padding:.55rem .75rem; min-height:36px; border-radius:.5rem; background:rgb(238 242 255); color:rgb(67 56 202); font-size:.75rem; font-weight:600; }
    .btn-add:hover { background:rgb(224 231 255); }
    .btn-trash { width:36px; height:40px; display:flex; align-items:center; justify-content:center; border-radius:.5rem; color:rgb(148 163 184); }
    .btn-trash:hover { color:rgb(225 29 72); background:rgb(255 241 242); }
    .drag-row { transition: background-color .15s, opacity .15s; }
    .drag-row:hover { background-color:rgb(248 250 252); }
    .drag-row.done-row { background-color:rgb(240 253 244); }
    .drag-row.done-row:hover { background-color:rgb(220 252 231); }
    .drag-handle { cursor:grab; color:rgb(148 163 184); align-items:center; justify-content:center; touch-action:none; }
    .drag-handle:active { cursor:grabbing; }
    .done-check { width:20px; height:20px; margin:auto; cursor:pointer; accent-color:rgb(22 163 74); }
    .done-field { color:rgb(21 128 61); border-color:rgb(187 247 208); }
    .empty { padding:1.5rem .5rem; text-align:center; color:rgb(148 163 184); font-size:.75rem; }
  `],
})
export class MonthlyBudgetComponent {
  private readonly budgetService = inject(BudgetService);
  @Input({ required: true }) userId = 'guest';
  readonly month = signal(new Date().toISOString().slice(0, 7));
  readonly data = signal<BudgetData>(emptyData());
  readonly saveState = signal<'idle' | 'saving' | 'saved' | 'error'>('idle');
  private dragged: { section: keyof BudgetData; id: string } | null = null;
  private saveTimer?: ReturnType<typeof setTimeout>;
  private loading = false;

  readonly detailSections: { key: 'meals' | 'homecoming' | 'pending'; title: string; subtitle: string }[] = [
    { key: 'meals', title: 'Makan mingguan', subtitle: 'Rincian belanja makan' },
    { key: 'homecoming', title: 'Pulkam mingguan', subtitle: 'Rincian perjalanan pulang' },
    { key: 'pending', title: 'Pending', subtitle: 'Kebutuhan yang belum dibayar' },
  ];

  readonly incomeTotal = computed(() => this.data().income.reduce((n, i) => n + (+i.amount || 0), 0));
  readonly expenseBudget = computed(() => this.data().expenses.reduce((n, i) => n + (+i.budget || 0), 0));
  readonly expenseActual = computed(() => this.data().expenses.reduce((n, i) => n + (+i.actual || 0), 0));
  readonly expenseRemaining = computed(() => this.expenseBudget() - this.expenseActual());
  readonly allocatedRemaining = computed(() => this.incomeTotal() - this.expenseBudget());
  readonly cashRemaining = computed(() => this.incomeTotal() - this.expenseActual());
  readonly summaryCards = computed(() => [
    { label: 'Pemasukan', value: this.incomeTotal(), hint: 'total dana masuk', tone: 'text-slate-900' },
    { label: 'Budget', value: this.expenseBudget(), hint: 'rencana pengeluaran', tone: 'text-indigo-600' },
    { label: 'Realisasi', value: this.expenseActual(), hint: 'sudah dikeluarkan', tone: 'text-amber-600' },
    { label: 'Sisa dana', value: this.cashRemaining(), hint: `belum dialokasikan ${this.rupiah(this.allocatedRemaining())}`, tone: this.cashRemaining() < 0 ? 'text-rose-600' : 'text-emerald-600' },
  ]);

  private accountKey(value?: string) { return (value || '').trim().toLowerCase(); }
  readonly knownAccounts = computed(() => {
    const seen = new Map<string, string>();
    const d = this.data();
    [...d.income, ...d.expenses].forEach(i => { const k = this.accountKey(i.account); if (k && !seen.has(k)) seen.set(k, i.account!.trim()); });
    DEFAULT_ACCOUNTS.forEach(a => { if (!seen.has(a.toLowerCase())) seen.set(a.toLowerCase(), a); });
    return [...seen.values()];
  });
  /** Rekening utama = rekening dari pemasukan terbesar. */
  readonly mainAccountKey = computed(() => {
    const top = [...this.data().income].filter(i => this.accountKey(i.account)).sort((a, b) => (b.amount || 0) - (a.amount || 0))[0];
    return top ? this.accountKey(top.account) : '';
  });
  readonly mainAccountLabel = computed(() => this.data().income.find(i => this.accountKey(i.account) === this.mainAccountKey())?.account?.trim() || '');
  readonly accountGroups = computed<AccountGroup[]>(() => {
    const groups = new Map<string, AccountGroup>();
    this.data().expenses.forEach(item => {
      const key = this.accountKey(item.account);
      const group = groups.get(key) ?? { key, label: key ? item.account!.trim() : 'Belum ditentukan', total: 0, actual: 0, items: [] };
      group.total += +item.budget || 0;
      group.actual += +item.actual || 0;
      if (item.name.trim()) group.items.push(item.name.trim());
      groups.set(key, group);
    });
    if (groups.size === 1 && groups.has('')) return [];
    const main = this.mainAccountKey();
    return [...groups.values()].sort((a, b) =>
      (a.key === main ? -1 : b.key === main ? 1 : 0) || (!a.key ? 1 : !b.key ? -1 : 0) || b.total - a.total);
  });
  readonly transferPlan = computed(() => {
    const main = this.mainAccountKey();
    if (!main) return [];
    return this.accountGroups().filter(g => g.key && g.key !== main && g.total > 0);
  });
  readonly transferTotal = computed(() => this.transferPlan().reduce((n, g) => n + g.total, 0));

  ngOnInit() { this.load(); }
  private storageKey() { return `wibotodo.budget.${this.userId}.${this.month()}`; }
  changeMonth(value: string) { this.month.set(value); this.load(); }
  private load() {
    this.loading = true;
    this.saveState.set('idle');
    this.budgetService.get(this.month()).subscribe({
      next: response => {
        if (response.items.length) {
          this.data.set(this.fromWire(response.items));
          this.loading = false;
          return;
        }
        const local = this.readLocal();
        this.data.set(local);
        this.loading = false;
        if (this.hasItems(local)) this.saveNow();
      },
      error: () => { this.data.set(this.readLocal()); this.loading = false; this.saveState.set('error'); },
    });
  }
  private readLocal() {
    try { return JSON.parse(localStorage.getItem(this.storageKey()) || '') as BudgetData; }
    catch { return emptyData(); }
  }
  private hasItems(data: BudgetData) { return Object.values(data).some(items => items.length > 0); }
  save() {
    this.data.set({ ...this.data() });
    localStorage.setItem(this.storageKey(), JSON.stringify(this.data()));
    if (this.loading) return;
    this.saveState.set('saving');
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 450);
  }
  private saveNow() {
    this.budgetService.save(this.month(), this.toWire()).subscribe({
      next: () => this.saveState.set('saved'), error: () => this.saveState.set('error'),
    });
  }
  private toWire(): BudgetWireItem[] {
    const result: BudgetWireItem[] = [];
    (Object.keys(this.data()) as (keyof BudgetData)[]).forEach(section => {
      this.data()[section].forEach((raw, position) => {
        const item = raw as MoneyItem & SimpleItem;
        result.push({ id: item.id, section, name: item.name, budget: item.budget || 0,
          actual: item.actual || 0, amount: item.amount || 0, account: (item.account || '').trim(), done: !!item.done, position });
      });
    });
    return result;
  }
  private fromWire(items: BudgetWireItem[]): BudgetData {
    const data = emptyData();
    items.forEach(item => {
      if (item.section === 'expenses') data.expenses.push({ id: item.id, name: item.name, budget: item.budget, actual: item.actual, account: item.account || '', done: item.done });
      else if (item.section in data) (data[item.section as 'income' | 'meals' | 'homecoming' | 'pending']).push({ id: item.id, name: item.name, amount: item.amount, account: item.account || '', done: item.done });
    });
    return data;
  }
  private id() { return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
  addExpense() { this.data().expenses.push({ id: this.id(), name: '', budget: 0, actual: 0, account: '', done: false }); this.save(); }
  removeExpense(id: string) { this.data().expenses = this.data().expenses.filter(i => i.id !== id); this.save(); }
  simpleItems(key: 'income' | 'meals' | 'homecoming' | 'pending') { return this.data()[key]; }
  addSimple(key: 'income' | 'meals' | 'homecoming' | 'pending') { this.data()[key].push({ id: this.id(), name: '', amount: 0, done: false }); this.save(); }
  removeSimple(key: 'income' | 'meals' | 'homecoming' | 'pending', id: string) { this.data()[key] = this.data()[key].filter(i => i.id !== id); this.save(); }
  simpleTotal(key: 'meals' | 'homecoming' | 'pending') { return this.data()[key].reduce((n, i) => n + (+i.amount || 0), 0); }
  formatNumber(value: number) { return value ? new Intl.NumberFormat('id-ID').format(value) : ''; }
  private numberFrom(event: Event) { return Number((event.target as HTMLInputElement).value.replace(/\D/g, '')) || 0; }
  setSimpleAmount(item: SimpleItem, event: Event) {
    item.amount = this.numberFrom(event);
    (event.target as HTMLInputElement).value = this.formatNumber(item.amount);
    this.save();
  }
  setExpenseAmount(item: MoneyItem, field: 'budget' | 'actual', event: Event) {
    item[field] = this.numberFrom(event);
    (event.target as HTMLInputElement).value = this.formatNumber(item[field]);
    this.save();
  }
  startDrag(section: keyof BudgetData, id: string) { this.dragged = { section, id }; }
  dropOn(section: keyof BudgetData, targetId: string) {
    if (!this.dragged || this.dragged.section !== section || this.dragged.id === targetId) return;
    const items = this.data()[section] as Array<MoneyItem | SimpleItem>;
    const from = items.findIndex(item => item.id === this.dragged!.id);
    const to = items.findIndex(item => item.id === targetId);
    if (from < 0 || to < 0) return;
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    this.dragged = null;
    this.save();
  }
  rupiah(value: number) { return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value || 0); }
}
