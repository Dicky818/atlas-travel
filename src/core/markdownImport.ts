import type { AtlasStop, AtlasWishlistItem } from './schema';
import { extractGourmetInfo, inferStopCategory } from './migrateV1ToV2';

function stripMd(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\\\$/g, '$')
    .trim();
}

export function parseMarkdownToV2(
  markdown: string,
  tripId: string,
  startDate = '',
): { stops: AtlasStop[]; wishlist: AtlasWishlistItem[]; daysDetected: number[] } {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const stops: AtlasStop[] = [];
  const wishlist: AtlasWishlistItem[] = [];
  const daysSet = new Set<number>();

  let currentDay: number | null = null;
  let currentDate = '';
  const sortCounter: Record<number, number> = {};
  const now = new Date().toISOString();

  const deriveDate = (day: number): string => {
    if (!startDate) return '';
    const d = new Date(`${startDate}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return '';
    d.setUTCDate(d.getUTCDate() + (day - 1));
    return d.toISOString().slice(0, 10);
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const heading = line.match(/^#{1,4}\s+(?:Day\s*(\d+)|第\s*(\d+)\s*天)(.*)$/i);
    if (heading) {
      const dayNum = Number(heading[1] || heading[2]);
      if (Number.isFinite(dayNum) && dayNum > 0) {
        currentDay = dayNum;
        daysSet.add(dayNum);
        const rest = heading[3] || '';
        const iso = rest.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
        const zh = rest.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
        if (iso) {
          currentDate = `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
        } else if (zh) {
          currentDate = `${zh[1]}-${zh[2].padStart(2, '0')}-${zh[3].padStart(2, '0')}`;
        } else {
          currentDate = deriveDate(dayNum);
        }
        continue;
      }
    }

    if (currentDay === null) continue;

    // Alternatives / Wishlist bullet
    const altMatch = line.match(/^[-*•]\s*\*{0,2}(?:順路備選景點|備選景點|備案景點)[：:]\*{0,2}\s*(.+)$/);
    if (altMatch) {
      const entries = stripMd(altMatch[1])
        .split(/[、,，]/)
        .map((s) => s.replace(/[。.]$/, '').trim())
        .filter(Boolean);
      for (const title of entries) {
        wishlist.push({
          id: crypto.randomUUID(),
          tripId,
          dayNumber: currentDay,
          title,
          category: inferStopCategory(title, ''),
          location: '',
          lat: null,
          lng: null,
          note: '',
          createdAt: now,
        });
      }
      continue;
    }

    // Markdown table row
    if (line.startsWith('|') && line.endsWith('|')) {
      const cells = line
        .slice(1, -1)
        .split('|')
        .map((c) => stripMd(c));
      if (cells.length < 2) continue;
      if (cells.every((c) => /^[:\-\s]+$/.test(c))) continue;
      if (/^時間$|^Time$/i.test(cells[0])) continue;

      const timeRange = cells[0];
      const title = cells[1];
      if (!title) continue;

      const timeMatch = timeRange.match(/(\d{1,2}:\d{2})(?:\s*[-–]\s*(\d{1,2}:\d{2}))?/);
      const time = timeMatch ? timeMatch[1].padStart(5, '0') : '';
      const endTime = timeMatch?.[2] ? timeMatch[2].padStart(5, '0') : '';

      const transitHint = cells[2] && !/^[-－—]$/.test(cells[2]) ? cells[2] : '';
      const durationHint = cells[3] && !/^[-－—]$/.test(cells[3]) ? cells[3] : '';
      const rawNote = cells[4] && !/^[-－—]$/.test(cells[4]) ? cells[4] : '';

      const gourmet = extractGourmetInfo(title, rawNote);
      const category = gourmet ? 'food' : inferStopCategory(title, rawNote);
      const plainNote = gourmet
        ? rawNote
            .replace(/食甚麼[：:][^。]+。?/g, '')
            .replace(/預算[：:][^。]+。?/g, '')
            .replace(/參考[：:][^。]+。?/g, '')
            .replace(/[^\s。]*Tabelog[^\s。]*[：:]\s*https?:\/\/\S+/gi, '')
            .replace(/https?:\/\/\S+/g, '')
            .trim()
        : rawNote;

      sortCounter[currentDay] = (sortCounter[currentDay] || 0) + 1;
      stops.push({
        id: crypto.randomUUID(),
        tripId,
        dayNumber: currentDay,
        date: currentDate,
        time,
        endTime,
        title,
        category,
        location: '',
        lat: null,
        lng: null,
        transitHint,
        durationHint,
        note: plainNote,
        gourmet,
        sortOrder: sortCounter[currentDay],
        legacyActivity: rawNote,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return {
    stops,
    wishlist,
    daysDetected: Array.from(daysSet).sort((a, b) => a - b),
  };
}
