import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2, Utensils, Receipt } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useTripStore } from '../../store/useTripStore';
import {
  computeCategoryTotals,
  computeGourmetBudget,
  DEFAULT_RATES_TO_HKD,
  formatMoney,
  toBaseAmount,
} from '../../core/currency';

const EXPENSE_CATEGORIES = ['餐飲', '交通', '住宿', '景點', '購物', '其他'];
const CURRENCIES = ['JPY', 'HKD', 'TWD', 'USD', 'EUR', 'CNY'];

export function LedgerView() {
  const { session } = useAuthStore();
  const { bundle, addExpense, deleteExpense } = useTripStore();

  const [adding, setAdding] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [mainCategory, setMainCategory] = useState('餐飲');
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('JPY');

  const gourmetBudget = useMemo(() => computeGourmetBudget(bundle?.stops || []), [bundle?.stops]);
  const categoryStats = useMemo(() => computeCategoryTotals(bundle?.expenses || []), [bundle?.expenses]);
  const totalActualHkd = useMemo(
    () => (bundle?.expenses || []).reduce((sum, e) => sum + (Number(e.baseAmount) || 0), 0),
    [bundle?.expenses],
  );

  if (!bundle) return null;

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    const orig = Number(amount) || 0;
    const rate = DEFAULT_RATES_TO_HKD[currency] ?? 1;
    await addExpense(session, {
      id: crypto.randomUUID(),
      tripId: bundle.tripId,
      date,
      mainCategory,
      subCategory: mainCategory,
      note: note.trim(),
      originalAmount: orig,
      currency,
      exchangeRate: rate,
      baseAmount: toBaseAmount(orig, currency, rate),
      payer: '自己',
      createdAt: new Date().toISOString(),
    });
    setNote('');
    setAmount('');
    setAdding(false);
  };

  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">預算與旅費帳本</h1>
            <p className="page-subtitle">自動彙總行程中的美食預算區間，對照實際旅途多幣別支出</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus size={15} /> 記一筆支出
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="stat-grid">
          <div className="surface-card">
            <div className="stat-label">實際已記支出總計 (HKD)</div>
            <div className="stat-value" style={{ color: 'var(--accent-primary)' }}>
              {formatMoney(totalActualHkd, 'HKD')}
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: '4px' }}>
              共 {bundle.expenses.length} 筆紀錄
            </div>
          </div>

          <div className="surface-card" style={{ background: 'var(--gourmet-bg)', borderColor: 'var(--gourmet-border)' }}>
            <div className="stat-label" style={{ color: 'var(--gourmet-ink)', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Utensils size={13} /> 行程美食預估總額（人均）
            </div>
            <div className="stat-value" style={{ color: 'var(--gourmet-ink)', fontSize: '1.25rem' }}>
              {gourmetBudget.minJpy > 0
                ? `¥${gourmetBudget.minJpy.toLocaleString()} – ¥${gourmetBudget.maxJpy.toLocaleString()}`
                : '尚未設定'}
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--gourmet-ink)', opacity: 0.85, marginTop: '4px' }}>
              {gourmetBudget.foodStopCount} 個美食站點 · 約 HK${gourmetBudget.minHkd.toLocaleString()} – HK${gourmetBudget.maxHkd.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Category Breakdown Bars */}
        {categoryStats.length > 0 && (
          <div className="surface-card" style={{ marginBottom: '22px' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '0.92rem', fontWeight: 700 }}>分類支出占比</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {categoryStats.map((row) => (
                <div key={row.category}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600 }}>{row.category}</span>
                    <span style={{ fontFamily: 'var(--font-mono)' }}>
                      {formatMoney(row.total, 'HKD')} ({row.percent}%)
                    </span>
                  </div>
                  <div style={{ height: '7px', borderRadius: '999px', background: 'var(--bg-subtle)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${row.percent}%`,
                        height: '100%',
                        background: 'var(--accent-primary)',
                        borderRadius: '999px',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Expense List */}
        <div className="surface-card">
          <h2 style={{ margin: '0 0 14px', fontSize: '0.92rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Receipt size={15} /> 支出明細 ({bundle.expenses.length})
          </h2>
          {bundle.expenses.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.86rem', margin: 0 }}>
              目前尚無支出紀錄，點右上角「記一筆支出」開始記帳。
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {bundle.expenses.map((exp) => (
                <div
                  key={exp.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-canvas)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      {exp.note || `${exp.mainCategory} · ${exp.subCategory}`}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
                      {exp.date} · {exp.mainCategory}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.9rem' }}>
                        {formatMoney(exp.baseAmount, 'HKD')}
                      </div>
                      {exp.currency !== 'HKD' && (
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                          {formatMoney(exp.originalAmount, exp.currency)}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => session && deleteExpense(session, exp.id)}
                      title="刪除支出"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {adding && (
        <div className="modal-backdrop" onClick={() => setAdding(false)}>
          <div className="modal-panel anim-enter" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: '0 0 14px', fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 400 }}>
              新增旅途支出
            </h2>
            <form onSubmit={handleAdd}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="form-field">
                  <label className="form-label">日期</label>
                  <input type="date" className="form-input" value={date} onChange={(e) => setDate(e.target.value)} required />
                </div>
                <div className="form-field">
                  <label className="form-label">分類</label>
                  <select className="form-select" value={mainCategory} onChange={(e) => setMainCategory(e.target.value)}>
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                <div className="form-field">
                  <label className="form-label">金額</label>
                  <input type="number" step="any" className="form-input" placeholder="3500" value={amount} onChange={(e) => setAmount(e.target.value)} required />
                </div>
                <div className="form-field">
                  <label className="form-label">幣別</label>
                  <select className="form-select" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-field">
                <label className="form-label">項目說明</label>
                <input className="form-input" placeholder="例如：滝波食堂海膽鮭魚卵丼" value={note} onChange={(e) => setNote(e.target.value)} required />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setAdding(false)}>取消</button>
                <button type="submit" className="btn btn-primary">儲存支出</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
