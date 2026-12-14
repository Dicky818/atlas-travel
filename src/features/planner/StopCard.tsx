import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  GripVertical,
  MapPin,
  Navigation,
  ExternalLink,
  Utensils,
  Award,
  AlertCircle,
  Pencil,
  Trash2,
  Car,
  Footprints,
} from 'lucide-react';
import { getDayColor, type AtlasStop } from '../../core/schema';
import { buildGoogleMapsUrl, estimateTransitBadge } from '../../core/geo';

interface StopCardProps {
  stop: AtlasStop;
  index: number;
  prevStop?: AtlasStop;
  selected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function StopCard({
  stop,
  index,
  prevStop,
  selected,
  onSelect,
  onEdit,
  onDelete,
}: StopCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: stop.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const transit = prevStop
    ? estimateTransitBadge(
        { lat: prevStop.lat, lng: prevStop.lng },
        { lat: stop.lat, lng: stop.lng },
        stop.transitHint,
      )
    : null;

  const badgeColor = getDayColor(stop.dayNumber);

  return (
    <div ref={setNodeRef} style={style}>
      {transit && (
        <div className="transit-connector">
          <div className="transit-line" />
          <span className="transit-pill">
            {transit.mode === 'walk' ? <Footprints size={11} /> : <Car size={11} />}
            {transit.label}
          </span>
        </div>
      )}

      <article
        className={`stop-card ${selected ? 'is-selected' : ''}`}
        onClick={onSelect}
      >
        <div className="stop-card-head">
          <button
            type="button"
            className="icon-btn"
            style={{ width: '22px', height: '24px', cursor: 'grab', flexShrink: 0 }}
            title="拖曳排序"
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical size={14} />
          </button>

          <div className="stop-index-badge" style={{ background: badgeColor }}>
            {index + 1}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
              <h3 className="stop-title">{stop.title}</h3>
              <div style={{ display: 'flex', gap: '2px', flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                <button type="button" className="icon-btn" style={{ width: '26px', height: '26px' }} onClick={onEdit} title="編輯站點">
                  <Pencil size={13} />
                </button>
                <button type="button" className="icon-btn" style={{ width: '26px', height: '26px' }} onClick={onDelete} title="刪除站點">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>

            <div className="stop-meta-row">
              {(stop.time || stop.endTime) && (
                <span className="stop-time">
                  {stop.time}
                  {stop.endTime ? ` – ${stop.endTime}` : ''}
                </span>
              )}
              {stop.durationHint && <span>· 停留 {stop.durationHint}</span>}
              {stop.location && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '240px' }}>
                  <MapPin size={11} />
                  {stop.location}
                </span>
              )}
            </div>

            {stop.note && <p className="stop-note">{stop.note}</p>}

            {/* Structured Gourmet Card */}
            {stop.gourmet && (
              <div className="gourmet-box" onClick={(e) => e.stopPropagation()}>
                <div className="gourmet-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span className="gourmet-badge">
                      <Utensils size={11} />
                      {stop.gourmet.tabelogScore || '精選美食'}
                    </span>
                    {stop.gourmet.isHyakumeiten && (
                      <span className="gourmet-badge" style={{ background: '#b45309' }}>
                        <Award size={11} /> 百名店
                      </span>
                    )}
                    {stop.gourmet.cashOnly && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          color: 'var(--status-danger)',
                        }}
                      >
                        <AlertCircle size={11} /> 僅收現金
                      </span>
                    )}
                  </div>
                  {stop.gourmet.budgetDisplay && (
                    <span className="gourmet-budget">{stop.gourmet.budgetDisplay}</span>
                  )}
                </div>

                {stop.gourmet.mustOrder && (
                  <div className="gourmet-dishes">
                    <strong>必點：</strong>
                    {stop.gourmet.mustOrder}
                  </div>
                )}

                <div className="gourmet-actions">
                  {stop.gourmet.tabelogUrl && (
                    <a
                      href={stop.gourmet.tabelogUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gourmet-link"
                    >
                      Tabelog 參考 <ExternalLink size={11} />
                    </a>
                  )}
                  <a
                    href={buildGoogleMapsUrl(stop.title, stop.lat, stop.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gourmet-link"
                  >
                    <Navigation size={11} /> 導航
                  </a>
                </div>
              </div>
            )}

            {!stop.gourmet && stop.lat != null && stop.lng != null && (
              <div style={{ marginTop: '8px' }} onClick={(e) => e.stopPropagation()}>
                <a
                  href={buildGoogleMapsUrl(stop.title, stop.lat, stop.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    color: 'var(--accent-secondary)',
                  }}
                >
                  <Navigation size={12} /> Google Maps 導航
                </a>
              </div>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
