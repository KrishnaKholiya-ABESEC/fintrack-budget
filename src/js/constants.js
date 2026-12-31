/**
 * Application-wide constants for FinTrack.
 * Centralizing categories, currency formats, and storage keys keeps
 * validation, calculations, and UI rendering strictly in sync.
 */

export const STORAGE_KEYS = Object.freeze({
  TRANSACTIONS: 'fintrack.v1.transactions',
  BUDGETS: 'fintrack.v1.budgets',
  GOALS: 'fintrack.v1.goals',
  SETTINGS: 'fintrack.v1.settings',
  DEMO_SEEDED: 'fintrack.v1.demoSeeded'
});

/**
 * Supported display currencies.
 * Conversion rates are approximate static reference multipliers relative to INR
 * so switching currency updates display values seamlessly offline.
 */
export const CURRENCIES = Object.freeze({
  INR: {
    code: 'INR',
    symbol: '₹',
    label: 'Indian Rupee (INR)',
    locale: 'en-IN',
    rateFromINR: 1
  },
  USD: {
    code: 'USD',
    symbol: '$',
    label: 'US Dollar (USD)',
    locale: 'en-US',
    rateFromINR: 0.012
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    label: 'Euro (EUR)',
    locale: 'en-IE',
    rateFromINR: 0.011
  }
});

export const DEFAULT_CURRENCY = 'INR';

/**
 * Transaction categories with consistent colors and simple icon identifiers.
 * Colors are chosen to remain distinct on both light and dark surfaces.
 */
export const EXPENSE_CATEGORIES = Object.freeze([
  { id: 'housing', label: 'Housing & Rent', color: '#4f46e5', shortCode: 'HM' },
  { id: 'groceries', label: 'Groceries', color: '#059669', shortCode: 'GR' },
  { id: 'dining', label: 'Dining & Coffee', color: '#d97706', shortCode: 'DN' },
  { id: 'transit', label: 'Transit & Fuel', color: '#0284c7', shortCode: 'TR' },
  { id: 'education', label: 'Books & Courses', color: '#7c3aed', shortCode: 'ED' },
  { id: 'utilities', label: 'Bills & Utilities', color: '#0d9488', shortCode: 'UT' },
  { id: 'subscriptions', label: 'Subscriptions', color: '#db2777', shortCode: 'SB' },
  { id: 'health', label: 'Health & Fitness', color: '#16a34a', shortCode: 'HL' },
  { id: 'shopping', label: 'Shopping & Gear', color: '#e11d48', shortCode: 'SH' },
  { id: 'other_expense', label: 'Other Expense', color: '#64748b', shortCode: 'OT' }
]);

export const INCOME_CATEGORIES = Object.freeze([
  { id: 'stipend', label: 'Stipend / Salary', color: '#10b981', shortCode: 'SL' },
  { id: 'freelance', label: 'Freelance', color: '#6366f1', shortCode: 'FL' },
  { id: 'scholarship', label: 'Scholarship', color: '#0ea5e9', shortCode: 'SC' },
  { id: 'refund', label: 'Cashback & Refund', color: '#14b8a6', shortCode: 'RF' },
  { id: 'gift', label: 'Family / Gift', color: '#f59e0b', shortCode: 'GF' },
  { id: 'other_income', label: 'Other Income', color: '#64748b', shortCode: 'OI' }
]);

export const ALL_CATEGORIES = Object.freeze([
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES
]);

export const CATEGORY_MAP = Object.freeze(
  Object.fromEntries(ALL_CATEGORIES.map((cat) => [cat.id, cat]))
);

export const EXPENSE_CATEGORY_IDS = Object.freeze(
  EXPENSE_CATEGORIES.map((cat) => cat.id)
);

export const INCOME_CATEGORY_IDS = Object.freeze(
  INCOME_CATEGORIES.map((cat) => cat.id)
);

export const TRANSACTION_TYPES = Object.freeze({
  INCOME: 'income',
  EXPENSE: 'expense'
});

export const PAYMENT_METHODS = Object.freeze([
  { id: 'upi', label: 'UPI' },
  { id: 'card', label: 'Debit / Credit Card' },
  { id: 'bank', label: 'Bank Transfer' },
  { id: 'cash', label: 'Cash' }
]);

/**
 * Default monthly budgets (in INR) suited to a student or early-career earner.
 */
export const DEFAULT_BUDGETS = Object.freeze({
  housing: 9500,
  groceries: 5000,
  dining: 2500,
  transit: 2000,
  education: 2000,
  utilities: 1500,
  subscriptions: 800,
  health: 1200,
  shopping: 2500,
  other_expense: 1000
});

/**
 * One-click recurring presets to speed up repetitive entry.
 */
export const QUICK_PRESETS = Object.freeze([
  {
    label: 'PG Rent',
    type: 'expense',
    category: 'housing',
    amount: 8500,
    description: 'Monthly PG rent',
    paymentMethod: 'upi'
  },
  {
    label: 'Metro Pass',
    type: 'expense',
    category: 'transit',
    amount: 1200,
    description: 'Metro smart card recharge',
    paymentMethod: 'upi'
  },
  {
    label: 'Mobile & Wi-Fi',
    type: 'expense',
    category: 'utilities',
    amount: 999,
    description: 'Broadband & mobile plan',
    paymentMethod: 'upi'
  },
  {
    label: 'Stipend',
    type: 'income',
    category: 'stipend',
    amount: 25000,
    description: 'Monthly internship stipend',
    paymentMethod: 'bank'
  }
]);

export const DEFAULT_SETTINGS = Object.freeze({
  currency: DEFAULT_CURRENCY,
  theme: 'light',
  convertAmountsOnCurrencySwitch: false,
  monthlyIncomeTarget: 35000,
  budgetAlertThreshold: 80
});
