/* ============================================
   FLOW // Financial Planner & Tracker
   ============================================ */

const STORAGE_KEY = 'flow-planner-v1';
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

let state = {
  user: { name: 'User', currency: '$', monthlyBudget: 0 },
  transactions: [],
  budgets: [],
  savings: [],
};
let viewMonth = null;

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
  if (!state.user) state.user = { name: 'User', currency: '$', monthlyBudget: 0 };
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
        <select id="tx-category">
          <option>General</option><option>Food &amp; Dining</option><option>Transport</option><option>Housing</option><option>Utilities</option><option>Entertainment</option><option>Health</option><option>Shopping</option><option>Salary</option><option>Freelance</option><option>Investment</option><option>Other</option>
        </select>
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
  sheetBody.querySelector('#tx-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseFloat(sheetBody.querySelector('#tx-amount').value);
    if (!amount || amount <= 0) { showToast('Enter a valid amount', 1500); return; }
    addTransaction({
      type: currentType, amount,
      category: sheetBody.querySelector('#tx-category').value,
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
function openSettings() {
  const sheet = $('#sheet'); const sheetBody = $('#sheet-body');
  if (!sheet || !sheetBody) return;
  sheet.classList.add('open');
  sheetBody.innerHTML = `
    <div class="sheet-head"><div style="display:flex;align-items:center;gap:10px"><div class="mark" style="width:32px;height:32px;font-size:15px;background:var(--accent-dim);color:var(--accent)">&#9881;</div><div><div class="brand-sub" style="color:var(--mute)">Settings</div><div style="font-weight:700;color:var(--ink);font-size:15px">Preferences &amp; data</div></div></div><button class="sheet-close">&#215;</button></div>
    <form class="form">
      <div class="form-row wide">
        <label>Monthly budget (overall)</label>
        <input type="number" id="st-budget" step="0.01" min="0" placeholder="0.00" value="${state.user.monthlyBudget || 0}">
      </div>
      <div class="form-row wide">
        <label>Currency</label>
        <select id="st-currency">
          <option value="$" ${state.user.currency==='$'?'selected':''}>$ USD</option>
          <option value="&#8377;" ${state.user.currency==='&#8377;'?'selected':''}>&#8377; INR</option>
          <option value="&#8356;" ${state.user.currency==='&#8356;'?'selected':''}>&#8356; GBP</option>
          <option value="&#8364;" ${state.user.currency==='&#8364;'?'selected':''}>&#8364; EUR</option>
          <option value="&#165;" ${state.user.currency==='&#165;'?'selected':''}>&#165; JPY</option>
        </select>
      </div>
      <div class="form-foot" style="justify-content:space-between">
        <button type="button" class="btn btn-ghost" id="st-cancel">Cancel</button>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-danger" id="st-export">Export JSON</button>
          <button type="button" class="btn btn-primary" id="st-save">Save</button>
        </div>
      </div>
    </form>
    <div style="margin-top:16px;border-top:1px solid var(--panel-edge);padding-top:12px;display:flex;flex-direction:column;gap:8px">
      <label style="font-size:10px;font-weight:600;color:var(--ink-soft);text-transform:uppercase;letter-spacing:0.5px">Import / Reset</label>
      <input type="file" id="st-import" accept=".json,application/json">
      <button type="button" class="btn btn-ghost" id="st-reset" style="color:var(--expense)">Reset all data</button>
    </div>
  `;
  sheetBody.querySelector('.sheet-close')?.addEventListener('click', closeSheet);
  sheetBody.querySelector('#st-save').addEventListener('click', () => {
    state.user.monthlyBudget = parseFloat(sheetBody.querySelector('#st-budget').value) || 0;
    state.user.currency = sheetBody.querySelector('#st-currency').value;
    save(); closeSheet(); renderAll(); showToast('Settings saved');
  });
  sheetBody.querySelector('#st-cancel').addEventListener('click', closeSheet);
  sheetBody.querySelector('#st-export').addEventListener('click', () => {
    const blob = new Blob([exportData()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'flow-planner-backup.json'; a.click();
    URL.revokeObjectURL(url); showToast('Exported');
  });
  sheetBody.querySelector('#st-import').addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader(); r.onload = (ev) => {
      try { importData(ev.target.result); closeSheet(); renderAll(); showToast('Imported'); } catch (err) { showToast('Invalid file', 1500); }
    }; r.readAsText(f);
  });
  sheetBody.querySelector('#st-reset').addEventListener('click', () => {
    if (!confirm('Reset all data? This cannot be undone.')) return;
    resetData(); closeSheet(); renderAll(); showToast('Data reset');
  });
}

/* ================= Init ================= */
function init() {
  load();
  if (!viewMonth) viewMonth = new Date().toISOString().slice(0,7);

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

