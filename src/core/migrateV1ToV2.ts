import type {
  AtlasBooking,
  AtlasExpense,
  AtlasFlight,
  AtlasGourmet,
  AtlasIndexV2,
  AtlasPackingItem,
  AtlasStay,
  AtlasStop,
  AtlasTripBundleV2,
  AtlasTripMeta,
  AtlasWishlistItem,
  StopCategory,
} from './schema';

export interface LegacyIndexV1 {
  version?: number;
  profile?: { Display_Name?: string } | null;
  trips?: Array<{
    Trip_ID: string;
    Trip_Name: string;
    Start_Date: string;
    End_Date: string;
    Base_Currency?: string;
    Status?: string;
    Created_At?: string;
    Updated_At?: string;
    Deleted_At?: string | null;
  }>;
}

export interface LegacyTripBundleV1 {
  tripId: string;
  flights?: Array<Record<string, unknown>>;
  accommodations?: Array<Record<string, unknown>>;
  bookings?: Array<Record<string, unknown>>;
  itinerary?: Array<Record<string, unknown>>;
  alternatives?: Array<Record<string, unknown>>;
  expenses?: Array<Record<string, unknown>>;
  packingItems?: Array<Record<string, unknown>>;
}

function toNum(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function toStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.trim() : fallback;
}

export function inferStopCategory(title: string, detail: string): StopCategory {
  const combined = `${title} ${detail}`;
  if (/食甚麼|Tabelog|tabelog\.com|晚餐|午餐|早午餐|早餐|拉麵|壽司|政寿司|燒肉|居酒屋|湯咖哩|海鮮丼|甜品|甜點|咖啡廳|下午茶|豚丼|蟹|LeTAO|Suage|GARAKU|信玄|一幻|大磯|滝波/.test(combined)) {
    return 'food';
  }
  if (/機場|入境|登機|租車|還車|驅車|前往|返回/.test(title)) {
    return 'transport';
  }
  if (/Airbnb|Check-in|退房|飯店|酒店|民宿/.test(title)) {
    return 'stay';
  }
  if (/購物|商圈|採購|Outlet|Don Quijote|PARCO|商店街|札幌工廠/.test(title)) {
    return 'shopping';
  }
  if (/滑雪|溫泉|泡湯|纜車/.test(title)) {
    return 'activity';
  }
  return 'sight';
}

export function extractGourmetInfo(title: string, rawText: string): AtlasGourmet | null {
  const clean = rawText.replace(/\\\$/g, '$');
  const hasFoodSignal =
    /食甚麼[：:]/.test(clean) ||
    /tabelog\.com/i.test(clean) ||
    /Tabelog/i.test(clean) ||
    /預算[：:].*¥/.test(clean);

  if (!hasFoodSignal && inferStopCategory(title, clean) !== 'food') {
    return null;
  }

  const mustOrderMatch = clean.match(/食甚麼[：:]\s*([^。]+)/);
  const mustOrder = mustOrderMatch ? mustOrderMatch[1].trim() : '';

  const budgetSectionMatch = clean.match(/預算[：:]\s*([^。]+)/);
  const budgetDisplay = budgetSectionMatch ? budgetSectionMatch[1].trim() : '';

  const yenMatches = Array.from(budgetDisplay.matchAll(/¥\s*([\d,]+)/g)).map((m) =>
    Number(m[1].replace(/,/g, '')),
  );
  const budgetMinJpy = yenMatches.length > 0 ? Math.min(...yenMatches) : null;
  const budgetMaxJpy = yenMatches.length > 0 ? Math.max(...yenMatches) : null;

  const urlMatch = clean.match(/https?:\/\/[^\s)）」]+/);
  const tabelogUrl = urlMatch ? urlMatch[0] : '';

  const scoreMatch = clean.match(/Tabelog\s*([0-9]\.[0-9]{2}(?:-[0-9]\.[0-9]{2})?)/i);
  const googleMatch = clean.match(/Google\s*([0-9]\.[0-9])/i);
  const tabelogScore = scoreMatch
    ? `Tabelog ${scoreMatch[1]}`
    : googleMatch
      ? `Google ${googleMatch[1]}`
      : '';

  const isHyakumeiten = /百名店/.test(clean);
  const cashOnly = /僅收現金|只收現金|現金のみ/.test(clean);

  return {
    mustOrder,
    budgetMinJpy,
    budgetMaxJpy,
    budgetDisplay,
    tabelogScore,
    tabelogUrl,
    isHyakumeiten,
    cashOnly,
  };
}

export function parseStructuredActivity(rawActivity: string, rawNote: string) {
  const clean = rawActivity.replace(/\\\$/g, '$').trim();

  const timeRangeMatch = clean.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/);
  const endTime = timeRangeMatch ? timeRangeMatch[2].padStart(5, '0') : '';

  const transitMatch = clean.match(/交通\s*([^｜|）)]+)/);
  const transitHint = transitMatch ? transitMatch[1].trim() : '';

  const durationMatch = clean.match(/停留\s*([^｜|）)]+)/);
  const durationHint = durationMatch ? durationMatch[1].trim() : '';

  // Extract the human-readable description after the metadata prefix
  const parts = clean.split('｜');
  let bodyNote = '';
  if (parts.length >= 2) {
    const lastPart = parts.slice(1).join('｜').trim();
    // Avoid duplicating raw Tabelog URL / 食甚麼 in plain note if gourmet block will render it
    bodyNote = lastPart
      .replace(/食甚麼[：:][^。]+。?/g, '')
      .replace(/預算[：:][^。]+。?/g, '')
      .replace(/參考[：:][^。]+。?/g, '')
      .replace(/[^\s。]*Tabelog[^\s。]*[：:]\s*https?:\/\/\S+/gi, '')
      .replace(/https?:\/\/\S+/g, '')
      .trim();
  } else if (!timeRangeMatch) {
    bodyNote = clean;
  }

  const combinedNote = [bodyNote, rawNote.trim()].filter(Boolean).join('\n');

  return {
    endTime,
    transitHint,
    durationHint,
    note: combinedNote,
  };
}

export function migrateIndexV1ToV2(v1: LegacyIndexV1): AtlasIndexV2 {
  const trips: AtlasTripMeta[] = (v1.trips || [])
    .filter((t) => !t.Deleted_At)
    .map((t) => ({
      id: t.Trip_ID,
      name: t.Trip_Name || '未命名旅程',
      startDate: t.Start_Date || '',
      endDate: t.End_Date || '',
      baseCurrency: t.Base_Currency || 'HKD',
      status: t.Status || 'planning',
      createdAt: t.Created_At || '',
      updatedAt: t.Updated_At || '',
    }));

  return {
    schemaVersion: 2,
    migratedFromV1At: new Date().toISOString(),
    profileName: v1.profile?.Display_Name || '旅人',
    trips,
  };
}

export function migrateTripBundleV1ToV2(v1: LegacyTripBundleV1): AtlasTripBundleV2 {
  const tripId = v1.tripId;

  const stops: AtlasStop[] = (v1.itinerary || []).map((row, index) => {
    const title = toStr(row.Activity_Name) || toStr(row.Activity) || `站點 ${index + 1}`;
    const legacyActivity = toStr(row.Activity);
    const legacyNote = toStr(row.Note);
    const parsed = parseStructuredActivity(legacyActivity, legacyNote);
    const gourmet = extractGourmetInfo(title, `${legacyActivity} ${legacyNote}`);
    const category = gourmet ? 'food' : inferStopCategory(title, `${legacyActivity} ${legacyNote}`);

    return {
      id: toStr(row.Itinerary_ID) || `stop-${index + 1}`,
      tripId,
      dayNumber: Math.max(1, toNum(row.Day_Number) ?? 1),
      date: toStr(row.Date),
      time: toStr(row.Time),
      endTime: parsed.endTime,
      title,
      category,
      location: toStr(row.Location),
      lat: toNum(row.Lat),
      lng: toNum(row.Lng),
      transitHint: parsed.transitHint,
      durationHint: parsed.durationHint,
      note: parsed.note,
      gourmet,
      sortOrder: toNum(row.Sort_Order) ?? index + 1,
      legacyActivity,
      createdAt: toStr(row.Created_At),
      updatedAt: toStr(row.Updated_At),
    };
  });

  const wishlist: AtlasWishlistItem[] = (v1.alternatives || []).map((row, index) => {
    const title = toStr(row.Activity_Name) || toStr(row.Activity) || `備選 ${index + 1}`;
    const note = toStr(row.Note);
    return {
      id: toStr(row.Alt_ID) || `wish-${index + 1}`,
      tripId,
      dayNumber: Math.max(1, toNum(row.Day_Number) ?? 1),
      title,
      category: inferStopCategory(title, note),
      location: toStr(row.Location),
      lat: toNum(row.Lat),
      lng: toNum(row.Lng),
      note,
      createdAt: toStr(row.Created_At),
    };
  });

  const flights: AtlasFlight[] = (v1.flights || []).map((row, index) => ({
    id: toStr(row.Flight_ID) || `flt-${index + 1}`,
    tripId,
    flightNo: toStr(row.Flight_No),
    airline: toStr(row.Airline),
    departureDate: toStr(row.Flight_Date),
    departureTime: toStr(row.Departure_Time),
    departureLocation: toStr(row.Departure_Location),
    arrivalDate: toStr(row.Arrival_Date),
    arrivalTime: toStr(row.Arrival_Time),
    arrivalLocation: toStr(row.Arrival_Location),
    duration: toStr(row.Duration),
    status: toStr(row.Status, 'Confirmed'),
    note: '',
  }));

  const stays: AtlasStay[] = (v1.accommodations || []).map((row, index) => ({
    id: toStr(row.Accommodation_ID) || `stay-${index + 1}`,
    tripId,
    name: toStr(row.Name) || '住宿',
    address: toStr(row.Address),
    checkInDate: toStr(row.Check_In_Date),
    checkOutDate: toStr(row.Check_Out_Date),
    price: toNum(row.Price) ?? 0,
    currency: 'HKD',
    note: '',
  }));

  const bookings: AtlasBooking[] = (v1.bookings || []).map((row, index) => ({
    id: toStr(row.Booking_ID) || `book-${index + 1}`,
    tripId,
    name: toStr(row.Booking_Name) || '預訂',
    bookingType: toStr(row.Booking_Type, '票券'),
    location: toStr(row.Location),
    date: toStr(row.Date),
    price: toNum(row.Price) ?? 0,
    currency: 'JPY',
    confirmationNo: '',
    note: '',
  }));

  const expenses: AtlasExpense[] = (v1.expenses || []).map((row, index) => ({
    id: toStr(row.Expense_ID) || `exp-${index + 1}`,
    tripId,
    date: toStr(row.Date),
    mainCategory: toStr(row.Main_Category, '其他'),
    subCategory: toStr(row.Sub_Category, '其他'),
    note: toStr(row.Note),
    originalAmount: toNum(row.Original_Amount) ?? 0,
    currency: toStr(row.Currency, 'JPY'),
    exchangeRate: toNum(row.Exchange_Rate) ?? 1,
    baseAmount: toNum(row.Base_Amount) ?? 0,
    payer: toStr(row.Payer, '自己'),
    createdAt: toStr(row.Created_At),
  }));

  const packing: AtlasPackingItem[] = (v1.packingItems || []).map((row, index) => ({
    id: toStr(row.id) || `pack-${index + 1}`,
    name: toStr(row.name) || '物品',
    category: toStr(row.category, '隨身必備'),
    checked: Boolean(row.checked),
  }));

  return {
    schemaVersion: 2,
    tripId,
    stops,
    wishlist,
    flights,
    stays,
    bookings,
    expenses,
    packing,
  };
}
