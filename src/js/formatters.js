/**
 * Formatting and safe escaping utilities for HTML, CSV, currencies, and dates.
 * Kept pure (no DOM access) so they can be unit tested directly in Node.
 */

import { CATEGORY_MAP, CURRENCIES, DEFAULT_CURRENCY } from './constants.js';

const HTML_ESCAPE_MAP = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
});

/**
 * Escape arbitrary text before interpolating into HTML templates to prevent XSS.
 */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

/**
 * Escape a single CSV cell per RFC 4180 and neutralize formula-injection prefixes
 * (=, +, -, @, tab, CR) so exported spreadsheets cannot execute untrusted formulas.
 */
export function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Format a numeric INR amount into the selected display currency.
 */
export function formatCurrency(
  amountInBase,
  currencyCode = DEFAULT_CURRENCY,
  options = {}
) {
  const currency = CURRENCIES[currencyCode] || CURRENCIES[DEFAULT_CURRENCY];
  const {
    compact = false,
    showSign = false,
    convert = true,
    maximumFractionDigits
  } = options;

  const numeric = Number.isFinite(Number(amountInBase)) ? Number(amountInBase) : 0;
  const converted = convert ? numeric * currency.rateFromINR : numeric;
  const absVal = Math.abs(converted);

  const maxDigits =
    maximumFractionDigits !== undefined
      ? maximumFractionDigits
      : currency.code === 'INR' && Math.abs(absVal - Math.round(absVal)) < 0.005
        ? 0
        : 2;

  let formatted;
  try {
    formatted = new Intl.NumberFormat(currency.locale, {
      style: 'currency',
      currency: currency.code,
      notation: compact ? 'compact' : 'standard',
      minimumFractionDigits: compact ? 0 : maxDigits === 0 ? 0 : 2,
      maximumFractionDigits: compact ? 1 : maxDigits
    }).format(absVal);
  } catch {
    formatted = `${currency.symbol}${absVal.toFixed(maxDigits)}`;
  }

  if (numeric < 0) return `-${formatted}`;
  if (showSign && numeric > 0) return `+${formatted}`;
  return formatted;
}

/**
 * Format an ISO date string (YYYY-MM-DD) as a concise human-readable label.
 */
export function formatDate(isoDate, locale = 'en-IN') {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return String(isoDate || '');
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(date);
}

/**
 * Extract YYYY-MM month key from a YYYY-MM-DD date string or Date object.
 */
export function toMonthKey(input = new Date()) {
  if (typeof input === 'string' && /^\d{4}-\d{2}/.test(input)) {
    return input.slice(0, 7);
  }
  const d = input instanceof Date ? input : new Date(input);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * Format a YYYY-MM month key into "Dec 2026" or "December 2026".
 */
export function formatMonthLabel(monthKey, style = 'long') {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return String(monthKey || '');
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat('en-US', {
    month: style,
    year: 'numeric',
    timeZone: 'UTC'
  }).format(date);
}

/**
 * Shift a YYYY-MM month key by a signed integer offset (e.g., -1 for previous month).
 */
export function shiftMonthKey(monthKey, deltaMonths) {
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * Format today's local date as YYYY-MM-DD.
 */
export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Look up a category object safely with a graceful fallback.
 */
export function getCategoryMeta(categoryId) {
  return (
    CATEGORY_MAP[categoryId] || {
      id: categoryId || 'other_expense',
      label: categoryId || 'Uncategorized',
      color: '#64748b',
      shortCode: 'TX'
    }
  );
}

/**
 * Format a percentage cleanly, clamping non-finite values to 0%.
 */
export function formatPercent(value, decimals = 1) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0%';
  return `${num.toFixed(decimals)}%`;
}
