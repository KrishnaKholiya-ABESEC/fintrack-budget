/**
 * CSV & JSON import/export engine.
 * Implements a standalone RFC 4180 CSV parser (supporting quoted fields,
 * escaped quotes, and embedded commas/newlines) with strict row validation.
 */

import { escapeCsvCell } from './formatters.js';
import { generateId, validateBudgetLimit, validateGoal, validateTransaction } from './validators.js';

export const CSV_HEADERS = Object.freeze([
  'date',
  'type',
  'category',
  'description',
  'amount',
  'paymentMethod',
  'notes'
]);

/**
 * Parse a CSV string into an array of row string arrays.
 */
export function parseCsvRows(text) {
  const input = String(text ?? '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  // Push trailing field/row if input did not end with a newline.
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((c) => c.trim() !== ''));
}

/**
 * Serialize transactions to a safe RFC 4180 CSV string.
 */
export function exportTransactionsToCsv(transactions) {
  const lines = [CSV_HEADERS.join(',')];

  for (const tx of transactions || []) {
    const cells = [
      tx.date,
      tx.type,
      tx.category,
      tx.description,
      tx.amount,
      tx.paymentMethod || 'upi',
      tx.notes || ''
    ].map(escapeCsvCell);
    lines.push(cells.join(','));
  }

  return lines.join('\r\n');
}

/**
 * Parse and validate transactions from CSV text.
 * Returns { transactions, errors, totalRows }.
 */
export function importTransactionsFromCsv(csvText) {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return { transactions: [], errors: ['CSV file is empty.'], totalRows: 0 };
  }

  const headerMap = normalizeHeaders(rows[0]);
  const required = ['date', 'type', 'category', 'description', 'amount'];
  const missing = required.filter((col) => headerMap[col] === undefined);

  if (missing.length > 0) {
    return {
      transactions: [],
      errors: [`Missing required CSV columns: ${missing.join(', ')}`],
      totalRows: 0
    };
  }

  const transactions = [];
  const errors = [];

  for (let i = 1; i < rows.length; i += 1) {
    const cells = rows[i];
    const rowNum = i + 1;

    const raw = {
      date: cells[headerMap.date] ?? '',
      type: cells[headerMap.type] ?? '',
      category: cells[headerMap.category] ?? '',
      description: unescapeFormulaPrefix(cells[headerMap.description] ?? ''),
      amount: cells[headerMap.amount] ?? '',
      paymentMethod:
        headerMap.paymentMethod !== undefined
          ? cells[headerMap.paymentMethod]
          : 'upi',
      notes:
        headerMap.notes !== undefined
          ? unescapeFormulaPrefix(cells[headerMap.notes] ?? '')
          : ''
    };

    const result = validateTransaction(raw);
    if (!result.ok) {
      const reason = Object.values(result.errors).join(' ');
      errors.push(`Row ${rowNum}: ${reason}`);
      continue;
    }

    transactions.push({
      id: generateId('csv'),
      ...result.value
    });
  }

  return {
    transactions,
    errors,
    totalRows: Math.max(0, rows.length - 1)
  };
}

/**
 * Export full dashboard backup payload as formatted JSON.
 */
export function exportBackupToJson({ transactions, budgets, goals, settings }) {
  const payload = {
    app: 'FinTrack',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      transactions: transactions || [],
      budgets: budgets || {},
      goals: goals || [],
      settings: settings || {}
    }
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Parse and validate a FinTrack JSON backup file (or raw transaction array).
 */
export function importBackupFromJson(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(String(jsonText ?? ''));
  } catch {
    return {
      ok: false,
      errors: ['Invalid JSON file. Please choose a valid FinTrack backup.']
    };
  }

  const container =
    parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object'
      ? parsed.data
      : Array.isArray(parsed)
        ? { transactions: parsed }
        : parsed;

  if (!container || typeof container !== 'object') {
    return { ok: false, errors: ['JSON backup structure is not recognized.'] };
  }

  const errors = [];
  const validTransactions = [];
  const sourceTx = Array.isArray(container.transactions)
    ? container.transactions
    : [];

  sourceTx.forEach((tx, idx) => {
    const res = validateTransaction(tx);
    if (!res.ok) {
      errors.push(`Transaction #${idx + 1}: ${Object.values(res.errors).join(' ')}`);
      return;
    }
    validTransactions.push({
      id: typeof tx.id === 'string' && tx.id.trim() ? tx.id.trim() : generateId('json'),
      ...res.value
    });
  });

  const validBudgets = {};
  if (container.budgets && typeof container.budgets === 'object') {
    for (const [cat, limit] of Object.entries(container.budgets)) {
      const res = validateBudgetLimit(cat, limit);
      if (res.ok) validBudgets[cat] = res.value;
    }
  }

  const validGoals = [];
  if (Array.isArray(container.goals)) {
    container.goals.forEach((goal) => {
      const res = validateGoal(goal);
      if (res.ok) {
        validGoals.push({
          id:
            typeof goal.id === 'string' && goal.id.trim()
              ? goal.id.trim()
              : generateId('goal'),
          ...res.value
        });
      }
    });
  }

  return {
    ok: true,
    transactions: validTransactions,
    budgets: Object.keys(validBudgets).length > 0 ? validBudgets : null,
    goals: Array.isArray(container.goals) ? validGoals : null,
    errors
  };
}

function normalizeHeaders(headerCells) {
  const map = {};
  headerCells.forEach((raw, idx) => {
    const key = String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, '');
    if (key === 'date') map.date = idx;
    else if (key === 'type') map.type = idx;
    else if (key === 'category') map.category = idx;
    else if (key === 'description' || key === 'title' || key === 'desc') map.description = idx;
    else if (key === 'amount') map.amount = idx;
    else if (key === 'paymentmethod' || key === 'payment' || key === 'method') map.paymentMethod = idx;
    else if (key === 'notes' || key === 'note') map.notes = idx;
  });
  return map;
}

function unescapeFormulaPrefix(value) {
  const str = String(value ?? '');
  return /^'[=+\-@\t\r]/.test(str) ? str.slice(1) : str;
}
