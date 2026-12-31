/**
 * Category budgets manager renderer with inline cap editing,
 * progress bars, and over-budget alert status badges.
 */

import { computeBudgetStatus, filterByMonth } from '../calculations.js';
import { escapeHtml, formatCurrency, formatPercent } from '../formatters.js';

const STATUS_LABELS = Object.freeze({
  ok: 'On track',
  warning: 'Near limit',
  exceeded: 'Over budget',
  unbudgeted: 'No cap set',
  inactive: 'No spend'
});

export function renderBudgetsView({
  summaryContainer,
  listContainer,
  transactions,
  budgets,
  settings,
  activeMonth,
  onSaveLimit
}) {
  const currency = settings.currency;
  const monthTx = filterByMonth(transactions, activeMonth);
  const status = computeBudgetStatus(
    monthTx,
    budgets,
    settings.budgetAlertThreshold
  );

  if (summaryContainer) {
    summaryContainer.innerHTML = `
      <article class="kpi-card" style="--accent: var(--color-primary)">
        <span class="kpi-label">Total Budget</span>
        <div class="kpi-value">${escapeHtml(formatCurrency(status.totalBudget, currency))}</div>
        <div class="kpi-meta"><span>Combined monthly cap</span></div>
      </article>
      <article class="kpi-card" style="--accent: var(--color-expense)">
        <span class="kpi-label">Spent So Far</span>
        <div class="kpi-value">${escapeHtml(formatCurrency(status.totalSpent, currency))}</div>
        <div class="kpi-meta"><span>${escapeHtml(formatPercent(status.overallUtilization, 1))} utilized</span></div>
      </article>
      <article class="kpi-card" style="--accent: var(--color-income)">
        <span class="kpi-label">${status.totalRemaining >= 0 ? 'Remaining' : 'Overspent By'}</span>
        <div class="kpi-value">${escapeHtml(formatCurrency(Math.abs(status.totalRemaining), currency))}</div>
        <div class="kpi-meta">
          <span class="delta-pill ${status.totalRemaining >= 0 ? 'positive' : 'negative'}">
            ${status.totalRemaining >= 0 ? 'Within plan' : 'Above plan'}
          </span>
        </div>
      </article>
      <article class="kpi-card" style="--accent: var(--color-warning)">
        <span class="kpi-label">Active Alerts</span>
        <div class="kpi-value">${status.alerts.length}</div>
        <div class="kpi-meta"><span>Threshold: ${settings.budgetAlertThreshold}%</span></div>
      </article>
    `;
  }

  if (!listContainer) return;

  listContainer.innerHTML = status.items
    .map((item) => {
      const pctWidth = Math.min(100, Math.max(0, item.utilization));
      const barColor =
        item.status === 'exceeded'
          ? 'var(--color-expense)'
          : item.status === 'warning'
            ? 'var(--color-warning)'
            : item.color;
      const badgeClass = `badge-status-${item.status}`;
      const badgeText = STATUS_LABELS[item.status] || 'Active';

      return `
        <div class="budget-card">
          <div class="budget-head">
            <div class="budget-cat-info">
              <div class="cat-avatar" style="background:${escapeHtml(item.color)}">${escapeHtml(item.shortCode)}</div>
              <div>
                <div class="budget-cat-name">${escapeHtml(item.label)}</div>
                <span class="badge ${badgeClass}">${escapeHtml(badgeText)}</span>
              </div>
            </div>
            <form class="budget-limit-form" data-category="${escapeHtml(item.category)}">
              <label class="sr-only" for="budget-${escapeHtml(item.category)}">${escapeHtml(item.label)} monthly limit in INR</label>
              <input
                id="budget-${escapeHtml(item.category)}"
                class="input-control budget-limit-input"
                type="number"
                min="0"
                step="100"
                value="${escapeHtml(item.limit)}"
                title="Monthly cap in INR"
              />
              <button type="submit" class="btn btn-secondary btn-sm">Save</button>
            </form>
          </div>
          <div class="progress-track" aria-label="${escapeHtml(item.label)} utilization ${escapeHtml(formatPercent(item.utilization, 0))}">
            <div class="progress-fill" style="width:${pctWidth}%; background:${barColor}"></div>
          </div>
          <div class="budget-foot">
            <span>Spent: <strong>${escapeHtml(formatCurrency(item.spent, currency))}</strong> (${escapeHtml(formatPercent(item.utilization, 0))})</span>
            <span>${
              item.limit === 0
                ? 'Cap disabled'
                : item.remaining >= 0
                  ? `${escapeHtml(formatCurrency(item.remaining, currency))} left`
                  : `${escapeHtml(formatCurrency(Math.abs(item.remaining), currency))} over`
            }</span>
          </div>
        </div>
      `;
    })
    .join('');

  listContainer.onsubmit = (event) => {
    const form = event.target.closest('form.budget-limit-form');
    if (!form) return;
    event.preventDefault();
    const category = form.dataset.category;
    const input = form.querySelector('input');
    if (typeof onSaveLimit === 'function') {
      onSaveLimit(category, input ? input.value : 0);
    }
  };
}
