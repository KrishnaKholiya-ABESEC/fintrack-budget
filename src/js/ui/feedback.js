/**
 * Toast notifications and accessible modal dialog controller.
 * All dynamic text is escaped via textContent or escapeHtml.
 */

import { escapeHtml } from '../formatters.js';

let activeKeyHandler = null;
let lastFocusedEl = null;

/**
 * Display a transient toast notification in the corner stack.
 */
export function showToast(message, variant = 'info', durationMs = 3200) {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const toast = document.createElement('div');
  toast.className = `toast ${variant}`;
  toast.setAttribute('role', 'status');
  toast.textContent = String(message);
  root.appendChild(toast);

  window.setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(12px)';
    toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
    window.setTimeout(() => toast.remove(), 200);
  }, durationMs);
}

/**
 * Open the reusable modal dialog with escaped title and supplied body markup.
 * Returns { body, close } for wiring event listeners.
 */
export function openModal(title, bodyHtml, onClose) {
  const root = document.getElementById('modal-root');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  const closeBtn = document.getElementById('modal-close-btn');

  if (!root || !titleEl || !bodyEl) return null;

  lastFocusedEl = document.activeElement;
  titleEl.textContent = String(title);
  bodyEl.innerHTML = bodyHtml;
  root.hidden = false;

  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    bodyEl.innerHTML = '';
    if (activeKeyHandler) {
      document.removeEventListener('keydown', activeKeyHandler);
      activeKeyHandler = null;
    }
    if (typeof onClose === 'function') onClose();
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  };

  if (closeBtn) {
    closeBtn.onclick = close;
  }

  root.onclick = (event) => {
    if (event.target === root) close();
  };

  if (activeKeyHandler) {
    document.removeEventListener('keydown', activeKeyHandler);
  }
  activeKeyHandler = (event) => {
    if (event.key === 'Escape') close();
  };
  document.addEventListener('keydown', activeKeyHandler);

  // Move focus into the first interactive element in the dialog
  window.requestAnimationFrame(() => {
    const firstInput = bodyEl.querySelector('input, select, textarea, button');
    if (firstInput) firstInput.focus();
  });

  return { body: bodyEl, close };
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root && !root.hidden) {
    const closeBtn = document.getElementById('modal-close-btn');
    if (closeBtn) closeBtn.click();
  }
}

/**
 * Show an accessible confirmation modal replacing native window.confirm.
 */
export function openConfirmModal({
  title = 'Confirm action',
  message = 'Are you sure?',
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm
}) {
  const btnClass = danger ? 'btn btn-danger' : 'btn btn-primary';
  const modal = openModal(
    title,
    `
      <p style="color: var(--text-secondary); margin-bottom: var(--space-5); line-height: 1.55;">
        ${escapeHtml(message)}
      </p>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="button" class="${btnClass}" data-action="confirm">${escapeHtml(confirmLabel)}</button>
      </div>
    `
  );

  if (!modal) return;
  modal.body.querySelector('[data-action="cancel"]').onclick = modal.close;
  modal.body.querySelector('[data-action="confirm"]').onclick = () => {
    modal.close();
    if (typeof onConfirm === 'function') onConfirm();
  };
}
