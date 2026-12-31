/**
 * Pure financial aggregation and analytics helpers.
 * No DOM or storage dependencies so every formula is deterministic and testable.
 */

import { EXPENSE_CATEGORIES, TRANSACTION_TYPES } from './constants.js';
import {
  formatMonthLabel,
  getCategoryMeta,
  shiftMonthKey,
  toMonthKey
} from './formatters.js';

/**
 * Filter transactions matching a specific YYYY-MM month key.
 */
export function filterByMonth(transactions, monthKey) {
  if (!Array.isArray(transactions)) return [];
  if (!monthKey || monthKey === 'all') return [...transactions];
  return transactions.filter((tx) => toMonthKey(tx.date) === monthKey);
}

/**
 * Calculate total income, total expense, net balance, and savings rate.
 */
export function computeSummary(transactions) {
  let income = 0;
  let expense = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const tx of transactions || []) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === TRANSACTION_TYPES.INCOME) {
      income += amt;
      incomeCount += 1;
    } else if (tx.type === TRANSACTION_TYPES.EXPENSE) {
      expense += amt;
      expenseCount += 1;
    }
  }

  income = round2(income);
  expense = round2(expense);
  const netBalance = round2(income - expense);
  const savingsRate = income > 0 ? round1(((income - expense) / income) * 100) : 0;

  return {
    income,
    expense,
    netBalance,
    savingsRate,
    transactionCount: incomeCount + expenseCount,
    incomeCount,
    expenseCount
  };
}

/**
 * Compute month-over-month percentage change for a metric.
 */
export function computeDeltaPercent(current, previous) {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return round1(((current - previous) / previous) * 100);
}

/**
 * Group transactions by category and sort descending by total spend/income.
 */
export function computeCategoryBreakdown(
  transactions,
  type = TRANSACTION_TYPES.EXPENSE
) {
  const totals = new Map();
  let grandTotal = 0;

  for (const tx of transactions || []) {
    if (tx.type !== type) continue;
    const amt = Number(tx.amount) || 0;
    if (amt <= 0) continue;
    grandTotal += amt;
    const entry = totals.get(tx.category) || { count: 0, amount: 0 };
    entry.count += 1;
    entry.amount += amt;
    totals.set(tx.category, entry);
  }

  return Array.from(totals.entries())
    .map(([categoryId, data]) => {
      const meta = getCategoryMeta(categoryId);
      const amount = round2(data.amount);
      return {
        category: categoryId,
        label: meta.label,
        color: meta.color,
        shortCode: meta.shortCode,
        amount,
        count: data.count,
        share: grandTotal > 0 ? round1((amount / grandTotal) * 100) : 0
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

/**
 * Build a multi-month income vs. expense cashflow series ending at endMonthKey.
 */
export function computeMonthlyCashflow(transactions, endMonthKey, monthCount = 6) {
  const buckets = new Map();
  const months = [];

  for (let i = monthCount - 1; i >= 0; i -= 1) {
    const key = shiftMonthKey(endMonthKey, -i);
    months.push(key);
    buckets.set(key, {
      monthKey: key,
      label: formatMonthLabel(key, 'short'),
      income: 0,
      expense: 0,
      net: 0
    });
  }

  for (const tx of transactions || []) {
    const key = toMonthKey(tx.date);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    const amt = Number(tx.amount) || 0;
    if (tx.type === TRANSACTION_TYPES.INCOME) bucket.income += amt;
    if (tx.type === TRANSACTION_TYPES.EXPENSE) bucket.expense += amt;
  }

  return months.map((key) => {
    const b = buckets.get(key);
    return {
      ...b,
      income: round2(b.income),
      expense: round2(b.expense),
      net: round2(b.income - b.expense)
    };
  });
}

/**
 * Compute cumulative daily expense trend for the selected month.
 */
export function computeDailyExpenseTrend(transactions, monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const daily = new Array(daysInMonth).fill(0);

  for (const tx of transactions || []) {
    if (tx.type !== TRANSACTION_TYPES.EXPENSE) continue;
    if (toMonthKey(tx.date) !== monthKey) continue;
    const day = Number(tx.date.slice(8, 10));
    if (day >= 1 && day <= daysInMonth) {
      daily[day - 1] += Number(tx.amount) || 0;
    }
  }

  let running = 0;
  return daily.map((amount, index) => {
    running += amount;
    return {
      day: index + 1,
      daily: round2(amount),
      cumulative: round2(running)
    };
  });
}

/**
 * Evaluate spending against configured monthly category budgets.
 * Returns each category's utilization, remaining balance, and alert status.
 */
export function computeBudgetStatus(
  monthTransactions,
  budgets = {},
  alertThreshold = 80
) {
  const spendMap = new Map();
  for (const tx of monthTransactions || []) {
    if (tx.type !== TRANSACTION_TYPES.EXPENSE) continue;
    spendMap.set(
      tx.category,
      (spendMap.get(tx.category) || 0) + (Number(tx.amount) || 0)
    );
  }

  let totalBudget = 0;
  let totalSpent = 0;

  const items = EXPENSE_CATEGORIES.map((cat) => {
    const limit = round2(Math.max(0, Number(budgets[cat.id]) || 0));
    const spent = round2(spendMap.get(cat.id) || 0);
    const remaining = round2(limit - spent);
    const utilization = limit > 0 ? round1((spent / limit) * 100) : 0;

    let status = 'ok';
    if (limit === 0) {
      status = spent > 0 ? 'unbudgeted' : 'inactive';
    } else if (spent > limit) {
      status = 'exceeded';
    } else if (utilization >= alertThreshold) {
      status = 'warning';
    }

    totalBudget += limit;
    totalSpent += spent;

    return {
      category: cat.id,
      label: cat.label,
      color: cat.color,
      shortCode: cat.shortCode,
      limit,
      spent,
      remaining,
      utilization,
      status
    };
  });

  const alerts = items.filter(
    (item) => item.status === 'exceeded' || item.status === 'warning'
  );

  return {
    items,
    alerts,
    totalBudget: round2(totalBudget),
    totalSpent: round2(totalSpent),
    totalRemaining: round2(totalBudget - totalSpent),
    overallUtilization:
      totalBudget > 0 ? round1((totalSpent / totalBudget) * 100) : 0
  };
}

/**
 * Filter, search, and sort transactions cleanly without mutating the source array.
 */
export function queryTransactions(transactions, criteria = {}) {
  const {
    monthKey = 'all',
    search = '',
    type = 'all',
    category = 'all',
    sortBy = 'date',
    sortDir = 'desc'
  } = criteria;

  const term = String(search || '').trim().toLowerCase();

  const filtered = (transactions || []).filter((tx) => {
    if (monthKey !== 'all' && toMonthKey(tx.date) !== monthKey) return false;
    if (type !== 'all' && tx.type !== type) return false;
    if (category !== 'all' && tx.category !== category) return false;
    if (term) {
      const catLabel = getCategoryMeta(tx.category).label.toLowerCase();
      const haystack = `${tx.description} ${tx.notes || ''} ${catLabel} ${tx.paymentMethod || ''}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });

  const dir = sortDir === 'asc' ? 1 : -1;

  filtered.sort((a, b) => {
    if (sortBy === 'amount') {
      return (Number(a.amount) - Number(b.amount)) * dir;
    }
    if (sortBy === 'description') {
      return String(a.description).localeCompare(String(b.description)) * dir;
    }
    if (sortBy === 'category') {
      return (
        getCategoryMeta(a.category).label.localeCompare(
          getCategoryMeta(b.category).label
        ) * dir
      );
    }
    // Default: date, tie-break by id
    const dateCmp = String(a.date).localeCompare(String(b.date));
    if (dateCmp !== 0) return dateCmp * dir;
    return String(a.id || '').localeCompare(String(b.id || '')) * dir;
  });

  return filtered;
}

/**
 * Collect all unique YYYY-MM keys present in transactions, plus guaranteed extras.
 */
export function getAvailableMonths(transactions, extras = []) {
  const set = new Set(extras.filter(Boolean));
  for (const tx of transactions || []) {
    if (tx.date && /^\d{4}-\d{2}/.test(tx.date)) {
      set.add(toMonthKey(tx.date));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

/**
 * Compute helpful behavioral insights for the Analytics view.
 */
export function computeInsights(monthTransactions, allTransactions, monthKey) {
  const summary = computeSummary(monthTransactions);
  const breakdown = computeCategoryBreakdown(
    monthTransactions,
    TRANSACTION_TYPES.EXPENSE
  );
  const topCategory = breakdown[0] || null;
  const largestExpense =
    (monthTransactions || [])
      .filter((tx) => tx.type === TRANSACTION_TYPES.EXPENSE)
      .sort((a, b) => Number(b.amount) - Number(a.amount))[0] || null;

  const [year, month] = monthKey.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const avgDailySpend = round2(summary.expense / Math.max(1, daysInMonth));

  const prevMonthKey = shiftMonthKey(monthKey, -1);
  const prevSummary = computeSummary(filterByMonth(allTransactions, prevMonthKey));

  const paymentTotals = {};
  for (const tx of monthTransactions || []) {
    if (tx.type !== TRANSACTION_TYPES.EXPENSE) continue;
    const method = tx.paymentMethod || 'upi';
    paymentTotals[method] = round2((paymentTotals[method] || 0) + Number(tx.amount));
  }

  return {
    summary,
    prevSummary,
    expenseDelta: computeDeltaPercent(summary.expense, prevSummary.expense),
    incomeDelta: computeDeltaPercent(summary.income, prevSummary.income),
    topCategory,
    largestExpense,
    avgDailySpend,
    daysInMonth,
    paymentTotals
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}
