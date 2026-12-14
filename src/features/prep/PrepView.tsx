import { useState, type FormEvent } from 'react';
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  Upload,
  Sparkles,
  Snowflake,
  Send,
  KeyRound,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useTripStore } from '../../store/useTripStore';
import { parseMarkdownToV2 } from '../../core/markdownImport';
import { askTravelAssistant, getGeminiApiKey, setGeminiApiKey } from '../../core/gemini';

const WINTER_SNOW_TEMPLATE = [
  { name: '護照＋國際駕照（IDP）＋日文譯本', category: '證件必備' },
  { name: '防水防滑雪靴（冰爪防滑墊）', category: '雪地裝備' },
  { name: '發熱衣／保暖中層／防風羽絨外套', category: '雪地裝備' },
  { name: '滑雪手套／雪鏡／毛帽／脖圍', category: '雪地裝備' },
  { name: '行動電源＋暖暖包（低溫耗電快）', category: '電子與小物' },
  { name: '日幣現金（部分拉麵／湯咖哩僅收現金）', category: '證件必備' },
];

export function PrepView() {
  const { session } = useAuthStore();
  const { index, activeTripId, bundle, togglePacking, addPackingItems, deletePackingItem, replaceItinerary } =
    useTripStore();

  const [newItem, setNewItem] = useState('');
  const [newCategory, setNewCategory] = useState('隨身必備');

  // Markdown import state
  const [mdText, setMdText] = useState('');
  const [importMsg, setImportMsg] = useState<string | null>(null);

  // Gemini AI state
  const [geminiKey, setGeminiKeyState] = useState(getGeminiApiKey());
  const [prompt, setPrompt] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  if (!bundle) return null;

  const activeTrip = index?.trips.find((t) => t.id === activeTripId) || null;
  const checkedCount = bundle.packing.filter((p) => p.checked).length;

  const handleAddPack = async (e: FormEvent) => {
    e.preventDefault();
    if (!session || !newItem.trim()) return;
    await addPackingItems(session, [
      { id: crypto.randomUUID(), name: newItem.trim(), category: newCategory, checked: false },
    ]);
    setNewItem('');
  };

  const handleApplyWinterTemplate = async () => {
    if (!session) return;
    const existingNames = new Set(bundle.packing.map((p) => p.name));
    const toAdd = WINTER_SNOW_TEMPLATE.filter((t) => !existingNames.has(t.name)).map((t) => ({
      id: crypto.randomUUID(),
      name: t.name,
      category: t.category,
      checked: false,
    }));
    if (toAdd.length > 0) await addPackingItems(session, toAdd);
  };

  const handleMarkdownImport = async () => {
    if (!session || !mdText.trim()) return;
    const parsed = parseMarkdownToV2(mdText, bundle.tripId, activeTrip?.startDate || '');
    if (parsed.stops.length === 0) {
      setImportMsg('找不到可解析的 Day 行程表格，請確認格式包含 ### Day 1 與 Markdown 表格。');
      return;
    }
    await replaceItinerary(session, parsed.stops, parsed.wishlist);
    setImportMsg(`已成功匯入 ${parsed.daysDetected.length} 天、${parsed.stops.length} 個站點與 ${parsed.wishlist.length} 個備選！`);
    setMdText('');
  };

  const handleAskAi = async (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const answer = await askTravelAssistant(prompt, activeTrip, bundle);
      setAiReply(answer);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI 查詢失敗');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">行前打包與 AI 旅伴</h1>
            <p className="page-subtitle">冬季雪地裝備清單、Markdown 行程批次匯入、以及 Gemini 旅遊顧問</p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
          {/* Packing Checklist */}
          <section className="surface-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>打包清單</h2>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
                  已完成 {checkedCount} / {bundle.packing.length}
                </div>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleApplyWinterTemplate}>
                <Snowflake size={13} /> 套用雪地範本
              </button>
            </div>

            <form onSubmit={handleAddPack} style={{ display: 'flex', gap: '6px', marginBottom: '14px' }}>
              <input
                className="form-input"
                placeholder="新增打包物品…"
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
              />
              <select className="form-select" style={{ width: '110px', flexShrink: 0 }} value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                <option value="隨身必備">隨身必備</option>
                <option value="證件必備">證件必備</option>
                <option value="雪地裝備">雪地裝備</option>
                <option value="電子與小物">電子小物</option>
              </select>
              <button type="submit" className="btn btn-primary btn-sm" style={{ flexShrink: 0 }}>
                <Plus size={14} />
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {bundle.packing.length === 0 && (
                <p style={{ color: 'var(--ink-muted)', fontSize: '0.84rem', margin: '8px 0' }}>
                  清單目前是空的，可點右上角「套用雪地範本」一鍵建立北海道冬季打包清單。
                </p>
              )}
              {bundle.packing.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-canvas)',
                  }}
                >
                  <button
                    type="button"
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', textAlign: 'left', flex: 1 }}
                    onClick={() => session && togglePacking(session, item.id)}
                  >
                    {item.checked ? (
                      <CheckSquare size={16} color="var(--accent-primary)" />
                    ) : (
                      <Square size={16} color="var(--ink-muted)" />
                    )}
                    <span
                      style={{
                        fontSize: '0.86rem',
                        textDecoration: item.checked ? 'line-through' : 'none',
                        opacity: item.checked ? 0.55 : 1,
                      }}
                    >
                      {item.name}
                    </span>
                  </button>
                  <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>{item.category}</span>
                  <button type="button" className="icon-btn" style={{ width: '26px', height: '26px' }} onClick={() => session && deletePackingItem(session, item.id)}>
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Gemini AI Travel Assistant */}
          <section className="surface-card">
            <h2 style={{ margin: '0 0 12px', fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Sparkles size={16} color="var(--accent-primary)" /> Gemini 旅遊顧問
            </h2>

            <div className="form-field">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <KeyRound size={12} /> Gemini API Key（僅存本機）
              </label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="password"
                  className="form-input"
                  placeholder="AIza..."
                  value={geminiKey}
                  onChange={(e) => setGeminiKeyState(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ flexShrink: 0 }}
                  onClick={() => setGeminiApiKey(geminiKey)}
                >
                  儲存
                </button>
              </div>
            </div>

            <form onSubmit={handleAskAi}>
              <div className="form-field">
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="例如：幫我檢查札幌 Day 2 去小樽的雪地自駕路線會不會太趕？"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={aiLoading}>
                <Send size={13} /> {aiLoading ? '思考中…' : '詢問顧問'}
              </button>
            </form>

            {aiError && (
              <div style={{ marginTop: '10px', fontSize: '0.8rem', color: 'var(--status-danger)' }}>{aiError}</div>
            )}
            {aiReply && (
              <div
                style={{
                  marginTop: '12px',
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-canvas)',
                  fontSize: '0.84rem',
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.6,
                }}
              >
                {aiReply}
              </div>
            )}
          </section>
        </div>

        {/* Markdown Batch Importer */}
        <section className="surface-card" style={{ marginTop: '20px' }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Upload size={16} /> Markdown 行程批次覆寫匯入
          </h2>
          <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
            貼上含 <code>### Day N</code> 表格的 Markdown（支援自動擷取「食甚麼」、JPY 預算區間與 Tabelog 連結）。
          </p>
          <textarea
            className="form-textarea"
            rows={5}
            placeholder="貼上 Markdown 行程內容…"
            value={mdText}
            onChange={(e) => setMdText(e.target.value)}
          />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px', gap: '10px' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--status-ok)' }}>{importMsg || ''}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleMarkdownImport}>
              <Upload size={13} /> 解析並覆寫行程
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
