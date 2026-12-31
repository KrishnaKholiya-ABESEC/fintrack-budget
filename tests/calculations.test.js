import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  computeBudgetStatus,
  computeCategoryBreakdown,
  computeDailyExpenseTrend,
  computeDeltaPercent,
  computeInsights,
  computeMonthlyCashflow,
  computeSummary,
  filterByMonth,
  queryTransactions
} from '../src/js/calculations.js';

const SAMPLE = [
  { id: '1', date: '2026-11-01', type: 'income', category: 'stipend', amount: 25000, description: 'Stipend Nov', paymentMethod: 'bank' },
  { id: '2', date: '2026-11-05', type: 'expense', category: 'housing', amount: 8500, description: 'PG Rent Nov', paymentMethod: 'upi' },
  { id: '3', date: '2026-12-01', type: 'income', category: 'stipend', amount: 30000, description: 'Stipend Dec', paymentMethod: 'bank' },
  { id: '4', date: '2026-12-03', type: 'expense', category: 'housing', amount: 8500, description: 'PG Rent Dec', paymentMethod: 'upi' },
  { id: '5', date: '2026-12-07', type: 'expense', category: 'groceries', amount: 4200, description: 'Grocery Haul', paymentMethod: 'card' },
  { id: '6', date: '2026-12-10', type: 'expense', category: 'subscriptions', amount: 900, description: 'Cloud & Music', paymentMethod: 'card' }
];

describe('calculations', () => {
  it('computes summary totals, net balance, and savings rate', () => {
    const dec = filterByMonth(SAMPLE, '2026-12');
    const summary = computeSummary(dec);
    assert.equal(summary.income, 30000);
    assert.equal(summary.expense, 13600);
    assert.equal(summary.netBalance, 16400);
    assert.equal(summary.savingsRate, 54.7);
    assert.equal(summary.incomeCount, 1);
    assert.equal(summary.expenseCount, 3);
  });

  it('handles zero income gracefully in savings rate', () => {
    const summary = computeSummary([
      { type: 'expense', amount: 500, category: 'dining', date: '2026-12-01' }
    ]);
    assert.equal(summary.netBalance, -500);
    assert.equal(summary.savingsRate, 0);
  });

  it('computes category breakdown sorted descending with shares', () => {
    const dec = filterByMonth(SAMPLE, '2026-12');
    const breakdown = computeCategoryBreakdown(dec, 'expense');
    assert.equal(breakdown.length, 3);
    assert.equal(breakdown[0].category, 'housing');
    assert.equal(breakdown[0].amount, 8500);
    assert.equal(breakdown[1].category, 'groceries');
    assert.ok(breakdown[0].share > breakdown[1].share);
  });

  it('builds a multi-month cashflow series', () => {
    const series = computeMonthlyCashflow(SAMPLE, '2026-12', 3);
    assert.equal(series.length, 3);
    assert.equal(series[0].monthKey, '2026-10');
    assert.equal(series[1].income, 25000);
    assert.equal(series[2].expense, 13600);
    assert.equal(series[2].net, 16400);
  });

  it('tracks cumulative daily expense trend', () => {
    const dec = filterByMonth(SAMPLE, '2026-12');
    const trend = computeDailyExpenseTrend(dec, '2026-12');
    assert.equal(trend.length, 31);
    assert.equal(trend[2].cumulative, 8500); // Day 3
    assert.equal(trend[6].cumulative, 12700); // Day 7
    assert.equal(trend[30].cumulative, 13600); // Month end
  });

  it('evaluates budget utilization and alert states', () => {
    const dec = filterByMonth(SAMPLE, '2026-12');
    const status = computeBudgetStatus(
      dec,
      { housing: 9500, groceries: 5000, subscriptions: 800 },
      80
    );
    const housing = status.items.find((i) => i.category === 'housing');
    const groceries = status.items.find((i) => i.category === 'groceries');
    const subs = status.items.find((i) => i.category === 'subscriptions');

    assert.equal(housing.status, 'warning'); // 89.5%
    assert.equal(groceries.status, 'warning'); // 84%
    assert.equal(subs.status, 'exceeded'); // 900 > 800
    assert.equal(status.alerts.length, 3);
  });

  it('filters, searches, and sorts transactions cleanly', () => {
    const res = queryTransactions(SAMPLE, {
      monthKey: '2026-12',
      search: 'grocery',
      type: 'expense',
      sortBy: 'amount',
      sortDir: 'desc'
    });
    assert.equal(res.length, 1);
    assert.equal(res[0].id, '5');

    const sorted = queryTransactions(SAMPLE, {
      monthKey: '2026-12',
      type: 'expense',
      sortBy: 'amount',
      sortDir: 'asc'
    });
    assert.deepEqual(
      sorted.map((t) => t.amount),
      [900, 4200, 8500]
    );
  });

  it('computes month-over-month deltas and insights', () => {
    const dec = filterByMonth(SAMPLE, '2026-12');
    const insights = computeInsights(dec, SAMPLE, '2026-12');
    assert.equal(insights.topCategory.category, 'housing');
    assert.equal(insights.largestExpense.amount, 8500);
    assert.equal(computeDeltaPercent(30000, 25000), 20);
    assert.equal(insights.paymentTotals.upi, 8500);
    assert.equal(insights.paymentTotals.card, 5100);
  });
});
