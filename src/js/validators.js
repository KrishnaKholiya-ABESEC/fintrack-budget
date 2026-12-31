/**
 * Input validation and sanitization helpers.
 * Every user-supplied transaction, budget, or savings goal passes through
 * these pure functions before entering application state or storage.
 */

import {
  EXPENSE_CATEGORY_IDS,
  INCOME_CATEGORY_IDS,
  PAYMENT_METHODS,
  TRANSACTION_TYPES
} from './constants.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PAYMENT_METHOD_IDS = new Set(PAYMENT_METHODS.map((m) => m.id));
const MAX_AMOUNT = 100_000_000;
const MAX_DESCRIPTION_LENGTH = 120;
const MAX_NOTES_LENGTH = 300;
const MAX_GOAL_NAME_LENGTH = 60;

/**
 * Trim whitespace and strip ASCII control characters from free-text input.
 * HTML escaping is applied separately at render time.
 */
export function sanitizeText(value, maxLength = MAX_DESCRIPTION_LENGTH) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Validate an ISO calendar date string (YYYY-MM-DD) and verify that it
 * represents a real calendar date (e.g., reject 2026-02-30).
 */
export function isValidISODate(dateStr) {
  if (typeof dateStr !== 'string' || !ISO_DATE_RE.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Parse and validate a positive monetary amount rounded to 2 decimal places.
 */
export function parseValidAmount(raw) {
  if (raw === '' || raw === null || raw === undefined) return NaN;
  const cleaned = typeof raw === 'string' ? raw.replace(/[,₹$€\s]/g, '') : raw;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0 || num > MAX_AMOUNT) return NaN;
  return Math.round(num * 100) / 100;
}

/**
 * Return allowed category IDs for a given transaction type.
 */
export function getCategoryIdsForType(type) {
  return type === TRANSACTION_TYPES.INCOME
    ? INCOME_CATEGORY_IDS
    : EXPENSE_CATEGORY_IDS;
}

/**
 * Validate a transaction object and return either { ok: true, value }
 * or { ok: false, errors: Record<string, string> }.
 */
export function validateTransaction(input) {
  const errors = {};
  const source = input && typeof input === 'object' ? input : {};

  const type = String(source.type || '').trim().toLowerCase();
  if (type !== TRANSACTION_TYPES.INCOME && type !== TRANSACTION_TYPES.EXPENSE) {
    errors.type = 'Transaction type must be income or expense.';
  }

  const amount = parseValidAmount(source.amount);
  if (Number.isNaN(amount)) {
    errors.amount = 'Enter a valid amount greater than 0.';
  }

  const category = String(source.category || '').trim();
  const allowedCategories =
    type === TRANSACTION_TYPES.INCOME
      ? INCOME_CATEGORY_IDS
      : EXPENSE_CATEGORY_IDS;
  if (!allowedCategories.includes(category)) {
    errors.category = 'Choose a valid category for the selected type.';
  }

  const date = String(source.date || '').trim();
  if (!isValidISODate(date)) {
    errors.date = 'Choose a valid date in YYYY-MM-DD format.';
  }

  const description = sanitizeText(source.description, MAX_DESCRIPTION_LENGTH);
  if (!description) {
    errors.description = 'Description is required.';
  }

  const notes = sanitizeText(source.notes || '', MAX_NOTES_LENGTH);
  const rawMethod = String(source.paymentMethod || 'upi').trim().toLowerCase();
  const paymentMethod = PAYMENT_METHOD_IDS.has(rawMethod) ? rawMethod : 'upi';

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      type,
      amount,
      category,
      date,
      description,
      notes,
      paymentMethod
    }
  };
}

/**
 * Validate a monthly category budget limit (0 disables alerting for the category).
 */
export function validateBudgetLimit(category, rawLimit) {
  if (!EXPENSE_CATEGORY_IDS.includes(category)) {
    return { ok: false, error: 'Unknown expense category.' };
  }
  const cleaned =
    typeof rawLimit === 'string' ? rawLimit.replace(/[,₹$€\s]/g, '') : rawLimit;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0 || num > MAX_AMOUNT) {
    return { ok: false, error: 'Budget limit must be between 0 and 100,000,000.' };
  }
  return { ok: true, value: Math.round(num * 100) / 100 };
}

/**
 * Validate a savings goal entry.
 */
export function validateGoal(input) {
  const errors = {};
  const source = input && typeof input === 'object' ? input : {};

  const name = sanitizeText(source.name, MAX_GOAL_NAME_LENGTH);
  if (!name) {
    errors.name = 'Goal name is required.';
  }

  const targetAmount = parseValidAmount(source.targetAmount);
  if (Number.isNaN(targetAmount)) {
    errors.targetAmount = 'Target amount must be greater than 0.';
  }

  const rawSaved =
    source.savedAmount === '' || source.savedAmount === undefined
      ? 0
      : source.savedAmount;
  const savedNum = Number(
    typeof rawSaved === 'string' ? rawSaved.replace(/[,₹$€\s]/g, '') : rawSaved
  );
  if (!Number.isFinite(savedNum) || savedNum < 0 || savedNum > MAX_AMOUNT) {
    errors.savedAmount = 'Saved amount must be 0 or greater.';
  }

  const deadline = String(source.deadline || '').trim();
  if (deadline && !isValidISODate(deadline)) {
    errors.deadline = 'Enter a valid target date.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      targetAmount,
      savedAmount: Math.round(savedNum * 100) / 100,
      deadline
    }
  };
}

/**
 * Generate a collision-resistant identifier with an optional prefix.
 */
export function generateId(prefix = 'tx') {
  const timePart = Date.now().toString(36);
  const randPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${timePart}_${randPart}`;
}
