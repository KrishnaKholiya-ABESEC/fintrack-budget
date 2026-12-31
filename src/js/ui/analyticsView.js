/**
 * Analytics insights view renderer showing spending KPIs, category share bars,
 * payment method breakdown, and income composition.
 */

import {
  computeCategoryBreakdown,
  computeInsights,
  filterByMonth
} from '../calculations.js';
import { TRANSACTION_TYPES } from '../constants.js';
import { escapeHtml, formatCurrency, formatPercent } from '../formatters.js';

const METHOD_LABELS = Object.freeze({
  upi: 'UPI',
  card: 'Debit / Credit Card',
  bank: 'Bank Transfer',
  cash: 'Cash'
});

export function renderAnalyticsView({
  insightsContainer,
  expenseBarsContainer,
  secondaryContainer,
  transactions,
  activeMonth,
  currency
}) {
  const monthTx = filterByMonth(transactions, activeMonth);
  const insights = computeInsights(monthTx, transactions, activeMonth);
  const expenseBreakdown = computeCategoryBreakdown(
    monthTx,
    TRANSACTION_TYPES.EXPENSE
  );
  const incomeBreakdown = computeCategoryBreakdown(
    monthTx,
    TRANSACTION_TYPES.INCOME
  );

  if (insightsContainer) {
    insightsContainer.innerHTML = `
      <article class="kpi-card" style="--accent: var(--color-primary)">
        <span class="kpi-label">Avg Daily Spend</span>
        <div class="kpi-value">${escapeHtml(formatCurrency(insights.avgDailySpend, currency))}</div>
        <div class="kpi-meta"><span>Across ${insights.daysInMonth} days</span></div>
      </article>
      <article class="kpi-card" style="--accent: var(--color-expense)">
        <span class="kpi-label">Top Expense Category</span>
        <div class="kpi-value" style="font-size: 1.25rem;">
          ${escapeHtml(insights.topCategory ? insights.topCategory.label : '—')}
        </div>
        <div class="kpi-meta">
          <span>${
            insights.topCategory
              ? `${escapeHtml(formatCurrency(insights.topCategory.amount, currency))} (${escapeHtml(formatPercent(insights.topCategory.share, 0))})`
              : 'No expenses yet'
          }</span>
        </div>
      </article>
      <article class="kpi-card" style="--accent: var(--color-warning)">
        <span class="kpi-label">Largest Single Expense</span>
        <div class="kpi-value">${escapeHtml(formatCurrency(insights.largestExpense ? insights.largestExpense.amount : 0, currency))}</div>
        <div class="kpi-meta">
          <span>${escapeHtml(insights.largestExpense ? insights.largestExpense.description : '—')}</span>
        </div>
      </article>
      <article class="kpi-card" style="--accent: var(--color-income)">
        <span class="kpi-label">Month-over-Month</span>
        <div class="kpi-value" style="font-size: 1.35rem;">
          ${insights.expenseDelta >= 0 ? '+' : ''}${insights.expenseDelta}% spend
        </div>
        <div class="kpi-meta">
          <span>Income: ${insights.incomeDelta >= 0 ? '+' : ''}${insights.incomeDelta}% vs prev mo</span>
        </div>
      </article>
    `;
  }

  if (expenseBarsContainer) {
    if (!expenseBreakdown.length) {
      expenseBarsContainer.innerHTML =
        '<div class="empty-state"><strong>No expense data</strong>Add expenses in this month to analyze category shares.</div>';
    } else {
      expenseBarsContainer.innerHTML = expenseBreakdown
        .map(
          (item) => `
          <div class="stat-bar-row">
            <div class="stat-bar-meta">
              <span>
                <strong>${escapeHtml(item.label)}</strong>
                <span style="color: var(--text-muted)"> &bull; ${item.count} ${item.count === 1 ? 'tx' : 'txs'}</span>
              </span>
              <span class="stat-bar-value">
                ${escapeHtml(formatCurrency(item.amount, currency))} (${escapeHtml(formatPercent(item.share, 1))})
              </span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${Math.min(100, item.share)}%; background:${escapeHtml(item.color)}"></div>
            </div>
          </div>
        `
        )
        .join('');
    }
  }

  if (secondaryContainer) {
    const paymentEntries = Object.entries(insights.paymentTotals).sort(
      (a, b) => b[1] - a[1]
    );
    const totalPayments = paymentEntries.reduce((sum, [, val]) => sum + val, 0);

    const paymentHtml = paymentEntries.length
      ? paymentEntries
          .map(([method, amount]) => {
            const share = totalPayments > 0 ? (amount / totalPayments) * 100 : 0;
            return `
              <div class="stat-bar-row">
                <div class="stat-bar-meta">
                  <span>${escapeHtml(METHOD_LABELS[method] || method.toUpperCase())}</span>
                  <span class="stat-bar-value">${escapeHtml(formatCurrency(amount, currency))} (${escapeHtml(formatPercent(share, 0))})</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width:${Math.min(100, share)}%; background: var(--color-info)"></div>
                </div>
              </div>
            `;
          })
          .join('')
      : '<p class="field-help">No payment method activity recorded.</p>';

    const incomeHtml = incomeBreakdown.length
      ? incomeBreakdown
          .map(
            (item) => `
            <div class="stat-bar-row">
              <div class="stat-bar-meta">
                <span>${escapeHtml(item.label)}</span>
                <span class="stat-bar-value">${escapeHtml(formatCurrency(item.amount, currency))} (${escapeHtml(formatPercent(item.share, 0))})</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${Math.min(100, item.share)}%; background:${escapeHtml(item.color)}"></div>
              </div>
            </div>
          `
          )
          .join('')
      : '<p class="field-help">No income recorded in this month.</p>';

    secondaryContainer.innerHTML = `
      <div>
        <h3 class="sub-heading">Expense by Payment Method</h3>
        <div class="stat-bars">${paymentHtml}</div>
      </div>
      <div>
        <h3 class="sub-heading">Income Sources</h3>
        <div class="stat-bars">${incomeHtml}</div>
      </div>
    `;
  }
}
