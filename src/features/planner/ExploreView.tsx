import { useMemo, useState } from 'react';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { Plus, Bookmark, Navigation, Radio, Utensils } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useTripStore } from '../../store/useTripStore';
import { useMapStore } from '../../store/useMapStore';
import { useUiStore } from '../../store/useUiStore';
import type { AtlasStop, StopCategory } from '../../core/schema';
import { buildGoogleMapsUrl } from '../../core/geo';
import { VectorMap } from '../map/VectorMap';
import { StopCard } from './StopCard';
import { StopEditorModal } from './StopEditorModal';
import { WishlistDrawer } from './WishlistDrawer';

const CATEGORY_FILTERS: Array<{ id: StopCategory | 'all'; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'food', label: '🍽️ 美食' },
  { id: 'sight', label: '景點' },
  { id: 'shopping', label: '購物' },
  { id: 'activity', label: '滑雪／溫泉' },
];

export function ExploreView() {
  const { session } = useAuthStore();
  const { index, activeTripId, bundle, statusMessage, upsertStop, deleteStop, reorderDayStops } =
    useTripStore();
  const {
    selectedDay,
    setSelectedDay,
    categoryFilter,
    setCategoryFilter,
    selectedStopId,
    setSelectedStopId,
  } = useMapStore();
  const { liveMode, mobileSheet, cycleMobileSheet, wishlistOpen, setWishlistOpen } = useUiStore();

  const [editingStop, setEditingStop] = useState<AtlasStop | null>(null);
  const [creatingStop, setCreatingStop] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const activeTrip = useMemo(
    () => index?.trips.find((t) => t.id === activeTripId) || null,
    [index, activeTripId],
  );

  // Derive day list from trip dates + existing stops
  const dayNumbers = useMemo(() => {
    const maxFromStops = Math.max(0, ...(bundle?.stops.map((s) => s.dayNumber) || [0]));
    let totalDays = maxFromStops;
    if (activeTrip?.startDate && activeTrip?.endDate) {
      const s = new Date(`${activeTrip.startDate}T00:00:00Z`).getTime();
      const e = new Date(`${activeTrip.endDate}T00:00:00Z`).getTime();
      if (e >= s) {
        totalDays = Math.max(totalDays, Math.round((e - s) / 86400000) + 1);
      }
    }
    return Array.from({ length: Math.max(1, totalDays) }, (_, i) => i + 1);
  }, [activeTrip, bundle?.stops]);

  const filteredStops = useMemo(() => {
    const all = bundle?.stops || [];
    return all
      .filter((s) => (selectedDay === 'all' ? true : s.dayNumber === selectedDay))
      .filter((s) => (categoryFilter === 'all' ? true : s.category === categoryFilter))
      .sort((a, b) => a.dayNumber - b.dayNumber || a.sortOrder - b.sortOrder || a.time.localeCompare(b.time));
  }, [bundle?.stops, selectedDay, categoryFilter]);

  const foodCount = useMemo(
    () => (bundle?.stops || []).filter((s) => s.gourmet || s.category === 'food').length,
    [bundle?.stops],
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    if (!session || typeof selectedDay !== 'number') return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = filteredStops.findIndex((s) => s.id === active.id);
    const newIndex = filteredStops.findIndex((s) => s.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(filteredStops, oldIndex, newIndex).map((s) => s.id);
    await reorderDayStops(session, selectedDay, reordered);
  };

  if (!activeTrip || !bundle) {
    return (
      <div className="page-scroll" style={{ display: 'grid', placeItems: 'center' }}>
        <div className="surface-card" style={{ textAlign: 'center', maxWidth: '400px', padding: '32px' }}>
          <h2 style={{ margin: '0 0 8px', fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 400 }}>
            開始你的第一趟旅程
          </h2>
          <p style={{ color: 'var(--ink-muted)', fontSize: '0.88rem', margin: 0 }}>
            請在左上角切換或建立新旅程，立即體驗 Map-First 行程規劃。
          </p>
        </div>
      </div>
    );
  }

  const nextStop = filteredStops[0] || null;

  return (
    <div className="explore-split">
      {/* Left Panel (Desktop) / Draggable 3-State Bottom Sheet (Mobile) */}
      <section className={`explore-panel sheet-${mobileSheet}`}>
        <div
          className="sheet-handle-bar"
          onClick={cycleMobileSheet}
          title="點擊切換抽屜高度（預覽 / 半屏 / 全屏）"
        >
          <div className="sheet-handle-pill" />
        </div>

        <div className="explore-header">
          {statusMessage && (
            <div
              style={{
                padding: '8px 10px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--status-ok-soft)',
                color: 'var(--status-ok)',
                fontSize: '0.76rem',
                fontWeight: 600,
                marginBottom: '10px',
              }}
            >
              {statusMessage}
            </div>
          )}

          <div className="explore-title-row">
            <div>
              <h1 className="explore-trip-title">{activeTrip.name}</h1>
              <div className="explore-trip-meta">
                {activeTrip.startDate} → {activeTrip.endDate} · {bundle.stops.length} 站 · {foodCount} 美食
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setWishlistOpen(true)}
                title="開啟備選願望清單"
              >
                <Bookmark size={13} /> {bundle.wishlist.length}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setCreatingStop(true)}
              >
                <Plus size={14} /> 新增
              </button>
            </div>
          </div>

          {/* Sticky Day Strip */}
          <div className="day-strip" role="tablist" aria-label="天數篩選">
            <button
              type="button"
              className={`day-chip ${selectedDay === 'all' ? 'is-active' : ''}`}
              onClick={() => setSelectedDay('all')}
            >
              <span>全部</span>
              <span className="day-chip-sub">{dayNumbers.length}天</span>
            </button>
            {dayNumbers.map((d) => {
              const count = bundle.stops.filter((s) => s.dayNumber === d).length;
              return (
                <button
                  key={d}
                  type="button"
                  className={`day-chip ${selectedDay === d ? 'is-active' : ''}`}
                  onClick={() => setSelectedDay(d)}
                >
                  <span>Day {d}</span>
                  <span className="day-chip-sub">{count}站</span>
                </button>
              );
            })}
          </div>

          <div className="filter-bar">
            <div className="filter-pills">
              {CATEGORY_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`filter-pill ${categoryFilter === f.id ? 'is-active' : ''}`}
                  onClick={() => setCategoryFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="timeline-scroll">
          {liveMode && nextStop && (
            <div className="live-banner anim-enter">
              <div className="live-banner-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Radio size={12} /> LIVE COMPANION · 下一站焦點
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '4px' }}>
                {nextStop.time ? `${nextStop.time} · ` : ''}
                {nextStop.title}
              </div>
              {nextStop.location && (
                <div style={{ fontSize: '0.78rem', opacity: 0.88, marginBottom: '10px' }}>{nextStop.location}</div>
              )}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <a
                  href={buildGoogleMapsUrl(nextStop.title, nextStop.lat, nextStop.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                  style={{ background: '#ffffff', color: '#0f172a' }}
                >
                  <Navigation size={13} /> 立即導航
                </a>
                {nextStop.gourmet?.tabelogUrl && (
                  <a
                    href={nextStop.gourmet.tabelogUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                    style={{ background: 'rgba(255,255,255,0.18)', color: '#ffffff' }}
                  >
                    <Utensils size={13} /> 開啟 Tabelog
                  </a>
                )}
              </div>
            </div>
          )}

          {filteredStops.length === 0 ? (
            <div className="surface-card" style={{ textAlign: 'center', padding: '28px 18px', color: 'var(--ink-muted)' }}>
              此篩選條件目前沒有站點，點右上角「＋新增」或開啟備選清單加入行程。
            </div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={filteredStops.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {filteredStops.map((stop, idx) => (
                    <StopCard
                      key={stop.id}
                      stop={stop}
                      index={idx}
                      prevStop={idx > 0 && filteredStops[idx - 1].dayNumber === stop.dayNumber ? filteredStops[idx - 1] : undefined}
                      selected={stop.id === selectedStopId}
                      onSelect={() => setSelectedStopId(stop.id)}
                      onEdit={() => setEditingStop(stop)}
                      onDelete={() => session && deleteStop(session, stop.id)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>
      </section>

      {/* Right Pane (Desktop) / Full-Screen Backdrop (Mobile): MapLibre GL JS Vector Map */}
      <VectorMap stops={filteredStops} />

      {/* Modals & Drawers */}
      {(creatingStop || editingStop) && session && (
        <StopEditorModal
          tripId={bundle.tripId}
          defaultDay={typeof selectedDay === 'number' ? selectedDay : 1}
          initialStop={editingStop}
          onClose={() => {
            setCreatingStop(false);
            setEditingStop(null);
          }}
          onSave={(stop) => upsertStop(session, stop)}
        />
      )}

      <WishlistDrawer open={wishlistOpen} onClose={() => setWishlistOpen(false)} />
    </div>
  );
}
