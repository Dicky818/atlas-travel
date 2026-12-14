import type { AtlasTripBundleV2, AtlasTripMeta } from './schema';

const GEMINI_KEY_STORAGE = 'atlas_gemini_api_key';

export function getGeminiApiKey(): string {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setGeminiApiKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    else localStorage.removeItem(GEMINI_KEY_STORAGE);
  } catch {
    // ignore storage errors
  }
}

export async function askTravelAssistant(
  prompt: string,
  trip: AtlasTripMeta | null,
  bundle: AtlasTripBundleV2 | null,
): Promise<string> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('請先在下方設定你的 Gemini API Key（僅保存在本機瀏覽器）');
  }

  const tripSummary = trip
    ? `旅程：${trip.name}（${trip.startDate} 至 ${trip.endDate}），共 ${bundle?.stops.length || 0} 個行程站點、${bundle?.expenses.length || 0} 筆支出。`
    : '目前尚未選擇特定旅程。';

  const sampleStops = (bundle?.stops || [])
    .slice(0, 20)
    .map((s) => `Day ${s.dayNumber} ${s.time} ${s.title}${s.gourmet?.mustOrder ? `（食：${s.gourmet.mustOrder}）` : ''}`)
    .join('\n');

  const systemText = [
    '你是 Atlas Travel 專屬資深旅遊規劃顧問，以繁體中文簡潔、條理清晰回答。',
    tripSummary,
    sampleStops ? `部分行程參考：\n${sampleStops}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemText }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      }),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini 請求失敗 (${res.status})：${errText.slice(0, 120)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '（沒有收到回覆內容）';
}
