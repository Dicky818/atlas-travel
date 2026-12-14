# Atlas Travel

全新重建的 **Nordic Editorial × Map-First** 個人旅遊行程規劃與美食簿 Web App。

## 核心特色
- **Map-First 空間畫布**：桌機雙欄（左可拖曳時間軸＋右全高 **MapLibre GL JS** 向量地圖）；手機全螢幕地圖＋三段式可切換 Bottom Sheet。
- **結構化美食卡片（Gourmet Card）**：自動呈現 Tabelog 評分／百名店徽章、必點招牌（食甚麼）、人均 JPY / HK\$ Spending Range、僅收現金提醒與一鍵導航／開啟 Tabelog。
- **4 大情境工作區**：`行程地圖`（含 Live Mode 今日旅伴與順路備選抽屜）、`票券住宿`（登機證式航班／住宿／租車預訂）、`預算分帳`（自動彙總美食預算 vs 實支多幣別帳本）、`行前助手`（冬季打包範本、Markdown 批次匯入、Gemini 旅遊顧問）。
- **Local-First + 私有 GitHub Repo 同步**：以 IndexedDB 即時離線快取，背景同步至私有 Repo `atlas-v2/`，首次連結舊版 `trip-webapp-data` 時自動建立不可變 `backups/v1-YYYYMMDD/` 快照並無損升級所有旅程與美食資料，完全不破壞舊版 App。
- **Nordic Editorial 雙色主題**：清透淺色與夜間深色模式一鍵切換，地圖樣式（CARTO Positron / Dark Matter）同步聯動。

## 開發指令
```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```
