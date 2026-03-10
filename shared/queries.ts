// SQL queries for KolShek templates.
// Mirrors src/db/repositories/reports.ts from the CLI.

import { getDb } from "./db.js";
import type {
  MonthlyTotals,
  CategoryTotals,
  MerchantTotals,
  AccountBalance,
  TransactionRow,
  TransactionFilters,
  DailySpending,
} from "./types.js";

type SqlParams = Record<string, string | number | null>;

function buildWhere(conditions: string[]): string {
  return conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";
}

// ---------------------------------------------------------------------------
// Monthly totals
// ---------------------------------------------------------------------------

export function getMonthlyTotals(from?: string, to?: string): MonthlyTotals[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: SqlParams = {};

  if (from) { conditions.push("t.date >= $from"); params.$from = from; }
  if (to) { conditions.push("t.date <= $to"); params.$to = to; }

  const rows = db.prepare(`
    SELECT
      strftime('%Y-%m', t.date) AS month,
      SUM(CASE WHEN t.charged_amount > 0 THEN t.charged_amount ELSE 0 END) AS income,
      SUM(CASE WHEN t.charged_amount < 0 THEN ABS(t.charged_amount) ELSE 0 END) AS expenses,
      SUM(t.charged_amount) AS net,
      COUNT(*) AS transaction_count
    FROM transactions t
    JOIN accounts a ON t.account_id = a.id
    JOIN providers p ON a.provider_id = p.id
    ${buildWhere(conditions)}
    GROUP BY month
    ORDER BY month DESC
  `).all(params) as Array<{
    month: string; income: number; expenses: number; net: number; transaction_count: number;
  }>;

  return rows.map((r) => ({
    month: r.month,
    income: r.income,
    expenses: r.expenses,
    net: r.net,
    transactionCount: r.transaction_count,
  }));
}

// ---------------------------------------------------------------------------
// Category totals
// ---------------------------------------------------------------------------

export function getCategoryTotals(from?: string, to?: string): CategoryTotals[] {
  const db = getDb();
  const conditions: string[] = ["t.charged_amount < 0"];
  const params: SqlParams = {};

  if (from) { conditions.push("t.date >= $from"); params.$from = from; }
  if (to) { conditions.push("t.date <= $to"); params.$to = to; }

  const rows = db.prepare(`
    SELECT
      COALESCE(t.category, 'Uncategorized') AS category,
      SUM(ABS(t.charged_amount)) AS total_amount,
      COUNT(*) AS transaction_count
    FROM transactions t
    JOIN accounts a ON t.account_id = a.id
    JOIN providers p ON a.provider_id = p.id
    ${buildWhere(conditions)}
    GROUP BY category
    ORDER BY total_amount DESC
  `).all(params) as Array<{
    category: string; total_amount: number; transaction_count: number;
  }>;

  const totalSpend = rows.reduce((sum, r) => sum + r.total_amount, 0);

  return rows.map((r) => ({
    category: r.category,
    totalAmount: r.total_amount,
    transactionCount: r.transaction_count,
    percentage: totalSpend > 0 ? Math.round((r.total_amount / totalSpend) * 10000) / 100 : 0,
  }));
}

// ---------------------------------------------------------------------------
// Merchant totals
// ---------------------------------------------------------------------------

export function getMerchantTotals(from?: string, to?: string, limit = 20): MerchantTotals[] {
  const db = getDb();
  const conditions: string[] = ["t.charged_amount < 0"];
  const params: SqlParams = { $limit: limit };

  if (from) { conditions.push("t.date >= $from"); params.$from = from; }
  if (to) { conditions.push("t.date <= $to"); params.$to = to; }

  const rows = db.prepare(`
    SELECT
      COALESCE(t.description_en, t.description) AS merchant,
      SUM(ABS(t.charged_amount)) AS total_amount,
      COUNT(*) AS transaction_count,
      ROUND(AVG(ABS(t.charged_amount)), 2) AS average_amount
    FROM transactions t
    JOIN accounts a ON t.account_id = a.id
    JOIN providers p ON a.provider_id = p.id
    ${buildWhere(conditions)}
    GROUP BY merchant
    ORDER BY total_amount DESC
    LIMIT $limit
  `).all(params) as Array<{
    merchant: string; total_amount: number; transaction_count: number; average_amount: number;
  }>;

  return rows.map((r) => ({
    merchant: r.merchant,
    totalAmount: r.total_amount,
    transactionCount: r.transaction_count,
    averageAmount: r.average_amount,
  }));
}

// ---------------------------------------------------------------------------
// Account balances
// ---------------------------------------------------------------------------

export function getAccountBalances(): AccountBalance[] {
  const db = getDb();

  const rows = db.prepare(`
    SELECT
      p.display_name AS provider,
      p.type AS provider_type,
      a.account_number,
      a.balance,
      a.currency,
      (SELECT MAX(sl.completed_at) FROM sync_log sl WHERE sl.provider_id = p.id) AS last_synced_at,
      COALESCE(
        (SELECT SUM(ABS(t2.charged_amount))
         FROM transactions t2
         WHERE t2.account_id = a.id
           AND t2.charged_amount < 0
           AND t2.date >= date('now', '-30 days')),
        0
      ) AS recent_expenses_30d,
      COALESCE(
        (SELECT SUM(t3.charged_amount)
         FROM transactions t3
         WHERE t3.account_id = a.id
           AND t3.charged_amount > 0
           AND t3.date >= date('now', '-30 days')),
        0
      ) AS recent_income_30d
    FROM accounts a
    JOIN providers p ON a.provider_id = p.id
    ORDER BY p.type, p.display_name, a.account_number
  `).all() as Array<{
    provider: string; provider_type: string; account_number: string;
    balance: number | null; currency: string; last_synced_at: string | null;
    recent_expenses_30d: number; recent_income_30d: number;
  }>;

  return rows.map((r) => ({
    provider: r.provider,
    providerType: r.provider_type,
    accountNumber: r.account_number,
    balance: r.balance,
    currency: r.currency,
    lastSyncedAt: r.last_synced_at,
    recentExpenses30d: r.recent_expenses_30d,
    recentIncome30d: r.recent_income_30d,
  }));
}

// ---------------------------------------------------------------------------
// Recent transactions
// ---------------------------------------------------------------------------

export function getRecentTransactions(limit = 10): TransactionRow[] {
  const db = getDb();

  const rows = db.prepare(`
    SELECT
      t.id, t.date, t.description, t.category,
      t.charged_amount, t.original_amount, t.original_currency,
      p.display_name AS provider, p.type AS provider_type,
      a.account_number, t.status
    FROM transactions t
    JOIN accounts a ON t.account_id = a.id
    JOIN providers p ON a.provider_id = p.id
    ORDER BY t.date DESC, t.id DESC
    LIMIT $limit
  `).all({ $limit: limit }) as Array<{
    id: number; date: string; description: string; category: string | null;
    charged_amount: number; original_amount: number; original_currency: string;
    provider: string; provider_type: string; account_number: string; status: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    description: r.description,
    category: r.category,
    chargedAmount: r.charged_amount,
    originalAmount: r.original_amount,
    originalCurrency: r.original_currency,
    provider: r.provider,
    providerType: r.provider_type,
    accountNumber: r.account_number,
    status: r.status,
  }));
}

// ---------------------------------------------------------------------------
// Filtered transactions (paginated)
// ---------------------------------------------------------------------------

export function getTransactions(filters: TransactionFilters): { rows: TransactionRow[]; total: number } {
  const db = getDb();
  const conditions: string[] = [];
  const params: SqlParams = {};

  if (filters.from) { conditions.push("t.date >= $from"); params.$from = filters.from; }
  if (filters.to) { conditions.push("t.date <= $to"); params.$to = filters.to; }
  if (filters.category) { conditions.push("t.category = $category"); params.$category = filters.category; }
  if (filters.provider) { conditions.push("p.display_name = $provider"); params.$provider = filters.provider; }
  if (filters.minAmount != null) { conditions.push("ABS(t.charged_amount) >= $minAmount"); params.$minAmount = filters.minAmount; }
  if (filters.maxAmount != null) { conditions.push("ABS(t.charged_amount) <= $maxAmount"); params.$maxAmount = filters.maxAmount; }
  if (filters.search) { conditions.push("t.description LIKE $search"); params.$search = `%${filters.search}%`; }

  const where = buildWhere(conditions);

  const countRow = db.prepare(`
    SELECT COUNT(*) AS total
    FROM transactions t
    JOIN accounts a ON t.account_id = a.id
    JOIN providers p ON a.provider_id = p.id
    ${where}
  `).get(params) as { total: number };

  params.$limit = filters.limit ?? 50;
  params.$offset = filters.offset ?? 0;

  const rows = db.prepare(`
    SELECT
      t.id, t.date, t.description, t.category,
      t.charged_amount, t.original_amount, t.original_currency,
      p.display_name AS provider, p.type AS provider_type,
      a.account_number, t.status
    FROM transactions t
    JOIN accounts a ON t.account_id = a.id
    JOIN providers p ON a.provider_id = p.id
    ${where}
    ORDER BY t.date DESC, t.id DESC
    LIMIT $limit OFFSET $offset
  `).all(params) as Array<{
    id: number; date: string; description: string; category: string | null;
    charged_amount: number; original_amount: number; original_currency: string;
    provider: string; provider_type: string; account_number: string; status: string;
  }>;

  return {
    total: countRow.total,
    rows: rows.map((r) => ({
      id: r.id,
      date: r.date,
      description: r.description,
      category: r.category,
      chargedAmount: r.charged_amount,
      originalAmount: r.original_amount,
      originalCurrency: r.original_currency,
      provider: r.provider,
      providerType: r.provider_type,
      accountNumber: r.account_number,
      status: r.status,
    })),
  };
}

// ---------------------------------------------------------------------------
// Daily spending (for charts)
// ---------------------------------------------------------------------------

export function getDailySpending(from: string, to: string): DailySpending[] {
  const db = getDb();

  const rows = db.prepare(`
    SELECT
      date(t.date) AS date,
      SUM(ABS(t.charged_amount)) AS total
    FROM transactions t
    WHERE t.charged_amount < 0
      AND t.date >= $from
      AND t.date <= $to
    GROUP BY date(t.date)
    ORDER BY date
  `).all({ $from: from, $to: to }) as Array<{ date: string; total: number }>;

  return rows;
}

