# FLOW // Financial Planner & Tracker

A modern, single-page financial planner that tracks your money **from the beginning of the month to the end of it**. Built with income, expenditure, savings, and budget tracking — plus charts, export/import, and local data persistence.

**Demo:** https://gamer-09.github.io/financial-planner/ *(enable GitHub Pages in repo Settings → Pages first)*

## What it tracks

| Pillar | What it does |
|--------|--------------|
| **Income** | Log salary, freelance, investment, or any income with category, note, and date |
| **Expenditure** | Log spending by category (food, transport, housing, etc.) and see monthly totals |
| **Savings** | Create savings goals (emergency fund, vacation, etc.), add funds, watch progress bars fill |
| **Budget** | Set monthly spending limits per category and track spent vs. limit with over-budget alerts |

All tracking is scoped to the **current month**. Navigate months backward/forward to review past or plan ahead.

## Modern design

- Glassmorphism cards with a gradient mesh background
- **Dark / Light / System theme** — dark theme uses dark panels (#0f172a) with light text; light theme uses light panels (#f8fafc) with dark text
- Indigo/violet accent palette with customizable accent color
- Emerald (income) / rose (expense) semantics
- Responsive layout (mobile-first)
- Chart.js doughnut (income vs. expenses) + bar chart (6-month trend)
- Slide-out sheets, toasts, and smooth transitions

## Quick start

Open `index.html` directly in any browser — no build step, no install:

```bash
cd financial-planner
# Option A: open directly
start index.html        # Windows
open index.html         # macOS

# Option B: serve locally (recommended)
python3 -m http.server 8000
# then open http://localhost:8000
```

Data is saved to `localStorage`, so it persists across page reloads (per browser/device).

## Features

- **Dashboard** — income, expenses, net savings, and budget-left overview cards
- **Charts** — income vs. expenses (doughnut) and 6-month income/expense trend (bar)
- **Transactions** — add income/expense with category, note, date; filter All / Income / Expense; delete
- **Budget** — per-category monthly limits with progress % and over-budget highlighting
- **Savings goals** — target amount, saved amount, progress bar, "add funds"
- **Settings** — display name, currency (USD/INR/GBP/EUR/JPY), monthly budget limit + reset day, dark/light/system theme, accent color picker, budget/over-budget alert toggles, export/import JSON backup, clear transactions, reset all data
- **Month navigation** — previous/next month/today reset; totals, budgets, and charts always reflect the selected month

## Settings panel

The settings page includes:

- **Profile** — display name and currency
- **Monthly Budget** — overall spending limit and budget reset day
- **Appearance** — Dark / Light / System theme toggle, accent color picker
- **Alerts** — budget limit warning (80% threshold) and over-budget warning toggles
- **Data & Backup** — export JSON, import JSON, clear transactions, reset everything
- **About** — version and tech stack info

## Testing

Automated tests live in `tests/test.js` (48 assertions, run in Node with a mocked browser). They cover month navigation wrap-around, income/expense/net totals, month-scoped filtering, budget spent/percent/over-budget, savings progress/reached, monthly trend, import/export round-trip, invalid-import handling, and localStorage persistence across a simulated new page load.

```bash
node tests/test.js
# → 48 passed, 0 failed
```

## Publishing to GitHub Pages

This repo is configured as a static site (HTML/CSS/JS only), so it works on GitHub Pages with no build.

1. Code is already pushed to `gamer-09/financial-planner`.
2. In the repo → **Settings → Pages** → Build and deployment → Source: **Deploy from a branch** → branch: `main`, folder: `/ (root)`.
3. Save. The site publishes to `https://gamer-09.github.io/financial-planner/`.

## Project structure

```
financial-planner/
├── index.html        # App shell (Chart.js loaded via CDN)
├── styles.css        # Modern glassmorphism + gradient mesh styles
├── app.js            # State, pure calc logic, DOM rendering, charts
├── tests/
│   └── test.js       # 48 automated assertions (Node)
├── README.md
└── .gitignore
```

## License

MIT — free to use and modify.