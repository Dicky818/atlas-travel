import { create } from 'zustand';
import {
  createEmptyTripBundleV2,
  type AtlasBooking,
  type AtlasExpense,
  type AtlasFlight,
  type AtlasIndexV2,
  type AtlasPackingItem,
  type AtlasStay,
  type AtlasStop,
  type AtlasTripBundleV2,
  type AtlasTripMeta,
  type AtlasWishlistItem,
} from '../core/schema';
import {
  readLocalIndexV2,
  readLocalTripV2,
  syncOrMigrateIndex,
  syncTripBundle,
  writeIndexV2,
  writeTripV2,
  type AuthSession,
} from '../core/storage';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

interface TripState {
  index: AtlasIndexV2 | null;
  activeTripId: string | null;
  bundle: AtlasTripBundleV2 | null;
  syncStatus: SyncStatus;
  statusMessage: string | null;

  initialize: (session: AuthSession) => Promise<void>;
  selectTrip: (session: AuthSession, tripId: string) => Promise<void>;
  createTrip: (session: AuthSession, input: { name: string; startDate: string; endDate: string; baseCurrency?: string }) => Promise<void>;

  // Stop & Wishlist CRUD
  upsertStop: (session: AuthSession, stop: AtlasStop) => Promise<void>;
  deleteStop: (session: AuthSession, stopId: string) => Promise<void>;
  reorderDayStops: (session: AuthSession, dayNumber: number, orderedIds: string[]) => Promise<void>;
  promoteWishlistToDay: (session: AuthSession, wishId: string, dayNumber: number) => Promise<void>;
  addWishlistItem: (session: AuthSession, item: AtlasWishlistItem) => Promise<void>;
  deleteWishlistItem: (session: AuthSession, wishId: string) => Promise<void>;
  replaceItinerary: (session: AuthSession, stops: AtlasStop[], wishlist: AtlasWishlistItem[]) => Promise<void>;

  // Wallet CRUD
  addFlight: (session: AuthSession, flight: AtlasFlight) => Promise<void>;
  deleteFlight: (session: AuthSession, id: string) => Promise<void>;
  addStay: (session: AuthSession, stay: AtlasStay) => Promise<void>;
  deleteStay: (session: AuthSession, id: string) => Promise<void>;
  addBooking: (session: AuthSession, booking: AtlasBooking) => Promise<void>;
  deleteBooking: (session: AuthSession, id: string) => Promise<void>;

  // Ledger CRUD
  addExpense: (session: AuthSession, expense: AtlasExpense) => Promise<void>;
  deleteExpense: (session: AuthSession, id: string) => Promise<void>;

  // Packing CRUD
  togglePacking: (session: AuthSession, id: string) => Promise<void>;
  addPackingItems: (session: AuthSession, items: AtlasPackingItem[]) => Promise<void>;
  deletePackingItem: (session: AuthSession, id: string) => Promise<void>;
}

async function persistBundle(
  session: AuthSession,
  nextBundle: AtlasTripBundleV2,
  set: (partial: Partial<TripState>) => void,
  commitMessage: string,
) {
  set({ bundle: nextBundle, syncStatus: session.mode === 'github' ? 'syncing' : 'offline' });
  try {
    await writeTripV2(session, nextBundle, commitMessage);
    set({ syncStatus: session.mode === 'github' ? 'synced' : 'offline', statusMessage: null });
  } catch (e) {
    set({
      syncStatus: 'error',
      statusMessage: e instanceof Error ? e.message : '同步失敗（已保存在本機）',
    });
  }
}

export const useTripStore = create<TripState>((set, get) => ({
  index: null,
  activeTripId: null,
  bundle: null,
  syncStatus: 'idle',
  statusMessage: null,

  initialize: async (session) => {
    set({ syncStatus: session.mode === 'github' ? 'syncing' : 'offline', statusMessage: null });

    // Instant warm render from IndexedDB cache
    const cachedIndex = await readLocalIndexV2();
    if (cachedIndex && cachedIndex.trips.length > 0) {
      const preferred =
        cachedIndex.trips.find((t) => /sapporo/i.test(t.name)) || cachedIndex.trips[cachedIndex.trips.length - 1];
      const cachedBundle = await readLocalTripV2(preferred.id);
      set({
        index: cachedIndex,
        activeTripId: preferred.id,
        bundle: cachedBundle || createEmptyTripBundleV2(preferred.id),
      });
    }

    try {
      const { index, migratedCount } = await syncOrMigrateIndex(session);
      const currentActive = get().activeTripId;
      const targetTrip =
        index.trips.find((t) => t.id === currentActive) ||
        index.trips.find((t) => /sapporo/i.test(t.name)) ||
        index.trips[index.trips.length - 1] ||
        null;

      let bundle: AtlasTripBundleV2 | null = null;
      if (targetTrip) {
        bundle = await syncTripBundle(session, targetTrip.id);
      }

      set({
        index,
        activeTripId: targetTrip?.id || null,
        bundle,
        syncStatus: session.mode === 'github' ? 'synced' : 'offline',
        statusMessage:
          migratedCount > 0 ? `已無損遷移 ${migratedCount} 個舊版旅程並建立 v1 備份` : null,
      });
    } catch (e) {
      set({
        syncStatus: 'error',
        statusMessage: e instanceof Error ? e.message : '讀取遠端資料失敗',
      });
    }
  },

  selectTrip: async (session, tripId) => {
    const cached = await readLocalTripV2(tripId);
    set({
      activeTripId: tripId,
      bundle: cached || createEmptyTripBundleV2(tripId),
      syncStatus: session.mode === 'github' ? 'syncing' : 'offline',
    });
    const synced = await syncTripBundle(session, tripId);
    set({
      bundle: synced,
      syncStatus: session.mode === 'github' ? 'synced' : 'offline',
    });
  },

  createTrip: async (session, input) => {
    const index = get().index || { schemaVersion: 2 as const, profileName: session.userName, trips: [] };
    const now = new Date().toISOString();
    const meta: AtlasTripMeta = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      startDate: input.startDate,
      endDate: input.endDate,
      baseCurrency: input.baseCurrency || 'HKD',
      status: 'planning',
      createdAt: now,
      updatedAt: now,
    };
    const nextIndex: AtlasIndexV2 = { ...index, trips: [...index.trips, meta] };
    const nextBundle = createEmptyTripBundleV2(meta.id);
    set({ index: nextIndex, activeTripId: meta.id, bundle: nextBundle, syncStatus: 'syncing' });
    await writeIndexV2(session, nextIndex, `feat(atlas-v2): create trip "${meta.name}"`);
    await writeTripV2(session, nextBundle, `feat(atlas-v2): initialize bundle for "${meta.name}"`);
    set({ syncStatus: session.mode === 'github' ? 'synced' : 'offline' });
  },

  upsertStop: async (session, stop) => {
    const bundle = get().bundle;
    if (!bundle) return;
    const exists = bundle.stops.some((s) => s.id === stop.id);
    const nextStops = exists
      ? bundle.stops.map((s) => (s.id === stop.id ? stop : s))
      : [...bundle.stops, stop];
    await persistBundle(session, { ...bundle, stops: nextStops }, set, `chore(atlas-v2): save stop "${stop.title}"`);
  },

  deleteStop: async (session, stopId) => {
    const bundle = get().bundle;
    if (!bundle) return;
    const nextStops = bundle.stops.filter((s) => s.id !== stopId);
    await persistBundle(session, { ...bundle, stops: nextStops }, set, 'chore(atlas-v2): delete stop');
  },

  reorderDayStops: async (session, dayNumber, orderedIds) => {
    const bundle = get().bundle;
    if (!bundle) return;
    const rank = new Map(orderedIds.map((id, i) => [id, i + 1]));
    const nextStops = bundle.stops.map((s) =>
      s.dayNumber === dayNumber && rank.has(s.id) ? { ...s, sortOrder: rank.get(s.id)! } : s,
    );
    await persistBundle(session, { ...bundle, stops: nextStops }, set, `chore(atlas-v2): reorder day ${dayNumber}`);
  },

  promoteWishlistToDay: async (session, wishId, dayNumber) => {
    const bundle = get().bundle;
    if (!bundle) return;
    const item = bundle.wishlist.find((w) => w.id === wishId);
    if (!item) return;
    const dayStops = bundle.stops.filter((s) => s.dayNumber === dayNumber);
    const now = new Date().toISOString();
    const newStop: AtlasStop = {
      id: crypto.randomUUID(),
      tripId: bundle.tripId,
      dayNumber,
      date: dayStops[0]?.date || '',
      time: '',
      endTime: '',
      title: item.title,
      category: item.category,
      location: item.location,
      lat: item.lat,
      lng: item.lng,
      transitHint: '',
      durationHint: '',
      note: item.note,
      gourmet: null,
      sortOrder: dayStops.length + 1,
      legacyActivity: '',
      createdAt: now,
      updatedAt: now,
    };
    const nextBundle: AtlasTripBundleV2 = {
      ...bundle,
      stops: [...bundle.stops, newStop],
      wishlist: bundle.wishlist.filter((w) => w.id !== wishId),
    };
    await persistBundle(session, nextBundle, set, `feat(atlas-v2): schedule "${item.title}" to day ${dayNumber}`);
  },

  addWishlistItem: async (session, item) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(session, { ...bundle, wishlist: [...bundle.wishlist, item] }, set, `feat(atlas-v2): add wishlist "${item.title}"`);
  },

  deleteWishlistItem: async (session, wishId) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(
      session,
      { ...bundle, wishlist: bundle.wishlist.filter((w) => w.id !== wishId) },
      set,
      'chore(atlas-v2): remove wishlist item',
    );
  },

  replaceItinerary: async (session, stops, wishlist) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(
      session,
      { ...bundle, stops, wishlist },
      set,
      `feat(atlas-v2): import ${stops.length} stops from Markdown`,
    );
  },

  addFlight: async (session, flight) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(session, { ...bundle, flights: [...bundle.flights, flight] }, set, `feat(atlas-v2): add flight ${flight.flightNo}`);
  },

  deleteFlight: async (session, id) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(session, { ...bundle, flights: bundle.flights.filter((f) => f.id !== id) }, set, 'chore(atlas-v2): delete flight');
  },

  addStay: async (session, stay) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(session, { ...bundle, stays: [...bundle.stays, stay] }, set, `feat(atlas-v2): add stay "${stay.name}"`);
  },

  deleteStay: async (session, id) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(session, { ...bundle, stays: bundle.stays.filter((s) => s.id !== id) }, set, 'chore(atlas-v2): delete stay');
  },

  addBooking: async (session, booking) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(session, { ...bundle, bookings: [...bundle.bookings, booking] }, set, `feat(atlas-v2): add booking "${booking.name}"`);
  },

  deleteBooking: async (session, id) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(session, { ...bundle, bookings: bundle.bookings.filter((b) => b.id !== id) }, set, 'chore(atlas-v2): delete booking');
  },

  addExpense: async (session, expense) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(session, { ...bundle, expenses: [expense, ...bundle.expenses] }, set, `feat(atlas-v2): add expense ${expense.note || expense.mainCategory}`);
  },

  deleteExpense: async (session, id) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(session, { ...bundle, expenses: bundle.expenses.filter((e) => e.id !== id) }, set, 'chore(atlas-v2): delete expense');
  },

  togglePacking: async (session, id) => {
    const bundle = get().bundle;
    if (!bundle) return;
    const nextPacking = bundle.packing.map((p) => (p.id === id ? { ...p, checked: !p.checked } : p));
    await persistBundle(session, { ...bundle, packing: nextPacking }, set, 'chore(atlas-v2): toggle packing item');
  },

  addPackingItems: async (session, items) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(session, { ...bundle, packing: [...bundle.packing, ...items] }, set, `feat(atlas-v2): add ${items.length} packing items`);
  },

  deletePackingItem: async (session, id) => {
    const bundle = get().bundle;
    if (!bundle) return;
    await persistBundle(session, { ...bundle, packing: bundle.packing.filter((p) => p.id !== id) }, set, 'chore(atlas-v2): delete packing item');
  },
}));
