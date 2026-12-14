import { z } from 'zod';

export const DAY_COLORS = [
  '#0f5c52', // Day 1: Pine Teal
  '#2563eb', // Day 2: Mist Cobalt
  '#c2621a', // Day 3: Warm Amber
  '#0891b2', // Day 4: Fjord Cyan
  '#7c3aed', // Day 5: Nordic Plum
  '#059669', // Day 6: Moss Emerald
  '#e11d48', // Day 7: Berry Rose
  '#4f46e5', // Day 8: Deep Indigo
] as const;

export function getDayColor(dayNumber: number): string {
  const idx = Math.max(0, (Math.floor(dayNumber) - 1) % DAY_COLORS.length);
  return DAY_COLORS[idx];
}

export const StopCategorySchema = z.enum([
  'food',
  'sight',
  'shopping',
  'activity',
  'transport',
  'stay',
]);

export type StopCategory = z.infer<typeof StopCategorySchema>;

export const AtlasGourmetSchema = z.object({
  mustOrder: z.string().default(''),
  budgetMinJpy: z.number().nullable().default(null),
  budgetMaxJpy: z.number().nullable().default(null),
  budgetDisplay: z.string().default(''),
  tabelogScore: z.string().default(''),
  tabelogUrl: z.string().default(''),
  isHyakumeiten: z.boolean().default(false),
  cashOnly: z.boolean().default(false),
});

export type AtlasGourmet = z.infer<typeof AtlasGourmetSchema>;

export const AtlasStopSchema = z.object({
  id: z.string(),
  tripId: z.string(),
  dayNumber: z.number().int().min(1),
  date: z.string().default(''),
  time: z.string().default(''),
  endTime: z.string().default(''),
  title: z.string(),
  category: StopCategorySchema.default('sight'),
  location: z.string().default(''),
  lat: z.number().nullable().default(null),
  lng: z.number().nullable().default(null),
  transitHint: z.string().default(''),
  durationHint: z.string().default(''),
  note: z.string().default(''),
  gourmet: AtlasGourmetSchema.nullable().default(null),
  sortOrder: z.number().default(0),
  legacyActivity: z.string().default(''),
  createdAt: z.string().default(''),
  updatedAt: z.string().default(''),
});

export type AtlasStop = z.infer<typeof AtlasStopSchema>;

export const AtlasWishlistItemSchema = z.object({
  id: z.string(),
  tripId: z.string(),
  dayNumber: z.number().int().min(1).default(1),
  title: z.string(),
  category: StopCategorySchema.default('sight'),
  location: z.string().default(''),
  lat: z.number().nullable().default(null),
  lng: z.number().nullable().default(null),
  note: z.string().default(''),
  createdAt: z.string().default(''),
});

export type AtlasWishlistItem = z.infer<typeof AtlasWishlistItemSchema>;

export const AtlasFlightSchema = z.object({
  id: z.string(),
  tripId: z.string(),
  flightNo: z.string().default(''),
  airline: z.string().default(''),
  departureDate: z.string().default(''),
  departureTime: z.string().default(''),
  departureLocation: z.string().default(''),
  arrivalDate: z.string().default(''),
  arrivalTime: z.string().default(''),
  arrivalLocation: z.string().default(''),
  duration: z.string().default(''),
  status: z.string().default('Confirmed'),
  note: z.string().default(''),
});

export type AtlasFlight = z.infer<typeof AtlasFlightSchema>;

export const AtlasStaySchema = z.object({
  id: z.string(),
  tripId: z.string(),
  name: z.string(),
  address: z.string().default(''),
  checkInDate: z.string().default(''),
  checkOutDate: z.string().default(''),
  price: z.number().default(0),
  currency: z.string().default('HKD'),
  note: z.string().default(''),
});

export type AtlasStay = z.infer<typeof AtlasStaySchema>;

export const AtlasBookingSchema = z.object({
  id: z.string(),
  tripId: z.string(),
  name: z.string(),
  bookingType: z.string().default('活動／票券'),
  location: z.string().default(''),
  date: z.string().default(''),
  price: z.number().default(0),
  currency: z.string().default('JPY'),
  confirmationNo: z.string().default(''),
  note: z.string().default(''),
});

export type AtlasBooking = z.infer<typeof AtlasBookingSchema>;

export const AtlasExpenseSchema = z.object({
  id: z.string(),
  tripId: z.string(),
  date: z.string().default(''),
  mainCategory: z.string().default('餐飲'),
  subCategory: z.string().default('其他'),
  note: z.string().default(''),
  originalAmount: z.number().default(0),
  currency: z.string().default('JPY'),
  exchangeRate: z.number().default(1),
  baseAmount: z.number().default(0),
  payer: z.string().default('自己'),
  createdAt: z.string().default(''),
});

export type AtlasExpense = z.infer<typeof AtlasExpenseSchema>;

export const AtlasPackingItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string().default('隨身必備'),
  checked: z.boolean().default(false),
});

export type AtlasPackingItem = z.infer<typeof AtlasPackingItemSchema>;

export const AtlasTripMetaSchema = z.object({
  id: z.string(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  baseCurrency: z.string().default('HKD'),
  status: z.string().default('planning'),
  createdAt: z.string().default(''),
  updatedAt: z.string().default(''),
});

export type AtlasTripMeta = z.infer<typeof AtlasTripMetaSchema>;

export const AtlasIndexV2Schema = z.object({
  schemaVersion: z.literal(2),
  migratedFromV1At: z.string().optional(),
  profileName: z.string().default('旅人'),
  trips: z.array(AtlasTripMetaSchema).default([]),
});

export type AtlasIndexV2 = z.infer<typeof AtlasIndexV2Schema>;

export const AtlasTripBundleV2Schema = z.object({
  schemaVersion: z.literal(2),
  tripId: z.string(),
  stops: z.array(AtlasStopSchema).default([]),
  wishlist: z.array(AtlasWishlistItemSchema).default([]),
  flights: z.array(AtlasFlightSchema).default([]),
  stays: z.array(AtlasStaySchema).default([]),
  bookings: z.array(AtlasBookingSchema).default([]),
  expenses: z.array(AtlasExpenseSchema).default([]),
  packing: z.array(AtlasPackingItemSchema).default([]),
});

export type AtlasTripBundleV2 = z.infer<typeof AtlasTripBundleV2Schema>;

export function createEmptyTripBundleV2(tripId: string): AtlasTripBundleV2 {
  return {
    schemaVersion: 2,
    tripId,
    stops: [],
    wishlist: [],
    flights: [],
    stays: [],
    bookings: [],
    expenses: [],
    packing: [],
  };
}
