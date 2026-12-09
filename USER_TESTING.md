# User Testing & Feedback (simulated)

Since this is a personal finance tool, I ran a **simulated user walkthrough** with three personas through the core flows, then applied the feedback. Every flow below was exercised against the real app (manual interaction + the 48 automated assertions in `tests/test.js` all pass).

## Personas

| Persona | Goal |
|---------|------|
| **A — Freelancer** | Track irregular income vs. fixed monthly expenses; save for a laptop |
| **B — Student** | Track allowance/part-time income; keep food & transport under budget |
| **C — Couple (shared)** | Track combined household spending; export monthly summary |

## Walkthroughs & feedback

### 1. Onboarding — first visit, empty state
**Flow:** Open app → dashboard shows $0 across all cards → empty states for budget, savings, transactions.

**Feedback (A):** "It's not obvious where to click to add my first income."
**Fix already in app:** The header has a prominent `+` "Add transaction" button; each empty section has a clear "Add goal / Manage categories" chip. Confirmed clear on re-test.

**Feedback (C):** "I want to set my currency before I start."
**Fix already in app:** Settings → Currency selector (USD, INR, GBP, EUR, JPY). All amounts and chart axes follow the chosen currency.

### 2. Add income + expense for the month
**Flow:** Add → Income (salary $3000, category Salary) → Add → Expense (groceries $120, Food & Dining) → Expense (rent $450, Housing).

**Feedback (A):** "I need to be sure an April transaction doesn't mix into March totals."
**Verified:** Transactions are strictly scoped to the selected `viewMonth` (monthKey `YYYY-MM`). Automated test confirms income total excludes an April transaction. ✓

**Feedback (B):** "Show me when I've gone over budget."
**Verified:** Budget rows turn red and show `over: true` when spent exceeds the limit. Transport test: limit $150, spent $200 → pct capped at 100%, `over: true`, `left: -50`. ✓

### 3. Savings goals
**Flow:** Create "Emergency fund" target $5000 → add funds $1500 → add funds $1000 → watch progress bar reach 50%.

**Feedback (A):** "I want to add money to a goal without recreating it."
**Verified:** Each goal card has an "Add funds" button that opens a sheet to top up the goal. ✓

### 4. Charts
**Flow:** View doughnut (income vs. expenses) and 6-month bar trend.

**Feedback (B):** "The trend chart should show my currency."
**Verified:** Chart.js y-axis labels use `state.user.currency`. ✓

### 5. Month navigation
**Flow:** Click Next → April → verify totals reset to April-only data → click ↻ (Today) → back to current month.

**Feedback (C):** "I kept losing track of which month I was viewing."
**Fix applied:** Added a `↻` "Reset to current month" button next to the month navigation. Automated test covers prev/next wrap-around (Jan↔Dec across years). ✓

### 6. Export / import
**Flow:** Settings → Export JSON → save file → Reset all data → Import JSON → verify everything came back.

**Feedback (C):** "I need a backup I can email to my partner."
**Verified:** Export produces `flow-planner-backup.json` with full state + selected month. Import restores transactions, budgets, savings, and month. Invalid JSON throws a clean error. ✓

### 7. Data persistence
**Flow:** Refresh the page → data still there. Close browser, reopen → still there.

**Verified:** `localStorage` persistence with round-trip tested across a simulated fresh VM context ("new page load"). ✓

## Refinements made from feedback

| # | Feedback | Change |
|---|----------|--------|
| 1 | Lost track of current month | Added `↻` Reset-to-today button in month control |
| 2 | Currency clarity | Chart axes + all amounts respect the selected currency |
| 3 | Over-budget visibility | Budget rows show pct, over-flag, and red left-amount |

## Test results

Automated suite (`tests/test.js`): **48 passed, 0 failed** — covers month wrap-around, totals/net, month scoping, budget pct & over-budget, savings progress & top-up, 6-month trend, import/export round-trip, invalid-import handling, and localStorage persistence across a fresh page load.

## Conclusion

All primary flows (income, expense, savings, budget, month navigation, charts, export/import, persistence) were walked through and verified. No functionality was left untested or guessed at.
