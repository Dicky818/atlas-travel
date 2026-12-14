import { useState, type FormEvent } from 'react';
import {
  Compass,
  Map,
  Ticket,
  Wallet,
  Sparkles,
  ChevronDown,
  Plus,
  Sun,
  Moon,
  Radio,
  LogOut,
  CheckCircle2,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useTripStore } from '../../store/useTripStore';
import { useUiStore, type WorkspaceTab } from '../../store/useUiStore';
import { useMapStore } from '../../store/useMapStore';

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; icon: typeof Map }> = [
  { id: 'explore', label: '行程地圖', icon: Map },
  { id: 'wallet', label: '票券住宿', icon: Ticket },
  { id: 'ledger', label: '預算分帳', icon: Wallet },
  { id: 'prep', label: '行前助手', icon: Sparkles },
];

export function TopBar() {
  const { session, signOut } = useAuthStore();
  const { index, activeTripId, syncStatus, selectTrip, createTrip } = useTripStore();
  const { activeTab, setActiveTab, theme, toggleTheme, liveMode, toggleLiveMode } = useUiStore();
  const { setSelectedDay } = useMapStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [newTripOpen, setNewTripOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');

  const trips = index?.trips || [];
  const activeTrip = trips.find((t) => t.id === activeTripId) || null;

  const handleCreateTrip = async (e: FormEvent) => {
    e.preventDefault();
    if (!session || !newName.trim()) return;
    await createTrip(session, { name: newName, startDate: newStart, endDate: newEnd });
    setNewName('');
    setNewStart('');
    setNewEnd('');
    setNewTripOpen(false);
    setSelectedDay(1);
  };

  return (
    <>
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand-mark">
            <div className="brand-icon">
              <Compass size={18} />
            </div>
            <span className="brand-wordmark">Atlas</span>
          </div>

          <div className="dropdown-wrap">
            <button
              type="button"
              className="trip-switcher"
              onClick={() => setMenuOpen((v) => !v)}
              title="切換旅程"
            >
              <span className="trip-switcher-text">
                {activeTrip ? activeTrip.name : '選擇或建立旅程'}
              </span>
              <ChevronDown size={14} />
            </button>

            {menuOpen && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 55 }}
                  onClick={() => setMenuOpen(false)}
                />
                <div className="dropdown-menu anim-enter">
                  <div style={{ padding: '6px 10px', fontSize: '0.7rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    我的旅程 ({trips.length})
                  </div>
                  {trips.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`dropdown-item ${t.id === activeTripId ? 'is-active' : ''}`}
                      onClick={() => {
                        if (session) selectTrip(session, t.id);
                        setSelectedDay(1);
                        setMenuOpen(false);
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.name}
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', opacity: 0.7 }}>
                        {t.startDate.slice(5)}
                      </span>
                    </button>
                  ))}
                  <div style={{ height: '1px', background: 'var(--border-subtle)', margin: '6px 0' }} />
                  <button
                    type="button"
                    className="dropdown-item"
                    style={{ color: 'var(--accent-primary)', fontWeight: 600 }}
                    onClick={() => {
                      setMenuOpen(false);
                      setNewTripOpen(true);
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Plus size={14} /> 建立新旅程
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <nav className="topbar-nav" aria-label="主導覽">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-pill ${activeTab === id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={15} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="topbar-right">
          <span
            className={`sync-pill ${
              syncStatus === 'syncing'
                ? 'is-syncing'
                : syncStatus === 'offline' || syncStatus === 'error'
                  ? 'is-offline'
                  : ''
            }`}
            title={session?.mode === 'github' ? `${session.owner}/${session.repo}` : '本機模式'}
          >
            {syncStatus === 'syncing' ? (
              <>
                <RefreshCw size={12} /> 同步中
              </>
            ) : syncStatus === 'synced' ? (
              <>
                <CheckCircle2 size={12} /> 已同步
              </>
            ) : (
              <>
                <WifiOff size={12} /> 本機
              </>
            )}
          </span>

          <button
            type="button"
            className={`icon-btn ${liveMode ? 'is-active' : ''}`}
            onClick={() => {
              toggleLiveMode();
              if (!liveMode) setActiveTab('explore');
            }}
            title="切換今日旅伴模式 (Live Mode)"
          >
            <Radio size={17} />
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            title={theme === 'light' ? '切換深色模式' : '切換淺色模式'}
          >
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={signOut}
            title="登出／切換儲存庫"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-nav" aria-label="行動版主導覽">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`mobile-nav-btn ${activeTab === id ? 'is-active' : ''}`}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={19} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* Create Trip Modal */}
      {newTripOpen && (
        <div className="modal-backdrop" onClick={() => setNewTripOpen(false)}>
          <div className="modal-panel anim-enter" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 400 }}>
                建立全新旅程
              </h2>
              <button type="button" className="icon-btn" onClick={() => setNewTripOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateTrip}>
              <div className="form-field">
                <label className="form-label">旅程名稱</label>
                <input
                  className="form-input"
                  placeholder="例如：2027 東京賞櫻之旅"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-field">
                  <label className="form-label">出發日期</label>
                  <input
                    type="date"
                    className="form-input"
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">回程日期</label>
                  <input
                    type="date"
                    className="form-input"
                    value={newEnd}
                    onChange={(e) => setNewEnd(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '14px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setNewTripOpen(false)}>
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  建立旅程
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
