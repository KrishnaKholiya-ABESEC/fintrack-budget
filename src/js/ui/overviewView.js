/**
 * Overview dashboard renderer: KPI tiles, budget alerts, quick-add presets,
 * recent transactions, and all three Canvas charts.
 */

import {
  computeBudgetStatus,
  computeCategoryBreakdown,
  computeDailyExpenseTrend,
  computeDeltaPercent,
  computeMonthlyCashflow,
  computeSummary,
  filterByMonth
} from '../calculations.js';
import { QUICK_PRESETS, TRANSACTION_TYPES } from '../constants.js';
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  formatMonthLabel,
  formatPercent,
  getCategoryMeta,
  shiftMonthKey
} from '../formatters.js';
import { renderCashflowBarChart } from '../charts/barChart.js';
import { renderDonutChart } from '../charts/donutChart.js';
import { renderTrendChart } from '../charts/trendChart.js';

/**
 * Render the one-click recurring preset chips on Overview.
 */
export function renderQuickPresets(container, currency, onQuickAdd) {
  if (!container) return;
  container.innerHTML = QUICK_PRESETS.map(
    (preset, index) => `
      <button type="button" class="preset-chip" data-preset-index="${index}">
        + ${escapeHtml(preset.label)} (${escapeHtml(formatCurrency(preset.amount, currency, { compact: true }))})
      </button>
    `
  ).join('');

  container.onclick = (event) => {
    const btn = event.target.closest('button[data-preset-index]');
    if (!btn) return;
    const preset = QUICK_PRESETS[Number(btn.dataset.presetIndex)];
    if (preset && typeof onQuickAdd === 'function') {
      onQuickAdd(preset);
    }
  };
}

/**
 * Render the complete Overview dashboard view.
 */
export function renderOverviewView({
  transactions,
  budgets,
  settings,
  activeMonth,
  onNavigateBudgets
}) {
  const currency = settings.currency;
  const monthTx = filterByMonth(transactions, activeMonth);
  const prevMonthTx = filterByMonth(transactions, shiftMonthKey(activeMonth, -1));
  const summary = computeSummary(monthTx);
  const prevSummary = computeSummary(prevMonthTx);
  const budgetStatus = computeBudgetStatus(
    monthTx,
    budgets,
    settings.budgetAlertThreshold
  );

  // Alert banners for exceeded / nearing-limit categories
  const alertsContainer = document.getElementById('overview-alerts');
  if (alertsContainer) {
    const topAlerts = budgetStatus.alerts.slice(0, 2);
    alertsContainer.innerHTML = topAlerts
      .map((item) => {
        const isExceeded = item.status === 'exceeded';
        const message = isExceeded
          ? `${item.label} exceeded its monthly budget (${formatCurrency(item.spent, currency)} of ${formatCurrency(item.limit, currency)}).`
          : `${item.label} is at ${formatPercent(item.utilization, 0)} of its monthly budget (${formatCurrency(item.remaining, currency)} left).`;
        return `
          <div class="alert-banner ${isExceeded ? 'exceeded' : 'warning'}" role="alert">
            <span><strong>${isExceeded ? 'Budget exceeded:' : 'Budget heads-up:'}</strong> ${escapeHtml(message)}</span>
            <button type="button" class="btn btn-ghost btn-sm" data-alert-goto="budgets">Review</button>
          </div>
        `;
      })
      .join('');

    alertsContainer.onclick = (event) => {
      if (event.target.closest('[data-alert-goto="budgets"]') && onNavigateBudgets) {
        onNavigateBudgets();
      }
    };
  }

  // Update sidebar budget alert badge
  const badge = document.getElementById('nav-budget-badge');
  if (badge) {
    const count = budgetStatus.alerts.length;
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }

  // KPI cards
  const incomeDelta = computeDeltaPercent(summary.income, prevSummary.income);
  const expenseDelta = computeDeltaPercent(summary.expense, prevSummary.expense);
  const kpiContainer = document.getElementById('overview-kpis');
  if (kpiContainer) {
    kpiContainer.innerHTML = `
      <article class="kpi-card" style="--accent: var(--color-primary)">
        <div class="kpi-top"><span class="kpi-label">Net Balance</span></div>
        <div class="kpi-value">${escapeHtml(formatCurrency(summary.netBalance, currency, { showSign: summary.netBalance < 0 }))}</div>
        <div class="kpi-meta">
          <span>${escapeHtml(formatMonthLabel(activeMonth, 'short'))}</span>
          <span class="delta-pill ${summary.netBalance >= 0 ? 'positive' : 'negative'}">
            ${summary.netBalance >= 0 ? 'Surplus' : 'Deficit'}
          </span>
        </div>
      </article>

      <article class="kpi-card" style="--accent: var(--color-income)">
        <div class="kpi-top"><span class="kpi-label">Total Income</span></div>
        <div class="kpi-value">${escapeHtml(formatCurrency(summary.income, currency))}</div>
        <div class="kpi-meta">
          <span class="delta-pill ${incomeDelta >= 0 ? 'positive' : 'negative'}">
            ${incomeDelta >= 0 ? '+' : ''}${incomeDelta}% vs last mo
          </span>
          <span>${summary.incomeCount} entries</span>
        </div>
      </article>

      <article class="kpi-card" style="--accent: var(--color-expense)">
        <div class="kpi-top"><span class="kpi-label">Total Expenses</span></div>
        <div class="kpi-value">${escapeHtml(formatCurrency(summary.expense, currency))}</div>
        <div class="kpi-meta">
          <span class="delta-pill ${expenseDelta <= 0 ? 'positive' : 'negative'}">
            ${expenseDelta >= 0 ? '+' : ''}${expenseDelta}% vs last mo
          </span>
          <span>${summary.expenseCount} entries</span>
        </div>
      </article>

      <article class="kpi-card" style="--accent: #0ea5e9">
        <div class="kpi-top"><span class="kpi-label">Savings Rate</span></div>
        <div class="kpi-value">${escapeHtml(formatPercent(summary.savingsRate, 1))}</div>
        <div class="kpi-meta">
          <span class="delta-pill ${budgetStatus.overallUtilization > 100 ? 'negative' : budgetStatus.overallUtilization >= settings.budgetAlertThreshold ? 'neutral' : 'positive'}">
            ${escapeHtml(formatPercent(budgetStatus.overallUtilization, 0))} budget used
          </span>
        </div>
      </article>
    `;
  }

  // Recent transactions list (latest 5)
  const recentContainer = document.getElementById('overview-recent-list');
  if (recentContainer) {
    const recent = [...monthTx]
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 5);

    if (!recent.length) {
      recentContainer.innerHTML = `
        <div class="empty-state">
          <strong>No activity for ${escapeHtml(formatMonthLabel(activeMonth, 'short'))}</strong>
          Click &ldquo;Add Transaction&rdquo; or use a quick-add preset above.
        </div>
      `;
    } else {
      recentContainer.innerHTML = recent
        .map((tx) => {
          const cat = getCategoryMeta(tx.category);
          const isIncome = tx.type === TRANSACTION_TYPES.INCOME;
          return `
            <div class="recent-row">
              <div class="cat-avatar" style="background:${escapeHtml(cat.color)}">${escapeHtml(cat.shortCode)}</div>
              <div class="recent-main">
                <div class="recent-title">${escapeHtml(tx.description)}</div>
                <div class="recent-sub">${escapeHtml(cat.label)} &bull; ${escapeHtml(formatDate(tx.date))}</div>
              </div>
              <div class="tx-amount ${isIncome ? 'income' : 'expense'}">
                ${escapeHtml(formatCurrency(isIncome ? tx.amount : -tx.amount, currency, { showSign: true }))}
              </div>
            </div>
          `;
        })
        .join('');
    }
  }

  // Render HiDPI Canvas charts
  const cashflowSeries = computeMonthlyCashflow(transactions, activeMonth, 6);
  const breakdown = computeCategoryBreakdown(monthTx, TRANSACTION_TYPES.EXPENSE);
  const trendPoints = computeDailyExpenseTrend(transactions, activeMonth);

  renderCashflowBarChart(
    document.getElementById('cashflow-chart'),
    cashflowSeries,
    currency
  );
  renderDonutChart(
    document.getElementById('donut-chart'),
    document.getElementById('donut-legend'),
    breakdown,
    currency
  );
  renderTrendChart(
    document.getElementById('trend-chart'),
    trendPoints,
    currency
  );
}
