/**
 * Transactions ledger renderer with search, filter summary strip,
 * escaped table rows, and edit/delete row actions.
 */

import { computeSummary } from '../calculations.js';
import { ALL_CATEGORIES } from '../constants.js';
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  getCategoryMeta
} from '../formatters.js';

/**
 * Populate the category filter dropdown once (keeping "All categories" first).
 */
export function populateCategoryFilter(selectEl) {
  if (!selectEl) return;
  const current = selectEl.value || 'all';
  selectEl.innerHTML =
    '<option value="all">All categories</option>' +
    ALL_CATEGORIES.map(
      (cat) =>
        `<option value="${escapeHtml(cat.id)}">${escapeHtml(cat.label)}</option>`
    ).join('');
  selectEl.value = current;
}

/**
 * Render the filtered transaction ledger and its summary bar.
 */
export function renderTransactionsView({
  summaryContainer,
  tableContainer,
  transactions,
  currency,
  onEdit,
  onDelete
}) {
  const stats = computeSummary(transactions);

  if (summaryContainer) {
    summaryContainer.innerHTML = `
      <span>Showing <strong>${stats.transactionCount}</strong> ${stats.transactionCount === 1 ? 'entry' : 'entries'}</span>
      <span>Income: <strong style="color: var(--color-income)">${escapeHtml(formatCurrency(stats.income, currency))}</strong></span>
      <span>Expenses: <strong style="color: var(--color-expense)">${escapeHtml(formatCurrency(stats.expense, currency))}</strong></span>
      <span>Net: <strong>${escapeHtml(formatCurrency(stats.netBalance, currency, { showSign: true }))}</strong></span>
    `;
  }

  if (!tableContainer) return;

  if (!transactions.length) {
    tableContainer.innerHTML = `
      <div class="empty-state">
        <strong>No matching transactions</strong>
        Try adjusting your search or filters, or add a new transaction to get started.
      </div>
    `;
    return;
  }

  const rowsHtml = transactions
    .map((tx) => {
      const cat = getCategoryMeta(tx.category);
      const isIncome = tx.type === 'income';
      const signed = isIncome ? tx.amount : -tx.amount;
      return `
        <tr>
          <td style="white-space: nowrap;">${escapeHtml(formatDate(tx.date))}</td>
          <td>
            <div class="tx-desc-cell">
              <span class="tx-desc-title">${escapeHtml(tx.description)}</span>
              ${tx.notes ? `<span class="tx-desc-note" title="${escapeHtml(tx.notes)}">${escapeHtml(tx.notes)}</span>` : ''}
            </div>
          </td>
          <td>
            <span class="badge badge-cat">
              <span class="badge-dot" style="background:${escapeHtml(cat.color)}"></span>
              ${escapeHtml(cat.label)}
            </span>
          </td>
          <td>
            <span class="badge badge-method">${escapeHtml(tx.paymentMethod || 'upi')}</span>
          </td>
          <td class="col-right">
            <span class="tx-amount ${isIncome ? 'income' : 'expense'}">
              ${escapeHtml(formatCurrency(signed, currency, { showSign: true }))}
            </span>
          </td>
          <td class="col-right">
            <div class="row-actions">
              <button
                type="button"
                class="icon-btn icon-btn-sm"
                data-action="edit"
                data-id="${escapeHtml(tx.id)}"
                title="Edit transaction"
                aria-label="Edit ${escapeHtml(tx.description)}"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </button>
              <button
                type="button"
                class="icon-btn icon-btn-sm danger"
                data-action="delete"
                data-id="${escapeHtml(tx.id)}"
                title="Delete transaction"
                aria-label="Delete ${escapeHtml(tx.description)}"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                </svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  tableContainer.innerHTML = `
    <table class="tx-table">
      <thead>
        <tr>
          <th>Date</th>
          <th>Description</th>
          <th>Category</th>
          <th>Method</th>
          <th class="col-right">Amount</th>
          <th class="col-right">Actions</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;

  tableContainer.onclick = (event) => {
    const btn = event.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.dataset.id;
    if (btn.dataset.action === 'edit' && typeof onEdit === 'function') {
      onEdit(id);
    } else if (btn.dataset.action === 'delete' && typeof onDelete === 'function') {
      onDelete(id);
    }
  };
}
