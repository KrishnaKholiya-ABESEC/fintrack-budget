/**
 * Realistic 3-month sample dataset for an Indian CS student / early-career earner.
 * Dates are generated relative to the active month so the dashboard always opens
 * with meaningful cashflow trends, budget utilization, and savings goals.
 */

import { DEFAULT_BUDGETS } from './constants.js';
import { shiftMonthKey, toMonthKey } from './formatters.js';

function dateInMonth(monthKey, day) {
  const [year, month] = monthKey.split('-').map(Number);
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const safeDay = String(Math.min(day, maxDay)).padStart(2, '0');
  return `${monthKey}-${safeDay}`;
}

/**
 * Build sample transactions spanning three consecutive months ending in anchorMonth.
 */
export function buildSampleTransactions(anchorMonth = toMonthKey(new Date())) {
  const m0 = anchorMonth; // Current month
  const m1 = shiftMonthKey(anchorMonth, -1); // Last month
  const m2 = shiftMonthKey(anchorMonth, -2); // Two months ago

  const raw = [
    // --- Two months ago (m2) ---
    { m: m2, d: 1, type: 'income', category: 'stipend', amount: 25000, description: 'Engineering internship stipend', paymentMethod: 'bank', notes: 'Direct NEFT credit' },
    { m: m2, d: 3, type: 'expense', category: 'housing', amount: 8500, description: 'PG rent & maintenance', paymentMethod: 'upi', notes: 'Monthly accommodation' },
    { m: m2, d: 5, type: 'expense', category: 'utilities', amount: 999, description: 'Fiber broadband & mobile', paymentMethod: 'upi', notes: '300 Mbps + 5G plan' },
    { m: m2, d: 6, type: 'expense', category: 'transit', amount: 1200, description: 'Metro card monthly pass', paymentMethod: 'upi', notes: 'College & office commute' },
    { m: m2, d: 8, type: 'expense', category: 'groceries', amount: 2150, description: 'DMart pantry essentials', paymentMethod: 'card', notes: 'Rice, dal, oats, dairy' },
    { m: m2, d: 10, type: 'expense', category: 'subscriptions', amount: 349, description: 'Cloud storage & music plan', paymentMethod: 'card', notes: 'Monthly recurring' },
    { m: m2, d: 12, type: 'expense', category: 'education', amount: 1299, description: 'Operating Systems textbook', paymentMethod: 'card', notes: 'Semester reference book' },
    { m: m2, d: 15, type: 'expense', category: 'dining', amount: 680, description: 'Campus canteen & coffee', paymentMethod: 'upi', notes: 'Team sprint snacks' },
    { m: m2, d: 17, type: 'income', category: 'freelance', amount: 6500, description: 'Landing page redesign', paymentMethod: 'bank', notes: 'Local startup milestone' },
    { m: m2, d: 20, type: 'expense', category: 'groceries', amount: 1720, description: 'Vegetables, fruit & milk', paymentMethod: 'upi', notes: 'Weekly fresh market' },
    { m: m2, d: 22, type: 'expense', category: 'health', amount: 800, description: 'Gym membership', paymentMethod: 'upi', notes: 'Monthly fitness pass' },
    { m: m2, d: 25, type: 'expense', category: 'dining', amount: 1150, description: 'Weekend dinner with friends', paymentMethod: 'card', notes: 'Split bill share' },
    { m: m2, d: 27, type: 'expense', category: 'shopping', amount: 1450, description: 'USB-C hub & laptop sleeve', paymentMethod: 'card', notes: 'Desk upgrade' },

    // --- Last month (m1) ---
    { m: m1, d: 1, type: 'income', category: 'stipend', amount: 25000, description: 'Engineering internship stipend', paymentMethod: 'bank', notes: 'Monthly payout' },
    { m: m1, d: 2, type: 'expense', category: 'housing', amount: 8500, description: 'PG rent & maintenance', paymentMethod: 'upi', notes: 'Includes water & power' },
    { m: m1, d: 4, type: 'expense', category: 'utilities', amount: 1180, description: 'Electricity & broadband', paymentMethod: 'upi', notes: 'Slightly higher AC usage' },
    { m: m1, d: 6, type: 'expense', category: 'transit', amount: 1450, description: 'Metro & auto commute', paymentMethod: 'upi', notes: 'Hackathon travel included' },
    { m: m1, d: 7, type: 'expense', category: 'groceries', amount: 2480, description: 'Monthly grocery haul', paymentMethod: 'card', notes: 'Breakfast & cooking staples' },
    { m: m1, d: 9, type: 'expense', category: 'subscriptions', amount: 549, description: 'Music, cloud & IDE sync', paymentMethod: 'card', notes: 'Student plans' },
    { m: m1, d: 11, type: 'income', category: 'scholarship', amount: 5000, description: 'Academic merit grant', paymentMethod: 'bank', notes: 'Departmental award' },
    { m: m1, d: 13, type: 'expense', category: 'education', amount: 799, description: 'System Design course notes', paymentMethod: 'upi', notes: 'Interview prep bundle' },
    { m: m1, d: 15, type: 'expense', category: 'dining', amount: 920, description: 'Chai, snacks & lunches', paymentMethod: 'upi', notes: 'Mid-month dining' },
    { m: m1, d: 18, type: 'expense', category: 'health', amount: 800, description: 'Gym membership', paymentMethod: 'upi', notes: 'Monthly renewal' },
    { m: m1, d: 20, type: 'expense', category: 'shopping', amount: 2299, description: 'Mechanical keyboard keycaps', paymentMethod: 'card', notes: 'Birthday treat' },
    { m: m1, d: 23, type: 'expense', category: 'groceries', amount: 1640, description: 'Fresh produce & dairy', paymentMethod: 'upi', notes: 'Neighborhood kirana' },
    { m: m1, d: 25, type: 'income', category: 'refund', amount: 420, description: 'UPI cashback reward', paymentMethod: 'upi', notes: 'Bill payment bonus' },
    { m: m1, d: 26, type: 'expense', category: 'dining', amount: 1380, description: 'Pizza night post-exams', paymentMethod: 'card', notes: 'Group celebration' },
    { m: m1, d: 28, type: 'expense', category: 'other_expense', amount: 600, description: 'Project printout & binding', paymentMethod: 'cash', notes: 'Lab submission' },

    // --- Current month (m0) ---
    { m: m0, d: 1, type: 'income', category: 'stipend', amount: 28000, description: 'Engineering internship stipend', paymentMethod: 'bank', notes: 'Revised stipend tier' },
    { m: m0, d: 2, type: 'expense', category: 'housing', amount: 8500, description: 'PG rent & maintenance', paymentMethod: 'upi', notes: 'Paid on time' },
    { m: m0, d: 4, type: 'expense', category: 'utilities', amount: 999, description: 'Broadband & mobile plan', paymentMethod: 'upi', notes: 'Monthly combo' },
    { m: m0, d: 5, type: 'expense', category: 'transit', amount: 1200, description: 'Metro smart card top-up', paymentMethod: 'upi', notes: '30-day commute' },
    { m: m0, d: 7, type: 'expense', category: 'groceries', amount: 2340, description: 'Supermarket groceries', paymentMethod: 'card', notes: 'Staples, eggs & coffee' },
    { m: m0, d: 8, type: 'expense', category: 'subscriptions', amount: 899, description: 'Streaming, cloud & coding lab', paymentMethod: 'card', notes: 'Added exam sandbox' },
    { m: m0, d: 10, type: 'income', category: 'freelance', amount: 9500, description: 'React dashboard API wiring', paymentMethod: 'bank', notes: 'Freelance sprint #2' },
    { m: m0, d: 11, type: 'expense', category: 'education', amount: 1650, description: 'Algorithms workbook & domain', paymentMethod: 'card', notes: 'Portfolio domain renewal' },
    { m: m0, d: 13, type: 'expense', category: 'dining', amount: 1120, description: 'Lunch bowls & cold coffee', paymentMethod: 'upi', notes: 'Office cafeteria' },
    { m: m0, d: 15, type: 'expense', category: 'health', amount: 950, description: 'Gym & vitamins', paymentMethod: 'upi', notes: 'Routine wellness' },
    { m: m0, d: 18, type: 'expense', category: 'groceries', amount: 1890, description: 'Weekly fruit & vegetables', paymentMethod: 'upi', notes: 'Local vendor' },
    { m: m0, d: 20, type: 'expense', category: 'dining', amount: 1190, description: 'Dinner with hostel mates', paymentMethod: 'card', notes: 'South Indian café' },
    { m: m0, d: 22, type: 'expense', category: 'shopping', amount: 2799, description: 'Running shoes (winter sale)', paymentMethod: 'card', notes: 'Replaced worn pair' },
    { m: m0, d: 24, type: 'expense', category: 'transit', amount: 460, description: 'Cab ride from railway station', paymentMethod: 'upi', notes: 'Late evening arrival' },
    { m: m0, d: 26, type: 'income', category: 'gift', amount: 2000, description: 'Festival family transfer', paymentMethod: 'upi', notes: 'Winter holiday gift' },
    { m: m0, d: 27, type: 'expense', category: 'other_expense', amount: 450, description: 'Courier & stationery', paymentMethod: 'cash', notes: 'Documents & notebooks' }
  ];

  return raw.map((item, index) => ({
    id: `seed_${item.m}_${index + 1}`,
    type: item.type,
    category: item.category,
    amount: item.amount,
    date: dateInMonth(item.m, item.d),
    description: item.description,
    paymentMethod: item.paymentMethod,
    notes: item.notes
  }));
}

/**
 * Default starter savings goals aligned with student milestones.
 */
export function buildSampleGoals(anchorMonth = toMonthKey(new Date())) {
  return [
    {
      id: 'goal_emergency',
      name: 'Emergency Fund (3 Months)',
      targetAmount: 45000,
      savedAmount: 26500,
      deadline: dateInMonth(shiftMonthKey(anchorMonth, 6), 28)
    },
    {
      id: 'goal_laptop',
      name: 'Developer Laptop Upgrade',
      targetAmount: 75000,
      savedAmount: 31000,
      deadline: dateInMonth(shiftMonthKey(anchorMonth, 9), 15)
    },
    {
      id: 'goal_cert',
      name: 'Cloud Certification Exam',
      targetAmount: 12000,
      savedAmount: 8400,
      deadline: dateInMonth(shiftMonthKey(anchorMonth, 2), 20)
    }
  ];
}

export function buildSampleBudgets() {
  return { ...DEFAULT_BUDGETS };
}
