/**
 * Savings goals tracker renderer with progress bars and quick contribution actions.
 */

import {
  escapeHtml,
  formatCurrency,
  formatDate,
  formatPercent
} from '../formatters.js';

export function renderGoalsView({
  container,
  goals,
  currency,
  onContribute,
  onEdit,
  onDelete
}) {
  if (!container) return;

  if (!goals || goals.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <strong>No savings goals yet</strong>
        Create a goal like an emergency fund or laptop upgrade to track your progress.
      </div>
    `;
    return;
  }

  container.innerHTML = goals
    .map((goal) => {
      const target = Math.max(1, Number(goal.targetAmount) || 0);
      const saved = Math.max(0, Number(goal.savedAmount) || 0);
      const pct = Math.min(100, (saved / target) * 100);
      const remaining = Math.max(0, target - saved);
      const achieved = saved >= target;

      return `
        <article class="goal-card">
          <div class="goal-head">
            <div>
              <h3 class="goal-title">${escapeHtml(goal.name)}</h3>
              <p class="goal-deadline">
                ${goal.deadline ? `Target: ${escapeHtml(formatDate(goal.deadline))}` : 'No target date'}
              </p>
            </div>
            <span class="badge ${achieved ? 'badge-status-ok' : 'badge-cat'}">
              ${achieved ? 'Reached' : escapeHtml(formatPercent(pct, 0))}
            </span>
          </div>

          <div class="goal-amounts">
            <strong>${escapeHtml(formatCurrency(saved, currency))}</strong>
            <span style="color: var(--text-muted)"> of ${escapeHtml(formatCurrency(target, currency))}</span>
          </div>

          <div class="progress-track">
            <div class="progress-fill" style="width:${pct}%; background:${achieved ? 'var(--color-income)' : 'var(--color-primary)'}"></div>
          </div>

          <p class="field-help">
            ${achieved ? 'Goal completed! Great discipline.' : `${escapeHtml(formatCurrency(remaining, currency))} remaining`}
          </p>

          <div class="goal-actions">
            <button type="button" class="btn btn-primary btn-sm" data-action="contribute" data-id="${escapeHtml(goal.id)}">
              + Add Funds
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${escapeHtml(goal.id)}">
              Edit
            </button>
            <button type="button" class="btn btn-ghost btn-sm" style="color: var(--color-expense)" data-action="delete" data-id="${escapeHtml(goal.id)}">
              Delete
            </button>
          </div>
        </article>
      `;
    })
    .join('');

  container.onclick = (event) => {
    const btn = event.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.dataset.id;
    if (btn.dataset.action === 'contribute' && onContribute) onContribute(id);
    if (btn.dataset.action === 'edit' && onEdit) onEdit(id);
    if (btn.dataset.action === 'delete' && onDelete) onDelete(id);
  };
}
