import type { AtlasExpense, AtlasStop } from './schema';

export const DEFAULT_RATES_TO_HKD: Record<string, number> = {
  HKD: 1,
  JPY: 0.052,
  TWD: 0.24,
  USD: 7.78,
  EUR: 8.45,
  GBP: 9.9,
  CNY: 1.08,
  KRW: 0.0056,
  THB: 0.23,
};

export function toBaseAmount(amount: number, currency: string, customRate?: number): number {
  const rate = customRate && customRate > 0 ? customRate : (DEFAULT_RATES_TO_HKD[currency] ?? 1);
  return Math.round(amount * rate * 100) / 100;
}

export function formatMoney(amount: number, currency = 'HKD'): string {
  const rounded = Math.round(amount);
  const symbol =
    currency === 'JPY' || currency === 'CNY'
      ? '¥'
      : currency === 'HKD'
        ? 'HK$'
        : currency === 'USD'
          ? 'US$'
          : `${currency} `;
  return `${symbol}${rounded.toLocaleString('en-US')}`;
}

export interface GourmetBudgetSummary {
  foodStopCount: number;
  minJpy: number;
  maxJpy: number;
  minHkd: number;
  maxHkd: number;
}

export function computeGourmetBudget(stops: AtlasStop[]): GourmetBudgetSummary {
  let foodStopCount = 0;
  let minJpy = 0;
  let maxJpy = 0;

  for (const s of stops) {
    if (s.gourmet) {
      foodStopCount++;
      if (s.gourmet.budgetMinJpy != null) minJpy += s.gourmet.budgetMinJpy;
      if (s.gourmet.budgetMaxJpy != null) maxJpy += s.gourmet.budgetMaxJpy;
    }
  }

  return {
    foodStopCount,
    minJpy,
    maxJpy,
    minHkd: Math.round(minJpy * DEFAULT_RATES_TO_HKD.JPY),
    maxHkd: Math.round(maxJpy * DEFAULT_RATES_TO_HKD.JPY),
  };
}

export function computeCategoryTotals(expenses: AtlasExpense[]): Array<{ category: string; total: number; percent: number }> {
  const map = new Map<string, number>();
  let grandTotal = 0;
  for (const e of expenses) {
    const val = Number(e.baseAmount) || 0;
    grandTotal += val;
    map.set(e.mainCategory || '其他', (map.get(e.mainCategory || '其他') || 0) + val);
  }
  return Array.from(map.entries())
    .map(([category, total]) => ({
      category,
      total,
      percent: grandTotal > 0 ? Math.round((total / grandTotal) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}
