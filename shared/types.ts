// Shared TypeScript interfaces for KolShek templates.

export interface MonthlyTotals {
  month: string;
  income: number;
  expenses: number;
  net: number;
  transactionCount: number;
}

export interface CategoryTotals {
  category: string;
  totalAmount: number;
  transactionCount: number;
  percentage: number;
}

export interface MerchantTotals {
  merchant: string;
  totalAmount: number;
  transactionCount: number;
  averageAmount: number;
}

export interface AccountBalance {
  provider: string;
  providerType: string;
  accountNumber: string;
  balance: number | null;
  currency: string;
  lastSyncedAt: string | null;
  recentExpenses30d: number;
  recentIncome30d: number;
}

export interface TransactionRow {
  id: number;
  date: string;
  description: string;
  category: string | null;
  chargedAmount: number;
  originalAmount: number;
  originalCurrency: string;
  provider: string;
  providerType: string;
  accountNumber: string;
  status: string;
}

export interface TransactionFilters {
  from?: string;
  to?: string;
  category?: string;
  provider?: string;
  minAmount?: number;
  maxAmount?: number;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface DailySpending {
  date: string;
  total: number;
}
