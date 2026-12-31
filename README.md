# FinTrack — Personal Expense & Budget Dashboard

**FinTrack** (`fintrack-budget`) is a clean, offline-ready personal finance dashboard built with **Vanilla ES6 Modules, HTML5 Canvas charts, modular CSS3, and zero external runtime dependencies**. All data stays private in your browser via `localStorage` with a safe in-memory fallback, and every business-logic module is unit tested using Node.js's built-in `node --test` runner.

---

## Features

- **Overview Dashboard**: Net balance, income, expenses, savings rate KPIs with month-over-month deltas, budget alert banners, one-click recurring presets, and recent transactions.
- **Interactive HiDPI Canvas Charts** *(zero chart libraries)*:
  - **Monthly Cashflow Bar Chart**: Grouped income vs. expense bars across 6 months with hover tooltips.
  - **Category Donut Chart**: DPR-aware spending distribution with slice highlighting and live center readout.
  - **Cumulative Spend Trend Chart**: Daily outflow pace line & gradient area chart with pointer scrubbing.
- **Transactions Ledger**: Full CRUD (add, edit, delete), live search, type/category filters, multi-column sorting, and a live filtered summary strip.
- **Budgets & Alerts**: Editable monthly spending caps per category with visual progress bars and configurable alert threshold badges (`On track`, `Near limit`, `Over budget`).
- **Savings Goals**: Track milestones (Emergency Fund, Laptop Upgrade, Certifications) with quick fund contributions and completion indicators.
- **Analytics & Insights**: Average daily spend, top expense category, largest single expense, payment method mix (`UPI`, `Card`, `Bank`, `Cash`), and income composition.
- **CSV & JSON Import / Export**: RFC 4180 CSV parser/serializer with formula-injection protection and full JSON backup/restore.
- **Multi-Currency & Theming**: Instant switching between **INR (`₹`, default)**, **USD (`$`)**, and **EUR (`€`)**, plus persisted Light / Dark mode.
- **Security & Accessibility**: All user-supplied strings are HTML-escaped prior to DOM rendering (XSS-safe), keyboard shortcut `N` opens the Add Transaction modal, `Esc` closes dialogs, and responsive layouts support desktop and mobile drawer navigation.

---

## Architecture

```mermaid
flowchart LR
  UI["index.html & Modular CSS"] --> App["src/js/app.js (Controller)"]
  App --> Views["Views (overview, transactions, budgets, goals, analytics, feedback)"]
  Views --> Charts["Canvas Charts (barChart, donutChart, trendChart)"]
  App --> Calc["src/js/calculations.js"]
  App --> Val["src/js/validators.js"]
  App --> Fmt["src/js/formatters.js"]
  App --> IO["src/js/io.js (CSV / JSON)"]
  App --> Store["src/js/storage.js (localStorage + fallback)"]
  App --> Seed["src/js/seed.js (3-month INR dataset)"]
  Calc --> Fmt
  IO --> Val
  IO --> Fmt
  Tests["tests/*.test.js (node --test)"] --> Calc
  Tests --> Val
  Tests --> Fmt
  Tests --> IO
```

---

## Folder Structure

```text
fintrack-budget/
├── index.html                   # Semantic dashboard shell & view sections
├── package.json                 # ES module metadata & npm scripts (0 dependencies)
├── scripts/
│   └── serve.js                 # Zero-dependency local static preview server
├── src/
│   ├── css/
│   │   ├── tokens.css           # Design tokens & light/dark theme variables
│   │   ├── base.css             # Reset, typography, sidebar shell & responsive grids
│   │   ├── components.css       # Cards, KPI tiles, buttons, forms, alerts & presets
│   │   └── views.css            # Tables, badges, budgets, goals, modals & toasts
│   └── js/
│       ├── app.js               # State orchestration & event controller
│       ├── constants.js         # Categories, currencies, defaults & quick presets
│       ├── validators.js        # Input validation & sanitization helpers
│       ├── formatters.js        # Currency, date, HTML & CSV safe formatters
│       ├── calculations.js      # Aggregations, MoM deltas, budgets & insights
│       ├── storage.js           # Safe localStorage wrapper with memory fallback
│       ├── seed.js              # Realistic 3-month Indian student INR dataset
│       ├── io.js                # RFC 4180 CSV & JSON import/export engine
│       ├── charts/
│       │   ├── barChart.js      # Grouped monthly cashflow bar chart
│       │   ├── donutChart.js    # Interactive category spending donut chart
│       │   └── trendChart.js    # Cumulative daily spending line/area chart
│       └── ui/
│           ├── feedback.js      # Toast stack & accessible modal helpers
│           ├── overviewView.js  # KPI cards, alerts, presets & chart wiring
│           ├── transactionsView.js # Search/filter ledger & row actions
│           ├── budgetsView.js   # Category cap editor & progress cards
│           ├── goalsView.js     # Savings goals tracker & fund contributions
│           └── analyticsView.js # Category shares, payment mix & insights
└── tests/
    ├── validators.test.js       # Unit tests for validators & formatters
    ├── calculations.test.js     # Unit tests for financial calculations
    └── io.test.js               # Unit tests for CSV & JSON round-trips
```

---

## Getting Started

Requires **Node.js 20+** (built-in `node --test` and ES modules). No `npm install` needed.

```bash
# Start the local static preview server
npm start

# Open http://127.0.0.1:4173 in your browser
```

To run on a custom port:

```bash
node scripts/serve.js --port 8080
```

## Running Tests

```bash
npm test
```

Uses Node's built-in test runner (`node --test tests/*.test.js`) to verify validation rules, formatting & XSS/CSV escaping, financial aggregations, budget alerts, and CSV/JSON import/export round-trips.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `N` | Open the **Add Transaction** dialog (when not typing in a field) |
| `Esc` | Close the currently open modal dialog |

---

## Key Engineering & Viva Concepts

1. **Separation of Concerns (Pure Core vs. DOM Shell)**: `validators.js`, `formatters.js`, `calculations.js`, and `io.js` contain zero DOM or `window` calls, making them deterministic and directly unit-testable in Node.js.
2. **HiDPI Canvas Rendering**: Each chart multiplies its backing canvas buffer by `window.devicePixelRatio` and applies `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` so lines and text stay razor-sharp on Retina displays.
3. **XSS & CSV Formula-Injection Defense**: Every user-controlled string passes through `escapeHtml()` before template interpolation, and `escapeCsvCell()` prefixes leading `=`, `+`, `-`, `@`, `\t`, or `\r` characters with `'` to prevent spreadsheet formula execution.
4. **Resilient Client Storage**: `storage.js` probes `localStorage` before reads/writes and transparently falls back to an in-memory `Map` in private browsing or quota-limited environments.
5. **Safe Static Dev Server**: `scripts/serve.js` normalizes request URLs, rejects hidden dotfiles (such as `.git`), enforces root-directory confinement to stop path traversal, and sends strict `Content-Type` and `X-Content-Type-Options: nosniff` headers.

---

## License

MIT — see [LICENSE](./LICENSE).
