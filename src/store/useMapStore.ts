import { create } from 'zustand';
import type { StopCategory } from '../core/schema';

interface MapState {
  selectedDay: number | 'all';
  categoryFilter: StopCategory | 'all';
  selectedStopId: string | null;
  hoveredStopId: string | null;
  setSelectedDay: (day: number | 'all') => void;
  setCategoryFilter: (cat: StopCategory | 'all') => void;
  setSelectedStopId: (id: string | null) => void;
  setHoveredStopId: (id: string | null) => void;
}

export const useMapStore = create<MapState>((set) => ({
  selectedDay: 1,
  categoryFilter: 'all',
  selectedStopId: null,
  hoveredStopId: null,

  setSelectedDay: (selectedDay) => set({ selectedDay, selectedStopId: null }),
  setCategoryFilter: (categoryFilter) => set({ categoryFilter }),
  setSelectedStopId: (selectedStopId) => set({ selectedStopId }),
  setHoveredStopId: (hoveredStopId) => set({ hoveredStopId }),
}));
