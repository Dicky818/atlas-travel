import { useState, type FormEvent } from 'react';
import { X, Plus, ArrowRightCircle, Trash2, MapPin } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useTripStore } from '../../store/useTripStore';
import { useMapStore } from '../../store/useMapStore';

interface WishlistDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function WishlistDrawer({ open, onClose }: WishlistDrawerProps) {
  const { session } = useAuthStore();
  const { bundle, promoteWishlistToDay, addWishlistItem, deleteWishlistItem } = useTripStore();
  const { selectedDay } = useMapStore();

  const [newTitle, setNewTitle] = useState('');
  const [newNote, setNewNote] = useState('');

  if (!open || !bundle) return null;

  const targetDay = typeof selectedDay === 'number' ? selectedDay : 1;

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!session || !newTitle.trim()) return;
    await addWishlistItem(session, {
      id: crypto.randomUUID(),
      tripId: bundle.tripId,
      dayNumber: targetDay,
      title: newTitle.trim(),
      category: 'sight',
      location: '',
      lat: null,
      lng: null,
      note: newNote.trim(),
      createdAt: new Date().toISOString(),
    });
    setNewTitle('');
    setNewNote('');
  };

  return (
    <div className="modal-backdrop" style={{ placeItems: 'stretch', justifyItems: 'end', padding: 0 }} onClick={onClose}>
      <aside
        className="anim-enter"
        style={{
          width: '100%',
          maxWidth: '390px',
          height: '100%',
          background: 'var(--bg-surface)',
          borderLeft: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '18px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.45rem', fontWeight: 400 }}>
              順路備選與願望清單
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
              共 {bundle.wishlist.length} 個口袋名單 · 一鍵排入 Day {targetDay}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleAdd} style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-canvas)' }}>
          <div style={{ display: 'flex', gap: '6px' }}>
            <input
              className="form-input"
              placeholder="新增口袋景點或餐廳…"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm" style={{ flexShrink: 0 }}>
              <Plus size={14} /> 加入
            </button>
          </div>
          <input
            className="form-input"
            style={{ marginTop: '6px', fontSize: '0.8rem' }}
            placeholder="備註（選填）"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
          />
        </form>

        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {bundle.wishlist.length === 0 && (
            <p style={{ textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.86rem', marginTop: '32px' }}>
              尚無備選景點，可在上方快速收藏靈感。
            </p>
          )}
          {bundle.wishlist.map((item) => (
            <div key={item.id} className="surface-card" style={{ padding: '12px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                <div>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                    建議 Day {item.dayNumber}
                  </span>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', marginTop: '2px' }}>{item.title}</div>
                  {item.location && (
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <MapPin size={11} /> {item.location}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: '28px', height: '28px' }}
                  onClick={() => session && deleteWishlistItem(session, item.id)}
                  title="移除"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => session && promoteWishlistToDay(session, item.id, targetDay)}
                >
                  <ArrowRightCircle size={13} /> 排入 Day {targetDay}
                </button>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
