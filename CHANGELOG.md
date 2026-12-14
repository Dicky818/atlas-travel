# Changelog

## v1.0.0 (2026-12-14)
- 全新建立獨立專案 **Atlas Travel**（Nordic Editorial × 清透向量地圖風，支援淺色／深色雙主題）。
- 採用 Feature-Sliced 架構 + Zustand + Zod + MapLibre GL JS（CARTO Positron / Dark Matter 向量圖磚）+ dnd-kit + IndexedDB Local-First 快取。
- 實作 4 大情境空間：`行程地圖`（桌機雙欄 / 手機三段式 Bottom Sheet / Live Mode / 備選清單抽屜 / 結構化 Tabelog 美食卡）、`票券住宿`、`預算分帳`、`行前助手`。
- 實作無損 `v1 → v2` 自動遷移引擎與不可變 `backups/v1-YYYYMMDD/` 快照，完整承接 `trip-webapp-data` 所有既有旅程、坐標、美食攻略與支出紀錄。
