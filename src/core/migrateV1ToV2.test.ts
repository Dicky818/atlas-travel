import { describe, it, expect } from 'vitest';
import {
  extractGourmetInfo,
  migrateIndexV1ToV2,
  migrateTripBundleV1ToV2,
} from './migrateV1ToV2';
import { computeGourmetBudget, toBaseAmount } from './currency';
import { parseMarkdownToV2 } from './markdownImport';

describe('v1 -> v2 lossless migration engine', () => {
  it('migrates v1 index while filtering soft-deleted trips', () => {
    const v2 = migrateIndexV1ToV2({
      version: 1,
      profile: { Display_Name: 'Dicky' },
      trips: [
        {
          Trip_ID: 't1',
          Trip_Name: '2027 Sapporo',
          Start_Date: '2027-01-13',
          End_Date: '2027-01-20',
          Base_Currency: 'HKD',
        },
        {
          Trip_ID: 't2',
          Trip_Name: 'Deleted Trip',
          Start_Date: '2025-01-01',
          End_Date: '2025-01-02',
          Deleted_At: '2025-02-01T00:00:00Z',
        },
      ],
    });

    expect(v2.schemaVersion).toBe(2);
    expect(v2.profileName).toBe('Dicky');
    expect(v2.trips).toHaveLength(1);
    expect(v2.trips[0].name).toBe('2027 Sapporo');
  });

  it('extracts structured Tabelog Gourmet data from v1 Sapporo activity text', () => {
    const raw =
      '09:30 - 11:30（交通 5分鐘｜停留 2小時）｜食甚麼：招牌「わがまま丼（自選3種/4種海鮮丼）」。預算：¥2,500-¥4,000/人（約HK$130-$210）。Tabelog 3.59：https://tabelog.com/hokkaido/rstLst/?vs=1&sw=%E6%BB%9D%E6%B3%A2';
    const gourmet = extractGourmetInfo('三角市場爆丼早午餐（北のどんぶり屋 滝波食堂）', raw);

    expect(gourmet).not.toBeNull();
    expect(gourmet?.mustOrder).toContain('わがまま丼');
    expect(gourmet?.budgetMinJpy).toBe(2500);
    expect(gourmet?.budgetMaxJpy).toBe(4000);
    expect(gourmet?.tabelogScore).toBe('Tabelog 3.59');
    expect(gourmet?.tabelogUrl).toContain('tabelog.com');
  });

  it('preserves coordinates, expenses, and alternatives during v1 -> v2 bundle migration', () => {
    const bundle = migrateTripBundleV1ToV2({
      tripId: 'sapporo-id',
      itinerary: [
        {
          Itinerary_ID: 'it-1',
          Day_Number: 5,
          Date: '2027-01-17',
          Time: '18:30',
          Activity_Name: '晚餐：らーめん信玄 南6条店',
          Activity:
            '18:30 - 20:30（交通 45分鐘｜停留 2小時）｜食甚麼：信州コク味噌拉麵＋炒飯。預算：¥1,000-¥1,600/人（約HK$55-$85）。信玄 Tabelog 3.67（百名店2025）：https://tabelog.com/hokkaido/rstLst/?vs=1&sw=shingen',
          Location: 'らーめん信玄 南6条店',
          Lat: 43.052305,
          Lng: 141.346889,
          Sort_Order: 6,
        },
      ],
      alternatives: [
        {
          Alt_ID: 'alt-1',
          Day_Number: 5,
          Activity_Name: '定山溪二見吊橋雪景',
          Lat: 42.963012,
          Lng: 141.158258,
        },
      ],
      expenses: [
        {
          Expense_ID: 'exp-1',
          Date: '2027-01-13',
          Main_Category: '餐飲',
          Sub_Category: '晚餐',
          Note: '居酒屋',
          Original_Amount: 4500,
          Currency: 'JPY',
          Exchange_Rate: 0.052,
          Base_Amount: 234,
          Payer: '自己',
        },
      ],
    });

    expect(bundle.schemaVersion).toBe(2);
    expect(bundle.stops).toHaveLength(1);
    expect(bundle.stops[0].lat).toBe(43.052305);
    expect(bundle.stops[0].gourmet?.isHyakumeiten).toBe(true);
    expect(bundle.stops[0].transitHint).toBe('45分鐘');
    expect(bundle.wishlist).toHaveLength(1);
    expect(bundle.wishlist[0].lat).toBe(42.963012);
    expect(bundle.expenses).toHaveLength(1);
    expect(bundle.expenses[0].baseAmount).toBe(234);

    const budget = computeGourmetBudget(bundle.stops);
    expect(budget.foodStopCount).toBe(1);
    expect(budget.minJpy).toBe(1000);
    expect(budget.maxJpy).toBe(1600);
  });

  it('converts currencies and parses Markdown tables into v2 stops', () => {
    expect(toBaseAmount(1000, 'JPY')).toBe(52);
    const md = `
### Day 1：2027年1月13日（三）
| 時間 | 景點／活動 | 交通時間 | 預計停留時間 | 備註 |
| :--- | :--- | :--- | :--- | :--- |
| 18:30 - 20:30 | 晚餐：瑠玖&魚平 | 15分鐘 | 2小時 | 食甚麼：刺身盛合、花魚。預算：¥3,000-¥5,000/人。Tabelog：https://tabelog.com/hokkaido/rstLst/?vs=1&sw=rukku |
* **順路備選景點：** 狸小路商店街、札幌電視塔夜景。
`;
    const res = parseMarkdownToV2(md, 't1', '2027-01-13');
    expect(res.daysDetected).toEqual([1]);
    expect(res.stops).toHaveLength(1);
    expect(res.stops[0].gourmet?.budgetMinJpy).toBe(3000);
    expect(res.wishlist).toHaveLength(2);
  });
});
