import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  exportBackupToJson,
  exportTransactionsToCsv,
  importBackupFromJson,
  importTransactionsFromCsv,
  parseCsvRows
} from '../src/js/io.js';

describe('CSV import/export', () => {
  it('parses quoted fields, escaped quotes, and CRLF line endings', () => {
    const csv = 'date,type,category,description,amount\r\n2026-12-01,expense,dining,"Coffee, ""Large""",240\r\n';
    const rows = parseCsvRows(csv);
    assert.equal(rows.length, 2);
    assert.equal(rows[1][3], 'Coffee, "Large"');
    assert.equal(rows[1][4], '240');
  });

  it('round-trips transactions through CSV safely including formula-like descriptions', () => {
    const original = [
      {
        id: 't1',
        date: '2026-12-05',
        type: 'expense',
        category: 'groceries',
        description: 'Milk, Bread & Eggs',
        amount: 320.5,
        paymentMethod: 'upi',
        notes: '=SUM(A1:A2)'
      },
      {
        id: 't2',
        date: '2026-12-06',
        type: 'income',
        category: 'freelance',
        description: 'API integration',
        amount: 9500,
        paymentMethod: 'bank',
        notes: 'Sprint milestone'
      }
    ];

    const csv = exportTransactionsToCsv(original);
    // Formula prefix must be neutralized in raw CSV output
    assert.ok(csv.includes("'=SUM(A1:A2)"));

    const imported = importTransactionsFromCsv(csv);
    assert.equal(imported.errors.length, 0);
    assert.equal(imported.transactions.length, 2);
    assert.equal(imported.transactions[0].description, 'Milk, Bread & Eggs');
    assert.equal(imported.transactions[0].notes, '=SUM(A1:A2)');
    assert.equal(imported.transactions[1].amount, 9500);
  });

  it('reports invalid CSV rows while importing valid ones', () => {
    const csv = [
      'date,type,category,description,amount',
      '2026-12-01,expense,transit,Metro pass,1200',
      'not-a-date,expense,transit,Bad row,500',
      '2026-12-02,expense,dining,Zero amount,0'
    ].join('\n');

    const result = importTransactionsFromCsv(csv);
    assert.equal(result.totalRows, 3);
    assert.equal(result.transactions.length, 1);
    assert.equal(result.errors.length, 2);
  });

  it('rejects CSV missing required columns', () => {
    const result = importTransactionsFromCsv('foo,bar\n1,2');
    assert.equal(result.transactions.length, 0);
    assert.match(result.errors[0], /Missing required CSV columns/);
  });
});

describe('JSON backup import/export', () => {
  it('round-trips full backup payload', () => {
    const json = exportBackupToJson({
      transactions: [
        {
          id: 'tx_1',
          date: '2026-12-10',
          type: 'income',
          category: 'stipend',
          description: 'Internship stipend',
          amount: 28000,
          paymentMethod: 'bank',
          notes: ''
        }
      ],
      budgets: { housing: 9000, groceries: 4500 },
      goals: [
        {
          id: 'goal_1',
          name: 'Laptop Fund',
          targetAmount: 75000,
          savedAmount: 30000,
          deadline: '2027-09-01'
        }
      ],
      settings: { currency: 'INR', theme: 'dark' }
    });

    const restored = importBackupFromJson(json);
    assert.equal(restored.ok, true);
    assert.equal(restored.transactions.length, 1);
    assert.equal(restored.budgets.housing, 9000);
    assert.equal(restored.goals[0].name, 'Laptop Fund');
    assert.equal(restored.errors.length, 0);
  });

  it('handles malformed JSON gracefully', () => {
    const restored = importBackupFromJson('{not valid json');
    assert.equal(restored.ok, false);
    assert.ok(restored.errors.length > 0);
  });
});
