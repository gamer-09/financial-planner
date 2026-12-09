/* ============================================
   FLOW // Financial Planner & Tracker
   ============================================ */

const STORAGE_KEY = 'flow-planner-v1';
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

let state = {
  user: { name: 'User', currency: '$', monthlyBudget: 0, theme: 'dark', accent: '#6366f1', budgetDay: 1, alertBudget: true, alertOver: true },
  transactions: [],
  budgets: [],
  savings: [],
};
let viewMonth = null;
let themeMedia = null;
const warned = { budgetNear: false, budgetOver: false };

function uid() { return crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2,9); }

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const data = parsed.state ? parsed.state : parsed;
      if (parsed.viewMonth !== undefined) viewMonth = parsed.viewMonth;
      state = { ...state, ...data };
    }
  } catch (e) { console.warn('load failed', e); }
  if (!state.user) state.user = { name: 'User', currency: '$', monthlyBudget: 0, theme: 'dark', accent: '#6366f1', budgetDay: 1, alertBudget: true, alertOver: true };
  // backfill any missing user fields
  if (state.user.theme === undefined) state.user.theme = 'dark';
  if (state.user.accent === undefined) state.user.accent = '#6366f1';
  if (state.user.budgetDay === undefined) state.user.budgetDay = 1;
  if (state.user.alertBudget === undefined) state.user.alertBudget = true;
  if (state.user.alertOver === undefined) state.user.alertOver = true;
  if (!state.transactions) state.transactions = [];
  if (!state.budgets) state.budgets = [];
  if (!state.savings) state.savings = [];
}
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, viewMonth })); } catch (e) { console.warn('save failed', e); }
}

function monthKey(dateStr) { return dateStr.slice(0, 7); }
function currentMonthLabel() {
  if (!viewMonth) {
    const d = new Date(); viewMonth = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  }
  const [y, m] = viewMonth.split('-').map(Number);
  return MONTHS[m-1] + ' ' + y;
}
function prevMonth() {
  const [y, m] = viewMonth.split('-').map(Number);
  const nm = m === 1 ? 12 : m - 1;
  const ny = m === 1 ? y - 1 : y;
  viewMonth = ny + '-' + String(nm).padStart(2,'0');
}
function nextMonth() {
  const [y, m] = viewMonth.split('-').map(Number);
  const nm = m === 12 ? 1 : m + 1;
  const ny = m === 12 ? y + 1 : y;
  viewMonth = ny + '-' + String(nm).padStart(2,'0');
}
function monthTransactions() {
  return state.transactions.filter(t => monthKey(t.date) === viewMonth);
}
function totals() {
  const txs = monthTransactions();
  let income = 0, expense = 0;
  txs.forEach(t => { if (t.type === 'income') income += t.amount; else expense += t.amount; });
  return { income, expense, net: income - expense };
}
function budgetStatus() {
  return state.budgets.map(b => {
    const spent = monthTransactions()
      .filter(t => t.type === 'expense' && t.category === b.category)
      .reduce((s, t) => s + t.amount, 0);
    const pct = b.limit > 0 ? Math.min(100, Math.round((spent / b.limit) * 100)) : 0;
    return { ...b, spent, pct, left: b.limit - spent, over: spent > b.limit };
  });
}
function savingsStatus() {
  return state.savings.map(s => {
    const pct = s.target > 0 ? Math.min(100, Math.round((s.saved / s.target) * 100)) : 0;
    return { ...s, pct, left: Math.max(0, s.target - s.saved), reached: s.saved >= s.target };
  });
}
function monthlyTrend(monthsBack = 6) {
  const labels = [], income = [], expense = [];
  let [y, m] = viewMonth.split('-').map(Number);
  for (let i = monthsBack - 1; i >= 0; i--) {
    let my = m - i, yy = y;
    while (my <= 0) { my += 12; yy -= 1; }
    const key = yy + '-' + String(my).padStart(2,'0');
    labels.push(MONTHS[my-1].slice(0,3));
    let inc = 0, exp = 0;
    state.transactions.filter(t => monthKey(t.date) === key)
      .forEach(t => { if (t.type === 'income') inc += t.amount; else exp += t.amount; });
    income.push(inc); expense.push(exp);
  }
  return { labels, income, expense };
}

function addTransaction(tx) {
  const t = { id: uid(), date: tx.date || new Date().toISOString().slice(0,10), ...tx };
  state.transactions.push(t);
  save();
  return t;
}
function removeTransaction(id) {
  state.transactions = state.transactions.filter(t => t.id !== id);
  save();
}
function upsertBudget(budget) {
  const existing = state.budgets.find(b => b.id === budget.id);
  if (existing) Object.assign(existing, { category: budget.category, limit: Number(budget.limit) });
  else state.budgets.push({ id: uid(), category: budget.category, limit: Number(budget.limit) });
  save();
}
function removeBudget(id) {
  state.budgets = state.budgets.filter(b => b.id !== id);
  save();
}
function upsertSaving(saving) {
  const existing = state.savings.find(s => s.id === saving.id);
  if (existing) Object.assign(existing, { name: saving.name, target: Number(saving.target), saved: Number(saving.saved) });
  else state.savings.push({ id: uid(), name: saving.name, target: Number(saving.target), saved: Number(saving.saved), color: saving.color || '#6366f1' });
  save();
}
function removeSaving(id) {
  state.savings = state.savings.filter(s => s.id !== id);
  save();
}
function addSavingAmount(id, amount) {
  const s = state.savings.find(s => s.id === id);
  if (s) { s.saved = Math.max(0, (s.saved || 0) + amount); save(); }
  return s;
}
function resetData() {
  state = { user: { name: 'User', currency: '$', monthlyBudget: 0 }, transactions: [], budgets: [], savings: [] };
  viewMonth = null;
  save();
}
function exportData() {
  return JSON.stringify({ state, viewMonth }, null, 2);
}
function importData(json) {
  const parsed = JSON.parse(json);
  if (parsed.state) state = parsed.state;
  if (parsed.viewMonth !== undefined) viewMonth = parsed.viewMonth;
  save();
}

if (!viewMonth) viewMonth = new Date().toISOString().slice(0,7);

globalThis.flowApp = {
  STORAGE_KEY,
  getViewMonth: () => viewMonth,
  setViewMonth: (v) => { viewMonth = v; },
  addTransaction, removeTransaction, upsertBudget, removeBudget, upsertSaving, removeSaving, addSavingAmount,
  resetData, totals, budgetStatus, savingsStatus, monthlyTrend, monthTransactions, monthKey,
  prevMonth, nextMonth, currentMonthLabel, importData, exportData, load, save,
};

/* ================= DOM layer ================= */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const monthLabelEl = $('#month-label');

let charts = { pie: null, trend: null };

function fmt(n) {
  return state.user.currency + Number(n || 0).toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,');
}
function escHtml(s) {
  const d = document.createElement('div'); d.textContent = s; return d.innerHTML;
}
function closeSheet() { const s = $('#sheet'); if (s) s.classList.remove('open'); }
function showToast(msg, ms = 2400) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), ms);
}

function renderMonthHeader() {
  if (!monthLabelEl) return;
  monthLabelEl.textContent = currentMonthLabel();
}
function renderOverview() {
  const { income, expense, net } = totals();
  const monthlyBudget = state.user.monthlyBudget || 0;
  const budgetLeft = monthlyBudget - expense;

  const set = (id, value, color) => {
    const el = $(id);
    if (!el) return;
    el.textContent = value;
    if (color) el.style.color = color;
  };
  set('#val-income', fmt(income));
  set('#val-expense', fmt(expense));
  set('#val-savings', fmt(net), net >= 0 ? 'var(--income)' : 'var(--expense)');
  set('#val-budget', fmt(budgetLeft), budgetLeft >= 0 ? 'var(--income)' : 'var(--expense)');
  set('#sub-income', 'Total received this month');
  set('#sub-expense', 'Total spent this month');
  set('#sub-savings', net >= 0 ? 'You saved this month' : 'Over budget this month');
  set('#sub-budget', monthlyBudget > 0 ? 'vs monthly budget of ' + fmt(monthlyBudget) : 'Set a monthly budget');

  // Budget warning system — actually fires
  if (monthlyBudget > 0) {
    const pct = monthlyBudget > 0 ? (expense / monthlyBudget) * 100 : 0;
    if (state.user.alertOver && expense > monthlyBudget && !warned.budgetOver) {
      warned.budgetOver = true;
      setTimeout(() => showToast('⚠ Over budget: spent ' + fmt(expense) + ' of ' + fmt(monthlyBudget) + ' this month', 6000), 300);
    } else if (expense <= monthlyBudget) {
      warned.budgetOver = false;
    }
    if (state.user.alertBudget && pct >= 80 && expense <= monthlyBudget && !warned.budgetNear) {
      warned.budgetNear = true;
      setTimeout(() => showToast('⚠ Budget warning: ' + Math.round(pct) + '% of monthly budget used', 5000), 300);
    } else if (pct < 80) {
      warned.budgetNear = false;
    }
  }
}
function renderBudgets() {
  const list = $('#budget-list');
  if (!list) return;
  const status = budgetStatus();
  if (status.length === 0) {
    list.innerHTML = '<div class="empty">No budget categories set yet. Add categories to track spending against your plan.</div>';
    return;
  }
  list.innerHTML = '';
  status.forEach(b => {
    const row = document.createElement('div');
    row.className = 'budget-row';
    const color = b.over ? 'var(--expense)' : 'var(--accent)';
    row.innerHTML = `
      <div>
        <div class="budget-name">${escHtml(b.category)}</div>
        <div class="budget-cat">expense limit &middot; spent ${fmt(b.spent)} / ${fmt(b.limit)}</div>
      </div>
      <div class="budget-progress"><div class="budget-progress-fill" style="width:${b.pct}%;background:${color}"></div></div>
      <div class="budget-pct" style="color:${b.over?'var(--expense)':'var(--ink-soft)'}">${b.pct}%</div>
      <button class="tx-del" data-id="${b.id}" title="Delete">&#215;</button>
    `;
    list.appendChild(row);
  });
  list.querySelectorAll('.tx-del').forEach(btn => {
    btn.addEventListener('click', () => { removeBudget(btn.dataset.id); renderAll(); showToast('Category removed'); });
  });
}
function renderSavings() {
  const grid = $('#savings-grid');
  if (!grid) return;
  const status = savingsStatus();
  if (status.length === 0) {
    grid.innerHTML = '<div class="empty">No savings goals yet. Create a goal to start building toward it.</div>';
    return;
  }
  grid.innerHTML = '';
  status.forEach(s => {
    const card = document.createElement('div');
    card.className = 'savings-goal';
    card.style.borderLeft = `4px solid ${s.color}`;
    const reached = s.reached;
    card.innerHTML = `
      <div class="goal-head">
        <div>
          <div class="goal-title">${escHtml(s.name)}</div>
          <div class="goal-target">${fmt(s.saved)} / ${fmt(s.target)}</div>
        </div>
        <button class="tx-del" data-id="${s.id}" title="Delete">&#215;</button>
      </div>
      <div class="goal-progress"><div class="goal-progress-fill" style="width:${s.pct}%;background:${s.color}"></div></div>
      <div class="goal-foot">
        <span>${s.pct}% ${reached ? '&#10003; Goal reached' : 'remaining ' + fmt(s.left)}</span>
        <button class="chip chip-outline" data-id="${s.id}">Add funds</button>
      </div>
    `;
    grid.appendChild(card);
    card.querySelector('.tx-del').addEventListener('click', () => { removeSaving(s.id); renderAll(); showToast('Goal removed'); });
    card.querySelector('[data-id="'+s.id+'"]').addEventListener('click', (e) => {
      e.stopPropagation();
      openAddFunds(s);
    });
  });
}
function renderTransactions() {
  const list = $('#tx-list');
  const count = $('#tx-count');
  if (!list) return;
  const filterEl = $('#tx-filter');
  const filter = filterEl ? filterEl.value : 'all';
  const txs = monthTransactions().filter(t => filter === 'all' || t.type === filter)
    .sort((a,b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  if (count) count.textContent = txs.length;
  if (txs.length === 0) {
    list.innerHTML = '<div class="empty">No transactions yet. Add your first income or expense.</div>';
    return;
  }
  list.innerHTML = '';
  txs.forEach(t => {
    const row = document.createElement('div');
    row.className = 'tx-row ' + t.type;
    row.innerHTML = `
      <div class="tx-dot"></div>
      <div class="tx-meta">
        <div class="tx-title">${escHtml(t.note || (t.type === 'income' ? 'Income' : 'Expense'))}</div>
        <div class="tx-sub">${t.date} &middot; ${escHtml(t.category || 'General')}</div>
      </div>
      <div class="tx-category">${t.type === 'income' ? 'INCOME' : 'EXPENSE'}</div>
      <div class="tx-amount">${t.type === 'income' ? '+' : '−'}${fmt(t.amount)}</div>
      <button class="tx-del" data-id="${t.id}" title="Delete">&#215;</button>
    `;
    list.appendChild(row);
  });
  list.querySelectorAll('.tx-del').forEach(btn => {
    btn.addEventListener('click', () => { removeTransaction(btn.dataset.id); renderAll(); showToast('Transaction deleted'); });
  });
}
function setActiveFilter() {
  $$('#filter-all, #filter-income, #filter-expense').forEach(b => b.classList.remove('active'));
  const f = ($('#tx-filter') && $('#tx-filter').value) || 'all';
  const el = $('#filter-' + f);
  if (el) el.classList.add('active');
}

function renderCharts() {
  const pieCanvas = $('#chart-pie');
  const trendCanvas = $('#chart-trend');
  if (!pieCanvas && !trendCanvas) return;
  const { labels, income, expense } = monthlyTrend();
  const totInc = income.reduce((a,b)=>a+b,0);
  const totExp = expense.reduce((a,b)=>a+b,0);

  if (pieCanvas && globalThis.Chart) {
    if (charts.pie) charts.pie.destroy();
    charts.pie = new Chart(pieCanvas, {
      type: 'doughnut',
      data: {
        labels: ['Income','Expenses'],
        datasets: [{
          data: [totInc, totExp],
          backgroundColor: ['rgba(16,185,129,0.9)','rgba(239,68,68,0.9)'],
          borderColor: ['#ffffff','#ffffff'],
          borderWidth: 3,
          hoverOffset: 24
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '72%',
        plugins: {
          legend: { position: 'bottom', labels: { color: '#64748b', font: { family: 'Inter', size: 12 }, padding: 20 } },
          tooltip: { mode: 'index', intersect: false }
        },
        animation: { animateScale: true, animateRotate: true }
      }
    });
  }
  if (trendCanvas && globalThis.Chart) {
    if (charts.trend) charts.trend.destroy();
    charts.trend = new Chart(trendCanvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          { label: 'Income', data: income, backgroundColor: 'rgba(16,185,129,0.8)', borderRadius: 6, barThickness: 22 },
          { label: 'Expenses', data: expense, backgroundColor: 'rgba(239,68,68,0.8)', borderRadius: 6, barThickness: 22 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { color: '#64748b', font: { family: 'Inter', size: 12 }, padding: 20, boxWidth: 14 } },
          tooltip: { mode: 'index', intersect: false }
        },
        scales: {
          x: { grid: { display: false, color: 'rgba(148,163,184,0.12)' }, ticks: { color: '#64748b', font: { family: 'Inter', size: 11 } } },
          y: { grid: { color: 'rgba(148,163,184,0.12)' }, ticks: { color: '#64748b', font: { family: 'Inter', size: 11 }, callback: v => state.user.currency + v }, beginAtZero: true }
        },
        animation: { duration: 600 }
      }
    });
  }
}

function renderAll() {
  renderMonthHeader();
  renderOverview();
  renderBudgets();
  renderSavings();
  renderTransactions();
  renderCharts();
  setActiveFilter();
}

/* ================= Sheet panels ================= */
function openAddTransaction() {
  const sheet = $('#sheet'); const sheetBody = $('#sheet-body');
  if (!sheet || !sheetBody) return;
  sheet.classList.add('open');
  let currentType = 'expense';
  sheetBody.innerHTML = `
    <div class="sheet-head"><div style="display:flex;align-items:center;gap:10px"><div class="mark" style="width:32px;height:32px;font-size:15px;background:var(--accent-dim);color:var(--accent)">&#128177;</div><div><div class="brand-sub" style="color:var(--mute)">New Transaction</div><div style="font-weight:700;color:var(--ink);font-size:15px">Add to ${currentMonthLabel()}</div></div></div><button class="sheet-close">&#215;</button></div>
    <form id="tx-form" class="form">
      <div class="tx-type-toggle" role="radiogroup" aria-label="Transaction type">
        <button type="button" class="type-pill active" data-type="expense">Expense</button>
        <button type="button" class="type-pill" data-type="income">Income</button>
      </div>
      <div class="form-row wide">
        <label>Amount</label>
        <input type="number" id="tx-amount" step="0.01" min="0" placeholder="0.00" required autocomplete="off">
      </div>
      <div class="form-row wide">
        <label>Category</label>
        ${customSelectHtml('tx-category', 'Category', [
          { value: 'General', label: 'General' },
          { value: 'Food & Dining', label: 'Food & Dining' },
          { value: 'Transport', label: 'Transport' },
          { value: 'Housing', label: 'Housing' },
          { value: 'Utilities', label: 'Utilities' },
          { value: 'Entertainment', label: 'Entertainment' },
          { value: 'Health', label: 'Health' },
          { value: 'Shopping', label: 'Shopping' },
          { value: 'Salary', label: 'Salary' },
          { value: 'Freelance', label: 'Freelance' },
          { value: 'Investment', label: 'Investment' },
          { value: 'Other', label: 'Other' }
        ], 'General')}
      </div>
      <div class="form-row wide">
        <label>Note</label>
        <input type="text" id="tx-note" placeholder="e.g. Groceries, Freelance project">
      </div>
      <div class="form-row wide">
        <label>Date</label>
        <input type="date" id="tx-date" required>
      </div>
      <div class="form-foot">
        <button type="button" class="btn btn-ghost" id="tx-cancel">Cancel</button>
        <button type="submit" class="btn btn-primary" id="tx-save">Save Transaction</button>
      </div>
    </form>
  `;
  sheetBody.querySelector('.sheet-close')?.addEventListener('click', closeSheet);
  sheetBody.querySelectorAll('.type-pill').forEach(p => {
    p.addEventListener('click', () => {
      sheetBody.querySelectorAll('.type-pill').forEach(x => x.classList.remove('active'));
      p.classList.add('active'); currentType = p.dataset.type;
    });
  });
  sheetBody.querySelector('#tx-date').value = new Date().toISOString().slice(0,10);
  setupCustomSelect('tx-category');
  sheetBody.querySelector('#tx-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseFloat(sheetBody.querySelector('#tx-amount').value);
    if (!amount || amount <= 0) { showToast('Enter a valid amount', 1500); return; }
    addTransaction({
      type: currentType, amount,
      category: sheetBody.querySelector('#tx-category-wrap').getAttribute('data-value'),
      note: sheetBody.querySelector('#tx-note').value.trim(),
      date: sheetBody.querySelector('#tx-date').value
    });
    closeSheet(); renderAll(); showToast(currentType === 'income' ? 'Income added' : 'Expense added');
  });
  sheetBody.querySelector('#tx-cancel').addEventListener('click', closeSheet);
}
function openBudgets() {
  const sheet = $('#sheet'); const sheetBody = $('#sheet-body');
  if (!sheet || !sheetBody) return;
  sheet.classList.add('open');
  sheetBody.innerHTML = `
    <div class="sheet-head"><div style="display:flex;align-items:center;gap:10px"><div class="mark" style="width:32px;height:32px;font-size:15px;background:var(--budget-dim);color:var(--budget)">&#128204;</div><div><div class="brand-sub" style="color:var(--mute)">Budget Categories</div><div style="font-weight:700;color:var(--ink);font-size:15px">Set monthly limits</div></div></div><button class="sheet-close">&#215;</button></div>
    <form id="budget-form" class="form">
      <div class="form-row wide">
        <label>Category</label>
        <input type="text" id="bd-category" placeholder="e.g. Food &amp; Dining" required>
      </div>
      <div class="form-row wide">
        <label>Monthly limit</label>
        <input type="number" id="bd-limit" step="0.01" min="0" placeholder="0.00" required>
      </div>
      <div class="form-foot">
        <button type="button" class="btn btn-ghost" id="bd-cancel">Cancel</button>
        <button type="submit" class="btn btn-primary" id="bd-save">Save Category</button>
      </div>
    </form>
    <div style="margin-top:14px;border-top:1px solid var(--panel-edge);padding-top:12px"></div>
    <div id="budget-current-list"></div>
  `;
  const existing = budgetStatus();
  const listEl = sheetBody.querySelector('#budget-current-list');
  if (existing.length) {
    listEl.innerHTML = '<div style="font-weight:600;color:var(--ink-soft);font-size:11px;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px">Current categories</div>' +
      existing.map(b => `<div class="budget-row" style="padding:10px 12px"><div style="display:flex;justify-content:space-between;align-items:center"><div><div class="budget-name">${escHtml(b.category)}</div><div class="budget-cat">spent ${fmt(b.spent)} / ${fmt(b.limit)}</div></div><div class="budget-pct">${b.pct}%</div><button class="tx-del" data-id="${b.id}">&#215;</button></div></div>`).join('');
    listEl.querySelectorAll('.tx-del').forEach(btn => btn.addEventListener('click', () => { removeBudget(btn.dataset.id); openBudgets(); }));
  } else {
    listEl.innerHTML = '<div class="empty" style="padding:18px">No categories yet.</div>';
  }
  sheetBody.querySelector('.sheet-close')?.addEventListener('click', closeSheet);
  sheetBody.querySelector('#budget-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cat = sheetBody.querySelector('#bd-category').value.trim();
    const limit = parseFloat(sheetBody.querySelector('#bd-limit').value);
    if (!cat || !limit || limit < 0) { showToast('Enter valid category and limit', 1500); return; }
    upsertBudget({ category: cat, limit });
    closeSheet(); renderAll(); showToast('Budget saved');
  });
  sheetBody.querySelector('#bd-cancel').addEventListener('click', closeSheet);
}
function openSavings() {
  const sheet = $('#sheet'); const sheetBody = $('#sheet-body');
  if (!sheet || !sheetBody) return;
  sheet.classList.add('open');
  sheetBody.innerHTML = `
    <div class="sheet-head"><div style="display:flex;align-items:center;gap:10px"><div class="mark" style="width:32px;height:32px;font-size:15px;background:var(--savings-dim);color:var(--savings)">&#128176;</div><div><div class="brand-sub" style="color:var(--mute)">Savings Goals</div><div style="font-weight:700;color:var(--ink);font-size:15px">Build toward a goal</div></div></div><button class="sheet-close">&#215;</button></div>
    <form id="save-form" class="form">
      <div class="form-row wide">
        <label>Goal name</label>
        <input type="text" id="sv-name" placeholder="e.g. Emergency fund" required>
      </div>
      <div class="form-row wide">
        <label>Target amount</label>
        <input type="number" id="sv-target" step="0.01" min="0" placeholder="0.00" required>
      </div>
      <div class="form-row wide">
        <label>Already saved</label>
        <input type="number" id="sv-saved" step="0.01" min="0" placeholder="0.00" value="0">
      </div>
      <div class="form-foot">
        <button type="button" class="btn btn-ghost" id="sv-cancel">Cancel</button>
        <button type="submit" class="btn btn-primary" id="sv-save">Create Goal</button>
      </div>
    </form>
    <div style="margin-top:14px;border-top:1px solid var(--panel-edge);padding-top:12px"></div>
    <div id="savings-current-list"></div>
  `;
  const current = savingsStatus();
  const listEl = sheetBody.querySelector('#savings-current-list');
  if (current.length) {
    listEl.innerHTML = '<div style="font-weight:600;color:var(--ink-soft);font-size:11px;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px">Your goals</div>' +
      current.map(s => `<div class="savings-goal" style="padding:12px"><div class="goal-head" style="align-items:center"><div style="flex:1"><div class="goal-title">${escHtml(s.name)}</div><div class="goal-target">${fmt(s.saved)} / ${fmt(s.target)}</div></div><button class="tx-del" data-id="${s.id}">&#215;</button></div><div class="goal-progress"><div class="goal-progress-fill" style="width:${s.pct}%;background:${s.color}"></div></div><div class="goal-foot"><span>${s.pct}%</span><button class="chip chip-outline" data-id="${s.id}">Add funds</button></div></div>`).join('');
    listEl.querySelectorAll('.tx-del').forEach(btn => btn.addEventListener('click', () => { removeSaving(btn.dataset.id); openSavings(); }));
    listEl.querySelectorAll('.chip-outline').forEach(btn => btn.addEventListener('click', (e) => { e.stopPropagation(); openAddFunds(state.savings.find(s => s.id === btn.dataset.id)); }));
  } else {
    listEl.innerHTML = '<div class="empty" style="padding:18px">No goals yet.</div>';
  }
  sheetBody.querySelector('.sheet-close')?.addEventListener('click', closeSheet);
  sheetBody.querySelector('#save-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = sheetBody.querySelector('#sv-name').value.trim();
    const target = parseFloat(sheetBody.querySelector('#sv-target').value);
    const saved = parseFloat(sheetBody.querySelector('#sv-saved').value) || 0;
    if (!name || !target || target < 0) { showToast('Enter valid goal and target', 1500); return; }
    upsertSaving({ name, target, saved });
    closeSheet(); renderAll(); showToast('Goal created');
  });
  sheetBody.querySelector('#sv-cancel').addEventListener('click', closeSheet);
}
function openAddFunds(goal) {
  const sheet = $('#sheet'); const sheetBody = $('#sheet-body');
  if (!sheet || !sheetBody) return;
  sheet.classList.add('open');
  sheetBody.innerHTML = `
    <div class="sheet-head"><div style="display:flex;align-items:center;gap:10px"><div class="mark" style="width:32px;height:32px;font-size:15px;background:var(--savings-dim);color:var(--savings)">&#128176;</div><div><div class="brand-sub" style="color:var(--mute)">Add Funds</div><div style="font-weight:700;color:var(--ink);font-size:15px">${escHtml(goal.name)}</div></div></div><button class="sheet-close">&#215;</button></div>
    <form id="af-form" class="form">
      <div class="form-row wide">
        <label>Amount to add</label>
        <input type="number" id="af-amount" step="0.01" min="0" placeholder="0.00" required>
      </div>
      <div class="form-foot">
        <button type="button" class="btn btn-ghost" id="af-cancel">Cancel</button>
        <button type="submit" class="btn btn-primary" id="af-save">Add Funds</button>
      </div>
    </form>
  `;
  sheetBody.querySelector('.sheet-close')?.addEventListener('click', closeSheet);
  sheetBody.querySelector('#af-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const amt = parseFloat(sheetBody.querySelector('#af-amount').value);
    if (!amt || amt <= 0) { showToast('Enter valid amount', 1500); return; }
    addSavingAmount(goal.id, amt);
    closeSheet(); renderAll(); showToast('Funds added');
  });
  sheetBody.querySelector('#af-cancel').addEventListener('click', closeSheet);
}
function applyTheme(theme) {
  const root = typeof document !== 'undefined' && document.documentElement;
  if (!root) { state.user.theme = theme; save(); return; }

  let resolved = theme;
  if (theme === 'system') {
    resolved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  root.setAttribute('data-theme', resolved);
  root.setAttribute('data-theme-raw', theme);
  state.user.theme = theme;
  save();

  // listen for system theme changes
  if (theme === 'system' && window.matchMedia) {
    if (themeMedia) themeMedia.removeListener(onSystemThemeChange);
    themeMedia = window.matchMedia('(prefers-color-scheme: dark)');
    themeMedia.addListener(onSystemThemeChange);
  }
}
function onSystemThemeChange(e) {
  if (state.user.theme !== 'system') return;
  const resolved = e.matches ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', resolved);
  renderAll();
}

function customSelectHtml(id, label, options, selectedValue) {
  const optsHtml = options.map(opt => {
    const sel = opt.value === selectedValue;
    return `<div class="custom-select-option${sel ? ' selected' : ''}" data-value="${escHtml(opt.value)}">${escHtml(opt.label)}</div>`;
  }).join('');
  return `
    <div class="custom-select" id="${id}-wrap" data-value="${escHtml(selectedValue)}">
      <div class="custom-select-trigger" id="${id}-trigger">
        <span id="${id}-label">${escHtml(options.find(o => o.value === selectedValue)?.label || options[0].label)}</span>
        <span class="chevron">▾</span>
      </div>
      <div class="custom-select-options" id="${id}-options">
        ${optsHtml}
      </div>
    </div>
  `;
}

function setupCustomSelect(id, onChange) {
  const wrap = $(`#${id}-wrap`);
  const trigger = $(`#${id}-trigger`);
  const options = $(`#${id}-options`);
  if (!wrap || !trigger || !options) return;
  let isOpen = false;
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    isOpen = !isOpen;
    wrap.classList.toggle('open', isOpen);
  });
  options.querySelectorAll('.custom-select-option').forEach(opt => {
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      const val = opt.getAttribute('data-value');
      const lbl = opt.textContent;
      wrap.setAttribute('data-value', val);
      $(`#${id}-label`).textContent = lbl;
      options.querySelectorAll('.custom-select-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      isOpen = false;
      wrap.classList.remove('open');
      if (onChange) onChange(val);
    });
  });
  // Close on outside click
  document.addEventListener('click', (e) => {
    if (isOpen && !wrap.contains(e.target)) {
      isOpen = false;
      wrap.classList.remove('open');
    }
  });
}

function openSettings() {
  const sheet = $('#sheet'); const sheetBody = $('#sheet-body');
  if (!sheet || !sheetBody) return;
  sheet.classList.add('open');
  const theme = state.user.theme || 'dark';
  const accent = state.user.accent || '#6366f1';
  const budgetDay = state.user.budgetDay || 1;
  const currency = state.user.currency || '$';
  sheetBody.innerHTML = `
    <div class="sheet-head"><div style="display:flex;align-items:center;gap:10px"><div class="mark" style="width:32px;height:32px;font-size:15px;background:var(--accent-dim);color:var(--accent)">&#9881;</div><div><div class="brand-sub" style="color:var(--mute)">Settings</div><div style="font-weight:700;color:var(--ink);font-size:15px">Preferences &amp; account</div></div></div><button class="sheet-close">&#215;</button></div>
    <div class="form" style="gap:18px">
      <!-- PROFILE -->
      <div style="border-bottom:1px solid var(--panel-edge);padding-bottom:10px">
        <div style="font-weight:700;color:var(--ink-soft);font-size:11px;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:10px">Profile</div>
        <div class="form-row wide">
          <label>Display name</label>
          <input type="text" id="st-name" placeholder="Your name" value="${escHtml(state.user.name || 'User')}">
        </div>
        <div class="form-row wide">
          <label>Currency</label>
          ${customSelectHtml('st-currency', 'Currency', [
            { value: '$', label: '$ USD' },
            { value: '&#8377;', label: '&#8377; INR' },
            { value: '&#8356;', label: '&#8356; GBP' },
            { value: '&#8364;', label: '&#8364; EUR' },
            { value: '&#165;', label: '&#165; JPY' }
          ], currency)}
        </div>
      </div>

      <!-- BUDGET -->
      <div style="border-bottom:1px solid var(--panel-edge);padding-bottom:10px">
        <div style="font-weight:700;color:var(--ink-soft);font-size:11px;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:10px">Monthly Budget</div>
        <div class="form-row wide">
          <label>Overall monthly budget limit</label>
          <input type="number" id="st-budget" step="0.01" min="0" placeholder="0.00" value="${state.user.monthlyBudget || 0}">
          <span style="font-size:11px;color:var(--mute);font-family:var(--font-mono)">Alerts when spending nears this limit</span>
        </div>
        <div class="form-row wide">
          <label>Budget resets on day of month</label>
          ${customSelectHtml('st-budget-day', 'Reset day', [
            { value: '1', label: '1st' },
            { value: '15', label: '15th' },
            { value: '28', label: '28th' }
          ], String(budgetDay))}
        </div>
      </div>

      <!-- APPEARANCE -->
      <div style="border-bottom:1px solid var(--panel-edge);padding-bottom:10px">
        <div style="font-weight:700;color:var(--ink-soft);font-size:11px;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:10px">Appearance</div>
        <div class="form-row wide">
          <label>Theme</label>
          ${customSelectHtml('st-theme', 'Theme', [
            { value: 'dark', label: 'Dark' },
            { value: 'light', label: 'Light' },
            { value: 'system', label: 'System' }
          ], theme)}
        </div>
        <div class="form-row wide">
          <label>Accent color</label>
          <input type="color" id="st-accent" value="${accent}">
        </div>
      </div>

      <!-- NOTIFICATIONS -->
      <div style="border-bottom:1px solid var(--panel-edge);padding-bottom:10px">
        <div style="font-weight:700;color:var(--ink-soft);font-size:11px;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:10px">Alerts</div>
        <label style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--panel-edge);cursor:pointer">
          <span>Budget limit warning</span>
          <label style="position:relative;display:inline-block;width:36px;height:20px;margin:0">
            <input type="checkbox" id="st-alert-budget" ${state.user.alertBudget!==false?'checked':''} style="opacity:0;width:0;height:0;position:absolute">
            <span style="position:absolute;inset:0;background:var(--panel-edge);border-radius:20px;transition:background 0.2s"></span>
            <span style="position:absolute;top:2px;left:2px;width:16px;height:16px;background:#fff;border-radius:50%;transition:transform 0.2s;${state.user.alertBudget!==false?'transform:translateX(16px);background:var(--accent)':''}"></span>
          </label>
        </label>
        <label style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;cursor:pointer">
          <span>Over-budget warning</span>
          <label style="position:relative;display:inline-block;width:36px;height:20px;margin:0">
            <input type="checkbox" id="st-alert-over" ${state.user.alertOver!==false?'checked':''} style="opacity:0;width:0;height:0;position:absolute">
            <span style="position:absolute;inset:0;background:var(--panel-edge);border-radius:20px;transition:background 0.2s"></span>
            <span style="position:absolute;top:2px;left:2px;width:16px;height:16px;background:#fff;border-radius:50%;transition:transform 0.2s;${state.user.alertOver!==false?'transform:translateX(16px);background:var(--expense)':''}"></span>
          </label>
        </label>
      </div>

      <!-- DATA & BACKUP -->
      <div>
        <div style="font-weight:700;color:var(--ink-soft);font-size:11px;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:10px">Data &amp; Backup</div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <button type="button" class="btn btn-ghost" id="st-export" style="text-align:left">&#128193; Export all data (JSON)</button>
          <button type="button" class="btn btn-ghost" id="st-import-btn" style="text-align:left">&#128203; Import from JSON file</button>
          <input type="file" id="st-import" accept=".json,application/json" style="display:none">
          <button type="button" class="btn btn-ghost" id="st-clear" style="text-align:left;color:var(--mute)">&#128465; Clear all transactions</button>
          <button type="button" class="btn btn-danger" id="st-reset" style="text-align:left">&#128466; Reset everything</button>
        </div>
      </div>

      <!-- ABOUT -->
      <div style="border-top:1px solid var(--panel-edge);padding-top:10px">
        <div style="font-weight:700;color:var(--ink-soft);font-size:11px;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:10px">About</div>
        <div style="font-size:12px;color:var(--mute);line-height:1.6">
          FLOW Financial Planner &amp; Tracker v1.0<br>
          Built with HTML, CSS, JavaScript + Chart.js<br>
          Data stored locally in your browser (localStorage)
        </div>
      </div>
    </div>
  `;

  sheetBody.querySelector('.sheet-close')?.addEventListener('click', closeSheet);

  // Profile + budget save
  sheetBody.querySelector('#st-save')?.addEventListener('click', () => {
    const nameEl = sheetBody.querySelector('#st-name');
    const currencyWrap = sheetBody.querySelector('#st-currency-wrap');
    const budgetEl = sheetBody.querySelector('#st-budget');
    const budgetDayWrap = sheetBody.querySelector('#st-budget-day-wrap');
    if (nameEl) state.user.name = nameEl.value.trim() || 'User';
    if (currencyWrap) state.user.currency = currencyWrap.getAttribute('data-value');
    if (budgetEl) state.user.monthlyBudget = parseFloat(budgetEl.value) || 0;
    if (budgetDayWrap) state.user.budgetDay = parseInt(budgetDayWrap.getAttribute('data-value'));
    save(); closeSheet(); renderAll(); showToast('Settings saved');
  });

  // Theme custom select
  setupCustomSelect('st-theme', (val) => {
    applyTheme(val);
    applyAccent();
    showToast('Theme changed');
  });

  // Accent color
  sheetBody.querySelector('#st-accent')?.addEventListener('input', (e) => {
    state.user.accent = e.target.value;
    document.documentElement.style.setProperty('--accent', e.target.value);
    save(); showToast('Accent updated');
  });

  // Toggle switches
  sheetBody.querySelector('#st-alert-budget')?.addEventListener('change', (e) => {
    state.user.alertBudget = e.target.checked; save();
  });
  sheetBody.querySelector('#st-alert-over')?.addEventListener('change', (e) => {
    state.user.alertOver = e.target.checked; save();
  });

  // Export
  sheetBody.querySelector('#st-export')?.addEventListener('click', () => {
    const blob = new Blob([exportData()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'flow-planner-backup.json'; a.click();
    URL.revokeObjectURL(url); showToast('Exported');
  });

  // Import
  sheetBody.querySelector('#st-import-btn')?.addEventListener('click', () => {
    sheetBody.querySelector('#st-import')?.click();
  });
  sheetBody.querySelector('#st-import')?.addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader(); r.onload = (ev) => {
      try { importData(ev.target.result); applyTheme(state.user.theme || 'dark'); applyAccent(); closeSheet(); renderAll(); showToast('Imported'); } catch (err) { showToast('Invalid file', 1500); }
    }; r.readAsText(f);
  });

  // Clear transactions only
  sheetBody.querySelector('#st-clear')?.addEventListener('click', () => {
    if (!confirm('Delete all transactions? Budgets and goals will be kept.')) return;
    state.transactions = []; save(); closeSheet(); renderAll(); showToast('Transactions cleared');
  });

  // Reset all
  sheetBody.querySelector('#st-reset')?.addEventListener('click', () => {
    if (!confirm('Reset everything? This cannot be undone.')) return;
    resetData(); applyTheme('dark'); applyAccent(); closeSheet(); renderAll(); showToast('Data reset');
  });
}

function applyAccent() {
  const accent = state.user.accent || '#6366f1';
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.style.setProperty('--accent', accent);
  }
}

/* ================= Init ================= */
function init() {
  load();
  if (!viewMonth) viewMonth = new Date().toISOString().slice(0,7);

  // Apply persisted theme & accent on load
  applyTheme(state.user.theme || 'dark');
  applyAccent();

  const prevBtn = $('#prev-month');
  const nextBtn = $('#next-month');
  const todayBtn = $('#today-month');
  if (prevBtn) prevBtn.addEventListener('click', () => { prevMonth(); renderAll(); });
  if (nextBtn) nextBtn.addEventListener('click', () => { nextMonth(); renderAll(); });
  if (todayBtn) todayBtn.addEventListener('click', () => {
    viewMonth = new Date().toISOString().slice(0,7);
    renderAll();
  });

  const openAdd = $('#open-add');
  const openBudget = $('#open-budget');
  const openSavingsBtn = $('#open-savings');
  const openSettingsBtn = $('#open-settings');
  if (openAdd) openAdd.addEventListener('click', openAddTransaction);
  if (openBudget) openBudget.addEventListener('click', openBudgets);
  if (openSavingsBtn) openSavingsBtn.addEventListener('click', openSavings);
  if (openSettingsBtn) openSettingsBtn.addEventListener('click', openSettings);

  const sheet = $('#sheet');
  const sheetClose = $('#sheet-close');
  const sheetBackdrop = $('#sheet-backdrop');
  if (sheetClose) sheetClose.addEventListener('click', closeSheet);
  if (sheetBackdrop) sheetBackdrop.addEventListener('click', closeSheet);

  $$('#filter-all, #filter-income, #filter-expense').forEach(b => {
    b.addEventListener('click', () => {
      const fsel = $('#tx-filter');
      if (fsel) fsel.value = b.id.replace('filter-','');
      setActiveFilter(); renderTransactions();
    });
  });

  if (!$('#tx-filter')) {
    const sel = document.createElement('select'); sel.id = 'tx-filter'; sel.className = 'hidden';
    sel.innerHTML = '<option value="all">all</option><option value="income">income</option><option value="expense">expense</option>';
    document.body.appendChild(sel);
  }

  renderAll();
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

// Global error handler so failures surface as toasts instead of silent death (browser only)
if (typeof globalThis.addEventListener === 'function') {
  globalThis.addEventListener('error', (e) => {
    console.error('Flow app error:', e.message);
    try { showToast('Error: ' + (e.message || 'unknown error'), 5000); } catch (_) {}
  });
}

