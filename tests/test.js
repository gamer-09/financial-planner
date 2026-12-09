// FLOW // Financial Planner & Tracker — automated test suite
// Runs in Node with a mocked browser environment. Zero guessing: every
// assertion is checked against real state produced by app.js logic.

const fs = require('fs');
const vm = require('vm');

let passes = 0;
let failures = 0;
function assert(condition, msg) {
  if (condition) { passes++; console.log('  ✓', msg); }
  else { failures++; console.log('  ✗', msg); throw new Error('FAIL: ' + msg); }
}
function section(name) { console.log('\n' + name); }

// ---------------- Mock browser environment ----------------
const storage = { clear: () => { Object.keys(storage).forEach((k) => delete storage[k]); } };
const globalObj = typeof globalThis !== 'undefined' ? globalThis : global;

globalObj.localStorage = {
  getItem: (k) => storage[k] || null,
  setItem: (k, v) => { storage[k] = String(v); },
  removeItem: (k) => { delete storage[k]; },
  clear: () => { Object.keys(storage).forEach(k => delete storage[k]); },
};

// Fake element
function fakeEl() {
  const el = {
    textContent: '', value: '', checked: false,
    classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
    addEventListener: () => {}, removeEventListener: () => {},
    setAttribute: () => {}, removeAttribute: () => {},
    style: {},
    innerHTML: '',
    dataset: {},
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild: (c) => c,
    insertAdjacentHTML: () => {},
    focus: () => {}, blur: () => {},
    click: () => {},
    options: [],
    add: (o) => { if (el.options) el.options.push(o); },
  };
  return el;
}
const fakeDoc = {
  getElementById: () => fakeEl(),
  querySelector: () => fakeEl(),
  querySelectorAll: () => [],
  createElement: () => fakeEl(),
  body: { appendChild: () => {} },
  addEventListener: () => {},
};
globalObj.document = fakeDoc;
globalObj.Chart = function () { this.destroy = () => {}; };
globalObj.crypto = { randomUUID: () => 'test-uuid-' + Math.random().toString(36).slice(2) };
globalObj.confirm = () => true;
globalObj.URL = { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} };
globalObj.Blob = function () {};
globalObj.FileReader = function () {
  this.onload = null; this.result = '';
  this.readAsText = (f) => { this.result = f.text || f.content || ''; if (this.onload) this.onload(); };
};
globalObj.File = function (content, name) { this.text = content; this.name = name; this.content = content; };

// ---------------- Load app.js ----------------
const appSrc = fs.readFileSync(__dirname + '/../app.js', 'utf8');
const sandbox = { ...globalObj, window: globalObj, module: {}, exports: {}, require: () => {} };
vm.createContext(sandbox);
vm.runInContext(appSrc, sandbox);

// Expose API
const flowApp = sandbox.flowApp;
assert(!!flowApp, 'app.js exposes flowApp API');

const { totals, budgetStatus, savingsStatus, monthlyTrend, monthTransactions,
  monthKey, prevMonth, nextMonth, addTransaction, removeTransaction,
  upsertBudget, removeBudget, upsertSaving, removeSaving, addSavingAmount,
  resetData, importData, exportData, load, save, renderAll } = flowApp;

// ---------------- SECTION: helpers ----------------
section('1 · Date / month helpers');
assert(monthKey('2026-03-15') === '2026-03', 'monthKey extracts YYYY-MM');
assert(monthKey('2026-12-01') === '2026-12', 'monthKey December');

// ---------------- SECTION: month navigation ----------------
section('2 · Month navigation (wrap-around)');
resetData();
flowApp.setViewMonth('2026-01');
flowApp.prevMonth();
assert(flowApp.getViewMonth() === '2025-12', 'prevMonth Jan -> Dec prev year');
flowApp.nextMonth();
assert(flowApp.getViewMonth() === '2026-01', 'nextMonth back to Jan');
flowApp.setViewMonth('2026-12');
flowApp.nextMonth();
assert(flowApp.getViewMonth() === '2027-01', 'nextMonth Dec -> Jan next year');
flowApp.prevMonth();
assert(flowApp.getViewMonth() === '2026-12', 'prevMonth back to Dec');

flowApp.setViewMonth('2026-03');
const label = flowApp.currentMonthLabel();
assert(label === 'March 2026', 'currentMonthLabel returns March 2026');

// ---------------- SECTION: transactions & totals ----------------
section('3 · Transactions and totals');
resetData();
flowApp.setViewMonth('2026-03');

addTransaction({ type: 'income', amount: 3000, category: 'Salary', note: 'March salary', date: '2026-03-05' });
addTransaction({ type: 'income', amount: 500, category: 'Freelance', note: 'Side gig', date: '2026-03-12' });
addTransaction({ type: 'expense', amount: 120, category: 'Food & Dining', note: 'Groceries', date: '2026-03-03' });
addTransaction({ type: 'expense', amount: 85, category: 'Transport', note: 'Uber', date: '2026-03-04' });
addTransaction({ type: 'expense', amount: 450, category: 'Housing', note: 'Rent', date: '2026-03-01' });

// A transaction in a different month must NOT count
addTransaction({ type: 'income', amount: 99999, category: 'Salary', note: 'Next month', date: '2026-04-01' });

const t = totals();
assert(t.income === 3500, 'income total = 3500 (excludes April)');
assert(t.expense === 655, 'expense total = 655');
assert(t.net === 2845, 'net = 3500 - 655 = 2845');

const mtx = monthTransactions();
assert(mtx.length === 5, 'monthTransactions returns 5 for March');
assert(mtx.every(x => x.date.startsWith('2026-03')), 'all monthTransactions are in March');

removeTransaction(mtx.find(x => x.note === 'Uber').id);
assert(totals().expense === 570, 'after removing Uber, expense = 570');

// ---------------- SECTION: budgets ----------------
section('4 · Budget tracking');
resetData();
flowApp.setViewMonth('2026-03');
upsertBudget({ category: 'Food & Dining', limit: 400 });
upsertBudget({ category: 'Transport', limit: 150 });
addTransaction({ type: 'expense', amount: 250, category: 'Food & Dining', date: '2026-03-03' });
addTransaction({ type: 'expense', amount: 100, category: 'Food & Dining', date: '2026-03-10' });
addTransaction({ type: 'expense', amount: 200, category: 'Transport', date: '2026-03-04' }); // over limit

const b = budgetStatus();
const food = b.find(x => x.category === 'Food & Dining');
const trans = b.find(x => x.category === 'Transport');
assert(food.spent === 350, 'food spent = 350');
assert(food.pct === 88, 'food pct = 88%');
assert(!food.over, 'food not over');
assert(trans.spent === 200, 'transport spent = 200');
assert(trans.pct === 100, 'transport pct capped at 100');
assert(trans.over, 'transport is over budget');
assert(trans.left === -50, 'transport left = -50');

removeBudget(food.id);
assert(budgetStatus().length === 1, 'after removing food, 1 budget remains');

// ---------------- SECTION: savings ----------------
section('5 · Savings goals');
resetData();
upsertSaving({ name: 'Emergency fund', target: 5000, saved: 1500, color: '#10b981' });
upsertSaving({ name: 'Vacation', target: 2000, saved: 2000, color: '#3b82f6' });

const sv = savingsStatus();
const emerg = sv.find(x => x.name === 'Emergency fund');
const vac = sv.find(x => x.name === 'Vacation');
assert(emerg.pct === 30, 'emergency pct = 30%');
assert(emerg.left === 3500, 'emergency left = 3500');
assert(!emerg.reached, 'emergency not reached');
assert(vac.pct === 100, 'vacation pct = 100%');
assert(vac.reached, 'vacation reached');

addSavingAmount(emerg.id, 1000);
const emerg2 = savingsStatus().find(x => x.name === 'Emergency fund');
assert(emerg2.saved === 2500, 'after add, saved = 2500');
assert(emerg2.pct === 50, 'emergency pct now 50%');

removeSaving(vac.id);
assert(savingsStatus().length === 1, 'after removing vacation, 1 goal remains');

// ---------------- SECTION: monthly trend ----------------
section('6 · Monthly trend');
resetData();
flowApp.setViewMonth('2026-06');
addTransaction({ type: 'income', amount: 1000, category: 'Salary', date: '2026-01-10' });
addTransaction({ type: 'expense', amount: 300, category: 'Food', date: '2026-01-11' });
addTransaction({ type: 'income', amount: 2000, category: 'Salary', date: '2026-06-05' });
const trend = monthlyTrend(6);
assert(trend.labels.length === 6, 'trend has 6 labels');
assert(trend.labels[5] === 'Jun', 'last label is Jun');
assert(trend.income[5] === 2000, 'June income = 2000');
assert(trend.income[0] === 1000, 'Jan income = 1000');
assert(trend.expense[0] === 300, 'Jan expense = 300');

// ---------------- SECTION: import / export ----------------
section('7 · Import / Export');
resetData();
flowApp.setViewMonth('2026-03');
addTransaction({ type: 'income', amount: 777, category: 'X', date: '2026-03-01' });
upsertBudget({ category: 'Y', limit: 100 });
const exported = exportData();
const parsed = JSON.parse(exported);
assert(parsed.state.transactions.length === 1, 'export has 1 transaction');
assert(parsed.viewMonth === '2026-03', 'export stores viewMonth');

// fresh state -> import
resetData();
importData(exported);
assert(totals().income === 777, 'import restores income');
assert(flowApp.getViewMonth() === '2026-03', 'import restores viewMonth');
assert(budgetStatus().length === 1, 'import restores budgets');

// invalid import throws
let threw = false;
try { importData('not json'); } catch (e) { threw = true; }
assert(threw, 'importData throws on invalid JSON');

// ---------------- SECTION: persistence ----------------
section('8 · localStorage persistence');
resetData();
storage.clear();
flowApp.setViewMonth('2026-03');
addTransaction({ type: 'expense', amount: 42, category: 'Persist', date: '2026-03-02' });
save();
assert(storage[flowApp.STORAGE_KEY] !== undefined, 'data written to localStorage');

// new "page load": a fresh VM context reads the same mocked localStorage
const sandbox2 = { ...globalObj };
vm.createContext(sandbox2);
vm.runInContext(appSrc, sandbox2);
const app2 = sandbox2.flowApp;
app2.load();
assert(app2.monthTransactions().length === 1, 'load() restores persisted transaction');
assert(app2.monthTransactions()[0].amount === 42, 'restored amount = 42');
assert(app2.getViewMonth() === '2026-03', 'load() restores viewMonth');

// ---------------- SECTION: reset ----------------
section('9 · Reset');
resetData();
assert(totals().income === 0 && totals().expense === 0, 'reset clears totals');
assert(budgetStatus().length === 0, 'reset clears budgets');
assert(savingsStatus().length === 0, 'reset clears savings');

// ---------------- Summary ----------------
console.log('\n========================================');
console.log(`Results: ${passes} passed, ${failures} failed`);
console.log('========================================\n');
process.exit(failures > 0 ? 1 : 0);
