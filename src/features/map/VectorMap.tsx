import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Maximize2 } from 'lucide-react';
import { getDayColor, type AtlasStop } from '../../core/schema';
import { buildAppleMapsUrl, buildGoogleMapsUrl } from '../../core/geo';
import { useMapStore } from '../../store/useMapStore';
import { useUiStore } from '../../store/useUiStore';

const LIGHT_STYLE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';
const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

interface VectorMapProps {
  stops: AtlasStop[];
}

export function VectorMap({ stops }: VectorMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const popupRef = useRef<maplibregl.Popup | null>(null);

  const { selectedStopId, setSelectedStopId, selectedDay } = useMapStore();
  const { theme } = useUiStore();

  const geoStops = stops.filter((s) => s.lat != null && s.lng != null);

  // Initialize MapLibre GL JS
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: theme === 'dark' ? DARK_STYLE : LIGHT_STYLE,
      center: [141.3507, 43.0686],
      zoom: 11,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      popupRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch vector style on theme change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setStyle(theme === 'dark' ? DARK_STYLE : LIGHT_STYLE);
  }, [theme]);

  // Render markers and route polyline whenever stops or selection change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    geoStops.forEach((stop, index) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `atlas-pin ${stop.id === selectedStopId ? 'is-active' : ''} ${stop.gourmet ? 'is-food' : ''}`;
      el.style.background = getDayColor(stop.dayNumber);
      el.textContent = String(index + 1);
      el.title = stop.title;

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setSelectedStopId(stop.id);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([stop.lng!, stop.lat!])
        .addTo(map);

      markersRef.current.push(marker);
    });

    const updateRouteLayer = () => {
      const coordinates = geoStops.map((s) => [s.lng!, s.lat!]);
      const routeColor =
        typeof selectedDay === 'number' ? getDayColor(selectedDay) : '#0f5c52';

      const geojson: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features:
          coordinates.length >= 2
            ? [
                {
                  type: 'Feature',
                  properties: {},
                  geometry: { type: 'LineString', coordinates },
                },
              ]
            : [],
      };

      const existingSource = map.getSource('atlas-route') as maplibregl.GeoJSONSource | undefined;
      if (existingSource) {
        existingSource.setData(geojson);
        if (map.getLayer('atlas-route-line')) {
          map.setPaintProperty('atlas-route-line', 'line-color', routeColor);
        }
      } else {
        map.addSource('atlas-route', { type: 'geojson', data: geojson });
        map.addLayer({
          id: 'atlas-route-line',
          type: 'line',
          source: 'atlas-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': routeColor,
            'line-width': 3.5,
            'line-opacity': 0.72,
            'line-dasharray': [2, 1.5],
          },
        });
      }
    };

    if (map.isStyleLoaded()) {
      updateRouteLayer();
    } else {
      map.once('style.load', updateRouteLayer);
    }
  }, [geoStops.map((s) => `${s.id}:${s.lat}:${s.lng}`).join('|'), selectedStopId, selectedDay, theme]);

  // Fit bounds when day changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || geoStops.length === 0) return;

    if (geoStops.length === 1) {
      map.flyTo({ center: [geoStops[0].lng!, geoStops[0].lat!], zoom: 13.5, duration: 600 });
      return;
    }

    const bounds = new maplibregl.LngLatBounds();
    geoStops.forEach((s) => bounds.extend([s.lng!, s.lat!]));
    map.fitBounds(bounds, { padding: { top: 64, bottom: 80, left: 48, right: 48 }, maxZoom: 14.5, duration: 650 });
  }, [selectedDay, geoStops.length]);

  // Fly to selected stop & open popup
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    popupRef.current?.remove();
    if (!selectedStopId) return;

    const target = geoStops.find((s) => s.id === selectedStopId);
    if (!target) return;

    map.flyTo({ center: [target.lng!, target.lat!], zoom: Math.max(map.getZoom(), 14), duration: 550 });

    const gmaps = buildGoogleMapsUrl(target.title, target.lat, target.lng);
    const amaps = buildAppleMapsUrl(target.title, target.lat, target.lng);

    const html = `
      <div>
        <div style="font-size:11px;font-weight:700;color:var(--ink-muted);margin-bottom:2px;">
          Day ${target.dayNumber} ${target.time ? `· ${target.time}` : ''}
        </div>
        <div style="font-size:14px;font-weight:700;line-height:1.3;margin-bottom:6px;">
          ${escapeHtml(target.title)}
        </div>
        ${target.location ? `<div style="font-size:11px;color:var(--ink-muted);margin-bottom:6px;">${escapeHtml(target.location)}</div>` : ''}
        ${
          target.gourmet?.budgetDisplay
            ? `<div style="font-size:11px;font-weight:700;color:var(--gourmet-ink);margin-bottom:8px;">🍽️ ${escapeHtml(target.gourmet.budgetDisplay)}</div>`
            : ''
        }
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
          <a href="${gmaps}" target="_blank" rel="noopener noreferrer" style="font-size:11px;font-weight:700;color:var(--accent-secondary);">Google Maps ↗</a>
          <a href="${amaps}" target="_blank" rel="noopener noreferrer" style="font-size:11px;font-weight:700;color:var(--accent-primary);">Apple Maps ↗</a>
          ${
            target.gourmet?.tabelogUrl
              ? `<a href="${target.gourmet.tabelogUrl}" target="_blank" rel="noopener noreferrer" style="font-size:11px;font-weight:700;color:var(--gourmet-ink);">Tabelog ↗</a>`
              : ''
          }
        </div>
      </div>
    `;

    popupRef.current = new maplibregl.Popup({ offset: 18, closeOnClick: false })
      .setLngLat([target.lng!, target.lat!])
      .setHTML(html)
      .addTo(map);
  }, [selectedStopId]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map || geoStops.length === 0) return;
    const bounds = new maplibregl.LngLatBounds();
    geoStops.forEach((s) => bounds.extend([s.lng!, s.lat!]));
    map.fitBounds(bounds, { padding: 60, maxZoom: 14.5, duration: 500 });
  };

  return (
    <div className="explore-map-pane">
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      <div className="map-float-controls">
        <button type="button" className="map-float-btn" onClick={handleFitAll} title="縮放至全部站點">
          <Maximize2 size={14} />
          <span>全覽 ({geoStops.length})</span>
        </button>
      </div>
    </div>
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
