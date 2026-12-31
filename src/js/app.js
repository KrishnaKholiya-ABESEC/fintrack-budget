/**
 * FinTrack main application controller.
 * Coordinates state, localStorage persistence, routing between dashboard views,
 * modal forms, import/export flows, keyboard shortcuts, and responsive chart redraws.
 */

import { getAvailableMonths, queryTransactions } from './calculations.js';
import {
  DEFAULT_BUDGETS,
  DEFAULT_SETTINGS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  TRANSACTION_TYPES
} from './constants.js';
import {
  escapeHtml,
  formatMonthLabel,
  shiftMonthKey,
  todayISO,
  toMonthKey
} from './formatters.js';
import {
  exportBackupToJson,
  exportTransactionsToCsv,
  importBackupFromJson,
  importTransactionsFromCsv
} from './io.js';
import {
  buildSampleBudgets,
  buildSampleGoals,
  buildSampleTransactions
} from './seed.js';
import {
  clearAllData,
  hasDemoBeenSeeded,
  isPersistentStorageAvailable,
  loadBudgets,
  loadGoals,
  loadSettings,
  loadTransactions,
  markDemoSeeded,
  saveBudgets,
  saveGoals,
  saveSettings,
  saveTransactions
} from './storage.js';
import { renderAnalyticsView } from './ui/analyticsView.js';
import { renderBudgetsView } from './ui/budgetsView.js';
import { openConfirmModal, openModal, showToast } from './ui/feedback.js';
import { renderGoalsView } from './ui/goalsView.js';
import { renderOverviewView, renderQuickPresets } from './ui/overviewView.js';
import {
  populateCategoryFilter,
  renderTransactionsView
} from './ui/transactionsView.js';
import {
  generateId,
  parseValidAmount,
  validateBudgetLimit,
  validateGoal,
  validateTransaction
} from './validators.js';

const VIEW_META = Object.freeze({
  overview: {
    title: 'Overview',
    subtitle: 'Financial snapshot for your active month'
  },
  transactions: {
    title: 'Transactions',
    subtitle: 'Search, filter, import, and manage your ledger'
  },
  budgets: {
    title: 'Budgets',
    subtitle: 'Track monthly category caps and alerts'
  },
  goals: {
    title: 'Goals',
    subtitle: 'Monitor savings milestones and log contributions'
  },
  analytics: {
    title: 'Analytics',
    subtitle: 'Category share, spending pace, and payment mix'
  },
  settings: {
    title: 'Settings',
    subtitle: 'Preferences, backups, and data management'
  }
});

const state = {
  view: 'overview',
  activeMonth: toMonthKey(new Date()),
  transactions: [],
  budgets: { ...DEFAULT_BUDGETS },
  goals: [],
  settings: { ...DEFAULT_SETTINGS },
  txFilters: {
    search: '',
    type: 'all',
    category: 'all',
    sortBy: 'date',
    sortDir: 'desc'
  }
};

function init() {
  state.settings = loadSettings();
  state.budgets = loadBudgets();
  state.transactions = loadTransactions();
  state.goals = loadGoals();

  // Populate realistic demo data on the very first run so the dashboard is alive.
  if (!hasDemoBeenSeeded() && state.transactions.length === 0) {
    loadDemoData({ silent: true });
  }

  applyTheme(state.settings.theme);
  updateStorageIndicator();
  populateCategoryFilter(document.getElementById('tx-filter-category'));
  syncControlsWithState();
  bindEvents();
  renderAll();
}

function loadDemoData({ silent = false } = {}) {
  const anchor = toMonthKey(new Date());
  state.transactions = buildSampleTransactions(anchor);
  state.budgets = buildSampleBudgets();
  state.goals = buildSampleGoals(anchor);
  state.activeMonth = anchor;

  saveTransactions(state.transactions);
  saveBudgets(state.budgets);
  saveGoals(state.goals);
  markDemoSeeded(true);

  if (!silent) {
    syncControlsWithState();
    renderAll();
    showToast('Loaded 3-month sample dataset.', 'success');
  }
}

function applyTheme(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', normalized);
  state.settings.theme = normalized;

  const moon = document.getElementById('theme-icon-moon');
  const sun = document.getElementById('theme-icon-sun');
  if (moon && sun) {
    moon.hidden = normalized === 'dark';
    sun.hidden = normalized !== 'dark';
  }
}

function updateStorageIndicator() {
  const el = document.getElementById('storage-indicator');
  if (!el) return;
  const available = isPersistentStorageAvailable();
  el.innerHTML = available
    ? '<span class="status-dot" aria-hidden="true"></span><span>Offline &bull; Local Storage</span>'
    : '<span class="status-dot" style="background:#f59e0b" aria-hidden="true"></span><span>Session-only memory mode</span>';
}

function syncControlsWithState() {
  const currencySelect = document.getElementById('currency-select');
  if (currencySelect) currencySelect.value = state.settings.currency;

  const settingCurrency = document.getElementById('setting-currency');
  if (settingCurrency) settingCurrency.value = state.settings.currency;

  const settingThreshold = document.getElementById('setting-alert-threshold');
  if (settingThreshold) {
    settingThreshold.value = String(state.settings.budgetAlertThreshold);
  }

  const settingTheme = document.getElementById('setting-theme');
  if (settingTheme) settingTheme.value = state.settings.theme;

  refreshMonthOptions();
}

function refreshMonthOptions() {
  const select = document.getElementById('month-select');
  if (!select) return;

  const currentMonth = toMonthKey(new Date());
  const months = getAvailableMonths(state.transactions, [
    state.activeMonth,
    currentMonth,
    shiftMonthKey(currentMonth, -1),
    shiftMonthKey(currentMonth, -2)
  ]);

  select.innerHTML = months
    .map(
      (key) =>
        `<option value="${escapeHtml(key)}">${escapeHtml(formatMonthLabel(key, 'short'))}</option>`
    )
    .join('');

  if (!months.includes(state.activeMonth)) {
    state.activeMonth = months[0] || currentMonth;
  }
  select.value = state.activeMonth;
}

function setActiveView(viewId) {
  if (!VIEW_META[viewId]) return;
  state.view = viewId;

  document.querySelectorAll('.nav-item').forEach((btn) => {
    const active = btn.dataset.view === viewId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  document.querySelectorAll('.view').forEach((section) => {
    section.hidden = section.id !== `view-${viewId}`;
  });

  const meta = VIEW_META[viewId];
  const titleEl = document.getElementById('page-title');
  const subtitleEl = document.getElementById('page-subtitle');
  if (titleEl) titleEl.textContent = meta.title;
  if (subtitleEl) subtitleEl.textContent = meta.subtitle;

  closeMobileSidebar();
  renderAll();
}

function renderAll() {
  refreshMonthOptions();

  // Always keep Overview rendered when active (and update budget badge)
  renderQuickPresets(
    document.getElementById('quick-presets-container'),
    state.settings.currency,
    handleQuickPresetAdd
  );

  renderOverviewView({
    transactions: state.transactions,
    budgets: state.budgets,
    settings: state.settings,
    activeMonth: state.activeMonth,
    onNavigateBudgets: () => setActiveView('budgets')
  });

  if (state.view === 'transactions') {
    const filtered = queryTransactions(state.transactions, {
      monthKey: state.activeMonth,
      ...state.txFilters
    });
    renderTransactionsView({
      summaryContainer: document.getElementById('transactions-summary-strip'),
      tableContainer: document.getElementById('transactions-table-container'),
      transactions: filtered,
      currency: state.settings.currency,
      onEdit: (id) => {
        const tx = state.transactions.find((t) => t.id === id);
        if (tx) openTransactionModal(tx);
      },
      onDelete: handleDeleteTransaction
    });
  } else if (state.view === 'budgets') {
    renderBudgetsView({
      summaryContainer: document.getElementById('budgets-summary'),
      listContainer: document.getElementById('budgets-list'),
      transactions: state.transactions,
      budgets: state.budgets,
      settings: state.settings,
      activeMonth: state.activeMonth,
      onSaveLimit: handleSaveBudgetLimit
    });
  } else if (state.view === 'goals') {
    renderGoalsView({
      container: document.getElementById('goals-grid'),
      goals: state.goals,
      currency: state.settings.currency,
      onContribute: handleContributeGoal,
      onEdit: (id) => {
        const goal = state.goals.find((g) => g.id === id);
        if (goal) openGoalModal(goal);
      },
      onDelete: handleDeleteGoal
    });
  } else if (state.view === 'analytics') {
    renderAnalyticsView({
      insightsContainer: document.getElementById('analytics-insights'),
      expenseBarsContainer: document.getElementById('analytics-expense-bars'),
      secondaryContainer: document.getElementById('analytics-secondary'),
      transactions: state.transactions,
      activeMonth: state.activeMonth,
      currency: state.settings.currency
    });
  }
}

function handleQuickPresetAdd(preset) {
  const today = todayISO();
  const date = toMonthKey(today) === state.activeMonth
    ? today
    : `${state.activeMonth}-01`;

  const tx = {
    id: generateId('tx'),
    type: preset.type,
    category: preset.category,
    amount: preset.amount,
    date,
    description: preset.description,
    paymentMethod: preset.paymentMethod,
    notes: 'Quick preset entry'
  };

  state.transactions.unshift(tx);
  saveTransactions(state.transactions);
  renderAll();
  showToast(`Added "${preset.label}" to ${formatMonthLabel(state.activeMonth, 'short')}.`, 'success');
}

function openTransactionModal(existing = null) {
  const isEdit = Boolean(existing);
  const initialType = existing ? existing.type : TRANSACTION_TYPES.EXPENSE;
  const defaultDate = existing
    ? existing.date
    : toMonthKey(todayISO()) === state.activeMonth
      ? todayISO()
      : `${state.activeMonth}-15`;

  const buildCategoryOptions = (type, selected) => {
    const list =
      type === TRANSACTION_TYPES.INCOME ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    return list
      .map(
        (cat) =>
          `<option value="${escapeHtml(cat.id)}" ${cat.id === selected ? 'selected' : ''}>${escapeHtml(cat.label)}</option>`
      )
      .join('');
  };

  const methodOptions = PAYMENT_METHODS.map(
    (m) =>
      `<option value="${escapeHtml(m.id)}" ${(existing?.paymentMethod || 'upi') === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>`
  ).join('');

  const modal = openModal(
    isEdit ? 'Edit Transaction' : 'Add Transaction',
    `
      <form id="tx-form" class="form-stack" novalidate>
        <div class="segmented" role="group" aria-label="Transaction type">
          <button type="button" data-type="expense" class="${initialType === 'expense' ? 'active' : ''}">Expense</button>
          <button type="button" data-type="income" class="${initialType === 'income' ? 'active' : ''}">Income</button>
        </div>
        <input type="hidden" name="type" value="${escapeHtml(initialType)}" />

        <div class="form-row">
          <div class="form-field">
            <label for="tx-amount">Amount (INR ₹)</label>
            <input id="tx-amount" name="amount" class="input-control" type="number" min="0.01" step="0.01" placeholder="e.g. 450" value="${existing ? escapeHtml(existing.amount) : ''}" required />
            <span class="field-error" data-error="amount"></span>
          </div>
          <div class="form-field">
            <label for="tx-date">Date</label>
            <input id="tx-date" name="date" class="input-control" type="date" value="${escapeHtml(defaultDate)}" required />
            <span class="field-error" data-error="date"></span>
          </div>
        </div>

        <div class="form-field">
          <label for="tx-description">Description</label>
          <input id="tx-description" name="description" class="input-control" type="text" maxlength="120" placeholder="e.g. Metro card recharge" value="${existing ? escapeHtml(existing.description) : ''}" required />
          <span class="field-error" data-error="description"></span>
        </div>

        <div class="form-row">
          <div class="form-field">
            <label for="tx-category">Category</label>
            <select id="tx-category" name="category" class="select-control">
              ${buildCategoryOptions(initialType, existing?.category)}
            </select>
            <span class="field-error" data-error="category"></span>
          </div>
          <div class="form-field">
            <label for="tx-method">Payment Method</label>
            <select id="tx-method" name="paymentMethod" class="select-control">
              ${methodOptions}
            </select>
          </div>
        </div>

        <div class="form-field">
          <label for="tx-notes">Notes (optional)</label>
          <textarea id="tx-notes" name="notes" class="textarea-control" rows="2" maxlength="300" placeholder="Add context or receipt reference...">${existing?.notes ? escapeHtml(existing.notes) : ''}</textarea>
        </div>

        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Transaction'}</button>
        </div>
      </form>
    `
  );

  if (!modal) return;
  const form = modal.body.querySelector('#tx-form');
  const typeInput = form.querySelector('input[name="type"]');
  const categorySelect = form.querySelector('#tx-category');
  const segButtons = form.querySelectorAll('.segmented button');

  segButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextType = btn.dataset.type;
      typeInput.value = nextType;
      segButtons.forEach((b) => b.classList.toggle('active', b === btn));
      categorySelect.innerHTML = buildCategoryOptions(nextType);
    });
  });

  form.querySelector('[data-action="cancel"]').onclick = modal.close;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    form.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });

    const data = Object.fromEntries(new FormData(form).entries());
    const result = validateTransaction(data);
    if (!result.ok) {
      for (const [key, msg] of Object.entries(result.errors)) {
        const errEl = form.querySelector(`[data-error="${key}"]`);
        if (errEl) errEl.textContent = msg;
      }
      return;
    }

    if (isEdit) {
      const idx = state.transactions.findIndex((t) => t.id === existing.id);
      if (idx >= 0) {
        state.transactions[idx] = { ...existing, ...result.value };
      }
      showToast('Transaction updated.', 'success');
    } else {
      state.transactions.unshift({ id: generateId('tx'), ...result.value });
      state.activeMonth = toMonthKey(result.value.date);
      showToast('Transaction added.', 'success');
    }

    saveTransactions(state.transactions);
    modal.close();
    renderAll();
  });
}

function handleDeleteTransaction(id) {
  const tx = state.transactions.find((t) => t.id === id);
  if (!tx) return;
  openConfirmModal({
    title: 'Delete transaction',
    message: `Remove "${tx.description}" permanently from your ledger?`,
    confirmLabel: 'Delete',
    danger: true,
    onConfirm: () => {
      state.transactions = state.transactions.filter((t) => t.id !== id);
      saveTransactions(state.transactions);
      renderAll();
      showToast('Transaction deleted.', 'info');
    }
  });
}

function handleSaveBudgetLimit(category, rawValue) {
  const res = validateBudgetLimit(category, rawValue);
  if (!res.ok) {
    showToast(res.error, 'error');
    return;
  }
  state.budgets[category] = res.value;
  saveBudgets(state.budgets);
  renderAll();
  showToast('Budget limit saved.', 'success');
}

function openGoalModal(existing = null) {
  const isEdit = Boolean(existing);
  const modal = openModal(
    isEdit ? 'Edit Savings Goal' : 'Create Savings Goal',
    `
      <form id="goal-form" class="form-stack" novalidate>
        <div class="form-field">
          <label for="goal-name">Goal Name</label>
          <input id="goal-name" name="name" class="input-control" type="text" maxlength="60" placeholder="e.g. Emergency Fund" value="${existing ? escapeHtml(existing.name) : ''}" required />
          <span class="field-error" data-error="name"></span>
        </div>
        <div class="form-row">
          <div class="form-field">
            <label for="goal-target">Target Amount (INR ₹)</label>
            <input id="goal-target" name="targetAmount" class="input-control" type="number" min="1" step="100" value="${existing ? escapeHtml(existing.targetAmount) : ''}" required />
            <span class="field-error" data-error="targetAmount"></span>
          </div>
          <div class="form-field">
            <label for="goal-saved">Saved So Far (INR ₹)</label>
            <input id="goal-saved" name="savedAmount" class="input-control" type="number" min="0" step="100" value="${existing ? escapeHtml(existing.savedAmount) : '0'}" />
            <span class="field-error" data-error="savedAmount"></span>
          </div>
        </div>
        <div class="form-field">
          <label for="goal-deadline">Target Date (optional)</label>
          <input id="goal-deadline" name="deadline" class="input-control" type="date" value="${existing?.deadline ? escapeHtml(existing.deadline) : ''}" />
          <span class="field-error" data-error="deadline"></span>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Goal' : 'Create Goal'}</button>
        </div>
      </form>
    `
  );

  if (!modal) return;
  const form = modal.body.querySelector('#goal-form');
  form.querySelector('[data-action="cancel"]').onclick = modal.close;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    form.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });

    const data = Object.fromEntries(new FormData(form).entries());
    const result = validateGoal(data);
    if (!result.ok) {
      for (const [key, msg] of Object.entries(result.errors)) {
        const errEl = form.querySelector(`[data-error="${key}"]`);
        if (errEl) errEl.textContent = msg;
      }
      return;
    }

    if (isEdit) {
      const idx = state.goals.findIndex((g) => g.id === existing.id);
      if (idx >= 0) state.goals[idx] = { ...existing, ...result.value };
      showToast('Savings goal updated.', 'success');
    } else {
      state.goals.push({ id: generateId('goal'), ...result.value });
      showToast('Savings goal created.', 'success');
    }

    saveGoals(state.goals);
    modal.close();
    renderAll();
  });
}

function handleContributeGoal(id) {
  const goal = state.goals.find((g) => g.id === id);
  if (!goal) return;

  const modal = openModal(
    `Add Funds — ${goal.name}`,
    `
      <form id="contribute-form" class="form-stack" novalidate>
        <div class="form-field">
          <label for="contribute-amount">Contribution Amount (INR ₹)</label>
          <input id="contribute-amount" class="input-control" type="number" min="1" step="50" placeholder="e.g. 2000" required />
          <span class="field-error" id="contribute-error"></span>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Add Funds</button>
        </div>
      </form>
    `
  );

  if (!modal) return;
  const form = modal.body.querySelector('#contribute-form');
  form.querySelector('[data-action="cancel"]').onclick = modal.close;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = form.querySelector('#contribute-amount').value;
    const amount = parseValidAmount(raw);
    if (Number.isNaN(amount)) {
      form.querySelector('#contribute-error').textContent =
        'Enter a valid amount greater than 0.';
      return;
    }
    goal.savedAmount = Math.round((Number(goal.savedAmount) + amount) * 100) / 100;
    saveGoals(state.goals);
    modal.close();
    renderAll();
    showToast(`Added funds to "${goal.name}".`, 'success');
  });
}

function handleDeleteGoal(id) {
  const goal = state.goals.find((g) => g.id === id);
  if (!goal) return;
  openConfirmModal({
    title: 'Delete goal',
    message: `Remove "${goal.name}" from your savings goals?`,
    confirmLabel: 'Delete',
    danger: true,
    onConfirm: () => {
      state.goals = state.goals.filter((g) => g.id !== id);
      saveGoals(state.goals);
      renderAll();
      showToast('Savings goal deleted.', 'info');
    }
  });
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function handleExportCsv() {
  const csv = exportTransactionsToCsv(state.transactions);
  downloadFile(
    `fintrack-transactions-${todayISO()}.csv`,
    csv,
    'text/csv;charset=utf-8'
  );
  showToast('Exported transactions to CSV.', 'success');
}

function handleExportJson() {
  const json = exportBackupToJson({
    transactions: state.transactions,
    budgets: state.budgets,
    goals: state.goals,
    settings: state.settings
  });
  downloadFile(
    `fintrack-backup-${todayISO()}.json`,
    json,
    'application/json;charset=utf-8'
  );
  showToast('Downloaded JSON backup.', 'success');
}

async function handleImportCsvFile(file) {
  if (!file) return;
  const text = await file.text();
  const result = importTransactionsFromCsv(text);

  if (result.transactions.length === 0) {
    showToast(result.errors[0] || 'No valid transactions found in CSV.', 'error', 4500);
    return;
  }

  state.transactions = [...result.transactions, ...state.transactions];
  saveTransactions(state.transactions);
  renderAll();

  const msg =
    result.errors.length > 0
      ? `Imported ${result.transactions.length} rows (${result.errors.length} skipped).`
      : `Imported ${result.transactions.length} transactions from CSV.`;
  showToast(msg, result.errors.length > 0 ? 'warning' : 'success', 4200);
}

async function handleImportJsonFile(file) {
  if (!file) return;
  const text = await file.text();
  const result = importBackupFromJson(text);

  if (!result.ok) {
    showToast(result.errors[0] || 'Could not import JSON backup.', 'error', 4500);
    return;
  }

  if (result.transactions.length > 0) {
    state.transactions = result.transactions;
    saveTransactions(state.transactions);
  }
  if (result.budgets) {
    state.budgets = { ...DEFAULT_BUDGETS, ...result.budgets };
    saveBudgets(state.budgets);
  }
  if (result.goals) {
    state.goals = result.goals;
    saveGoals(state.goals);
  }

  markDemoSeeded(true);
  syncControlsWithState();
  renderAll();
  showToast(`Restored ${result.transactions.length} transactions from backup.`, 'success');
}

function openMobileSidebar() {
  document.getElementById('sidebar')?.classList.add('open');
  document.getElementById('sidebar-backdrop')?.classList.add('open');
}

function closeMobileSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebar-backdrop')?.classList.remove('open');
}

function bindEvents() {
  // Sidebar navigation
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => setActiveView(btn.dataset.view));
  });

  // In-page navigation shortcuts
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-goto-view]');
    if (trigger) setActiveView(trigger.dataset.gotoView);
  });

  // Mobile sidebar drawer controls
  document.getElementById('menu-toggle-btn')?.addEventListener('click', openMobileSidebar);
  document.getElementById('sidebar-close-btn')?.addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);

  // Header controls
  document.getElementById('month-select')?.addEventListener('change', (e) => {
    state.activeMonth = e.target.value;
    renderAll();
  });

  document.getElementById('currency-select')?.addEventListener('change', (e) => {
    state.settings.currency = e.target.value;
    saveSettings(state.settings);
    syncControlsWithState();
    renderAll();
  });

  document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
    const next = state.settings.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    saveSettings(state.settings);
    syncControlsWithState();
    renderAll();
  });

  document.getElementById('add-tx-btn')?.addEventListener('click', () => {
    openTransactionModal();
  });

  // Transaction view filters
  document.getElementById('tx-search')?.addEventListener('input', (e) => {
    state.txFilters.search = e.target.value;
    renderAll();
  });

  document.getElementById('tx-filter-type')?.addEventListener('change', (e) => {
    state.txFilters.type = e.target.value;
    renderAll();
  });

  document.getElementById('tx-filter-category')?.addEventListener('change', (e) => {
    state.txFilters.category = e.target.value;
    renderAll();
  });

  document.getElementById('tx-sort')?.addEventListener('change', (e) => {
    const [sortBy, sortDir] = e.target.value.split(':');
    state.txFilters.sortBy = sortBy;
    state.txFilters.sortDir = sortDir;
    renderAll();
  });

  // Budgets & Goals actions
  document.getElementById('reset-budgets-btn')?.addEventListener('click', () => {
    openConfirmModal({
      title: 'Reset budgets',
      message: 'Restore all category spending caps to FinTrack default limits?',
      confirmLabel: 'Reset Defaults',
      onConfirm: () => {
        state.budgets = { ...DEFAULT_BUDGETS };
        saveBudgets(state.budgets);
        renderAll();
        showToast('Budgets restored to defaults.', 'info');
      }
    });
  });

  document.getElementById('add-goal-btn')?.addEventListener('click', () => {
    openGoalModal();
  });

  // Settings form
  document.getElementById('settings-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const currency = document.getElementById('setting-currency').value;
    const rawThreshold = Number(document.getElementById('setting-alert-threshold').value);
    const theme = document.getElementById('setting-theme').value;

    state.settings.currency = currency;
    state.settings.budgetAlertThreshold = Math.min(100, Math.max(50, Number.isFinite(rawThreshold) ? rawThreshold : 80));
    applyTheme(theme);
    saveSettings(state.settings);
    syncControlsWithState();
    renderAll();
    showToast('Preferences saved.', 'success');
  });

  // Import / Export buttons
  const csvInput = document.getElementById('csv-file-input');
  const jsonInput = document.getElementById('json-file-input');

  document.getElementById('export-csv-btn')?.addEventListener('click', handleExportCsv);
  document.getElementById('settings-export-csv-btn')?.addEventListener('click', handleExportCsv);
  document.getElementById('import-csv-btn')?.addEventListener('click', () => csvInput?.click());
  document.getElementById('export-json-btn')?.addEventListener('click', handleExportJson);
  document.getElementById('import-json-btn')?.addEventListener('click', () => jsonInput?.click());

  csvInput?.addEventListener('change', async (e) => {
    await handleImportCsvFile(e.target.files?.[0]);
    e.target.value = '';
  });

  jsonInput?.addEventListener('change', async (e) => {
    await handleImportJsonFile(e.target.files?.[0]);
    e.target.value = '';
  });

  document.getElementById('reload-demo-btn')?.addEventListener('click', () => {
    openConfirmModal({
      title: 'Load sample dataset',
      message: 'This will replace your current transactions, budgets, and goals with the 3-month demo dataset.',
      confirmLabel: 'Load Demo',
      onConfirm: () => loadDemoData()
    });
  });

  document.getElementById('clear-data-btn')?.addEventListener('click', () => {
    openConfirmModal({
      title: 'Clear all local data',
      message: 'This permanently deletes all transactions, budgets, and savings goals saved in this browser.',
      confirmLabel: 'Clear Everything',
      danger: true,
      onConfirm: () => {
        clearAllData();
        markDemoSeeded(true);
        state.transactions = [];
        state.budgets = { ...DEFAULT_BUDGETS };
        state.goals = [];
        state.settings = { ...DEFAULT_SETTINGS };
        applyTheme(state.settings.theme);
        syncControlsWithState();
        renderAll();
        showToast('All local data cleared.', 'info');
      }
    });
  });

  // Keyboard shortcut: press N to add a new transaction
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.toLowerCase() !== 'n') return;
    const tag = event.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    const modalOpen = !document.getElementById('modal-root')?.hidden;
    if (modalOpen) return;
    event.preventDefault();
    openTransactionModal();
  });

  // Debounced resize redraw so HiDPI charts stay crisp
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (state.view === 'overview') renderAll();
    }, 120);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
