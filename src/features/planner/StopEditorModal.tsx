import { useState, type FormEvent } from 'react';
import { X, Search, MapPin } from 'lucide-react';
import type { AtlasStop, StopCategory } from '../../core/schema';
import { searchNominatim, type GeoSearchResult } from '../../core/geo';

interface StopEditorModalProps {
  tripId: string;
  defaultDay: number;
  initialStop?: AtlasStop | null;
  onClose: () => void;
  onSave: (stop: AtlasStop) => Promise<void>;
}

const CATEGORIES: Array<{ id: StopCategory; label: string }> = [
  { id: 'sight', label: '景點' },
  { id: 'food', label: '美食' },
  { id: 'shopping', label: '購物' },
  { id: 'activity', label: '體驗／滑雪／溫泉' },
  { id: 'transport', label: '交通' },
  { id: 'stay', label: '住宿' },
];

export function StopEditorModal({
  tripId,
  defaultDay,
  initialStop,
  onClose,
  onSave,
}: StopEditorModalProps) {
  const [title, setTitle] = useState(initialStop?.title || '');
  const [dayNumber, setDayNumber] = useState(initialStop?.dayNumber || defaultDay);
  const [time, setTime] = useState(initialStop?.time || '');
  const [endTime, setEndTime] = useState(initialStop?.endTime || '');
  const [category, setCategory] = useState<StopCategory>(initialStop?.category || 'sight');
  const [location, setLocation] = useState(initialStop?.location || '');
  const [lat, setLat] = useState(initialStop?.lat != null ? String(initialStop.lat) : '');
  const [lng, setLng] = useState(initialStop?.lng != null ? String(initialStop.lng) : '');
  const [transitHint, setTransitHint] = useState(initialStop?.transitHint || '');
  const [durationHint, setDurationHint] = useState(initialStop?.durationHint || '');
  const [note, setNote] = useState(initialStop?.note || '');

  // Gourmet fields
  const [mustOrder, setMustOrder] = useState(initialStop?.gourmet?.mustOrder || '');
  const [budgetDisplay, setBudgetDisplay] = useState(initialStop?.gourmet?.budgetDisplay || '');
  const [tabelogScore, setTabelogScore] = useState(initialStop?.gourmet?.tabelogScore || '');
  const [tabelogUrl, setTabelogUrl] = useState(initialStop?.gourmet?.tabelogUrl || '');

  // Nominatim search
  const [geoQuery, setGeoQuery] = useState('');
  const [geoResults, setGeoResults] = useState<GeoSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const handleGeoSearch = async () => {
    if (!geoQuery.trim()) return;
    setSearching(true);
    try {
      const hits = await searchNominatim(geoQuery);
      setGeoResults(hits);
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const parsedLat = lat.trim() ? Number(lat) : null;
    const parsedLng = lng.trim() ? Number(lng) : null;

    const yenMatches = Array.from(budgetDisplay.matchAll(/¥\s*([\d,]+)/g)).map((m) =>
      Number(m[1].replace(/,/g, '')),
    );

    const hasGourmet = category === 'food' || Boolean(mustOrder.trim() || tabelogUrl.trim() || budgetDisplay.trim());

    const stop: AtlasStop = {
      id: initialStop?.id || crypto.randomUUID(),
      tripId,
      dayNumber: Math.max(1, Number(dayNumber) || 1),
      date: initialStop?.date || '',
      time: time.trim(),
      endTime: endTime.trim(),
      title: title.trim(),
      category,
      location: location.trim(),
      lat: parsedLat != null && Number.isFinite(parsedLat) ? parsedLat : null,
      lng: parsedLng != null && Number.isFinite(parsedLng) ? parsedLng : null,
      transitHint: transitHint.trim(),
      durationHint: durationHint.trim(),
      note: note.trim(),
      gourmet: hasGourmet
        ? {
            mustOrder: mustOrder.trim(),
            budgetMinJpy: yenMatches.length ? Math.min(...yenMatches) : null,
            budgetMaxJpy: yenMatches.length ? Math.max(...yenMatches) : null,
            budgetDisplay: budgetDisplay.trim(),
            tabelogScore: tabelogScore.trim(),
            tabelogUrl: tabelogUrl.trim(),
            isHyakumeiten: initialStop?.gourmet?.isHyakumeiten || /百名店/.test(tabelogScore),
            cashOnly: initialStop?.gourmet?.cashOnly || /僅收現金/.test(mustOrder + note),
          }
        : null,
      sortOrder: initialStop?.sortOrder ?? 999,
      legacyActivity: initialStop?.legacyActivity || '',
      createdAt: initialStop?.createdAt || now,
      updatedAt: now,
    };

    await onSave(stop);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel anim-enter" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 400 }}>
            {initialStop ? '編輯行程站點' : '新增行程站點'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-label">站點名稱</label>
            <input
              className="form-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：三角市場 滝波食堂"
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <div className="form-field">
              <label className="form-label">天數 (Day)</label>
              <input
                type="number"
                min={1}
                className="form-input"
                value={dayNumber}
                onChange={(e) => setDayNumber(Number(e.target.value))}
              />
            </div>
            <div className="form-field">
              <label className="form-label">開始時間</label>
              <input className="form-input" placeholder="09:30" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">結束時間</label>
              <input className="form-input" placeholder="11:30" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <div className="form-field">
              <label className="form-label">類別</label>
              <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value as StopCategory)}>
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">交通提示</label>
              <input className="form-input" placeholder="50分鐘 / 步行" value={transitHint} onChange={(e) => setTransitHint(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">停留時間</label>
              <input className="form-input" placeholder="2小時" value={durationHint} onChange={(e) => setDurationHint(e.target.value)} />
            </div>
          </div>

          {/* OpenStreetMap Nominatim Geocoder */}
          <div className="form-field">
            <label className="form-label">地點搜尋（OpenStreetMap 自動帶入坐標）</label>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                className="form-input"
                placeholder="輸入地名或地址搜尋坐標…"
                value={geoQuery}
                onChange={(e) => setGeoQuery(e.target.value)}
              />
              <button type="button" className="btn btn-secondary" onClick={handleGeoSearch} disabled={searching}>
                <Search size={14} /> {searching ? '搜尋中' : '搜尋'}
              </button>
            </div>
            {geoResults.length > 0 && (
              <div style={{ marginTop: '6px', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                {geoResults.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    className="dropdown-item"
                    style={{ borderRadius: 0, borderBottom: '1px solid var(--border-subtle)' }}
                    onClick={() => {
                      setLocation(r.displayName.slice(0, 70));
                      setLat(String(r.lat));
                      setLng(String(r.lng));
                      setGeoResults([]);
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem' }}>
                      <MapPin size={12} /> {r.displayName.slice(0, 58)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '10px' }}>
            <div className="form-field">
              <label className="form-label">地點／地址</label>
              <input className="form-input" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">緯度 Lat</label>
              <input className="form-input" value={lat} onChange={(e) => setLat(e.target.value)} placeholder="43.0686" />
            </div>
            <div className="form-field">
              <label className="form-label">經度 Lng</label>
              <input className="form-input" value={lng} onChange={(e) => setLng(e.target.value)} placeholder="141.3507" />
            </div>
          </div>

          {category === 'food' && (
            <div className="gourmet-box" style={{ marginBottom: '12px' }}>
              <div style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--gourmet-ink)', marginBottom: '8px' }}>
                🍽️ 美食卡片資訊（Tabelog / 必點 / 預算）
              </div>
              <div className="form-field">
                <label className="form-label">食甚麼（必點招牌）</label>
                <input className="form-input" value={mustOrder} onChange={(e) => setMustOrder(e.target.value)} placeholder="例如：海膽鮭魚卵丼、現烤花魚" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="form-field">
                  <label className="form-label">人均預算（Spending Range）</label>
                  <input className="form-input" value={budgetDisplay} onChange={(e) => setBudgetDisplay(e.target.value)} placeholder="¥2,500-¥4,000/人（約HK$130-$210）" />
                </div>
                <div className="form-field">
                  <label className="form-label">Tabelog 評分／徽章</label>
                  <input className="form-input" value={tabelogScore} onChange={(e) => setTabelogScore(e.target.value)} placeholder="Tabelog 3.59 / 百名店" />
                </div>
              </div>
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label className="form-label">Tabelog Reference URL</label>
                <input className="form-input" value={tabelogUrl} onChange={(e) => setTabelogUrl(e.target.value)} placeholder="https://tabelog.com/..." />
              </div>
            </div>
          )}

          <div className="form-field">
            <label className="form-label">備註</label>
            <textarea className="form-textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '14px' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn-primary">
              儲存站點
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
