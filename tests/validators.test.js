import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  escapeCsvCell,
  escapeHtml,
  formatCurrency,
  formatMonthLabel,
  shiftMonthKey
} from '../src/js/formatters.js';
import {
  isValidISODate,
  parseValidAmount,
  sanitizeText,
  validateBudgetLimit,
  validateGoal,
  validateTransaction
} from '../src/js/validators.js';

describe('validators', () => {
  it('sanitizes control characters and excess whitespace', () => {
    assert.equal(sanitizeText('  Rent\t\nfor   PG\u0007  '), 'Rent for PG');
    assert.equal(sanitizeText('a'.repeat(50), 10).length, 10);
  });

  it('validates real ISO calendar dates', () => {
    assert.equal(isValidISODate('2026-12-31'), true);
    assert.equal(isValidISODate('2024-02-29'), true);
    assert.equal(isValidISODate('2026-02-29'), false);
    assert.equal(isValidISODate('2026-02-30'), false);
    assert.equal(isValidISODate('31-12-2026'), false);
  });

  it('parses valid positive amounts and strips currency symbols', () => {
    assert.equal(parseValidAmount('₹1,250.50'), 1250.5);
    assert.equal(parseValidAmount('99.999'), 100);
    assert.ok(Number.isNaN(parseValidAmount('0')));
    assert.ok(Number.isNaN(parseValidAmount('-200')));
    assert.ok(Number.isNaN(parseValidAmount('abc')));
  });

  it('accepts a valid expense transaction', () => {
    const result = validateTransaction({
      type: 'expense',
      amount: '450.75',
      category: 'groceries',
      date: '2026-12-10',
      description: '  Weekly vegetables  ',
      paymentMethod: 'upi'
    });
    assert.equal(result.ok, true);
    assert.equal(result.value.description, 'Weekly vegetables');
    assert.equal(result.value.amount, 450.75);
  });

  it('rejects mismatched category for transaction type', () => {
    const result = validateTransaction({
      type: 'income',
      amount: 1000,
      category: 'housing',
      date: '2026-12-10',
      description: 'Bad category'
    });
    assert.equal(result.ok, false);
    assert.ok(result.errors.category);
  });

  it('validates budget limits and rejects unknown categories', () => {
    assert.deepEqual(validateBudgetLimit('groceries', '5000'), {
      ok: true,
      value: 5000
    });
    assert.equal(validateBudgetLimit('groceries', -10).ok, false);
    assert.equal(validateBudgetLimit('invalid_cat', 100).ok, false);
  });

  it('validates savings goals', () => {
    const ok = validateGoal({
      name: 'Emergency Fund',
      targetAmount: '45000',
      savedAmount: '12000',
      deadline: '2027-06-30'
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.value.savedAmount, 12000);

    const bad = validateGoal({ name: '', targetAmount: 0, deadline: 'bad' });
    assert.equal(bad.ok, false);
    assert.ok(bad.errors.name);
    assert.ok(bad.errors.targetAmount);
    assert.ok(bad.errors.deadline);
  });
});

describe('formatters', () => {
  it('escapes HTML special characters against XSS', () => {
    assert.equal(
      escapeHtml(`<script>alert("xss") & 'test'</script>`),
      '&lt;script&gt;alert(&quot;xss&quot;) &amp; &#39;test&#39;&lt;/script&gt;'
    );
  });

  it('escapes CSV cells and neutralizes formula injection', () => {
    assert.equal(escapeCsvCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
    assert.equal(escapeCsvCell('Coffee, "large"'), '"Coffee, ""large"""');
    assert.equal(escapeCsvCell('@evil'), "'@evil");
  });

  it('formats INR, USD, and EUR currencies cleanly', () => {
    assert.match(formatCurrency(1000, 'INR'), /1,000/);
    assert.match(formatCurrency(1000, 'USD'), /\$/);
    assert.match(formatCurrency(1000, 'EUR'), /€/);
    assert.equal(formatCurrency(-500, 'INR').startsWith('-'), true);
    assert.equal(formatCurrency(500, 'INR', { showSign: true }).startsWith('+'), true);
  });

  it('shifts and formats month keys across year boundaries', () => {
    assert.equal(shiftMonthKey('2026-01', -1), '2025-12');
    assert.equal(shiftMonthKey('2026-12', 1), '2027-01');
    assert.equal(formatMonthLabel('2026-12', 'short'), 'Dec 2026');
  });
});
