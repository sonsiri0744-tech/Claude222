# Makro Delivery Tracker — Full Upgrade Plan

This is a large multi-area change. Before implementing, here's the scope and approach.

## 1. Persistence hardening (`src/lib/delivery-store.ts`)
- Wrap all `localStorage` writes in try/catch.
- Mirror writes to `sessionStorage` as a fallback.
- On `load()`: try `localStorage` first, fall back to `sessionStorage`.
- Add listeners: `visibilitychange` (save when hidden), `beforeunload`, `pagehide`.
- Add a debounced 500ms backup save.

## 2. Theme system (Light Makro / Dark)
- Add `theme: "dark" | "light"` to store, persisted under key `makro-theme` (default `dark`).
- Add `useTheme()` hook + `actions.toggleTheme()`.
- Toggle `document.documentElement.classList` between `dark` and `light`.
- Extend `src/styles.css` with `.light` token overrides (Makro red palette: `#CC0000` primary, `#FFFFFF` bg, `#1A1A1A` text, etc.).
- Add a sun/moon toggle button in the header area of `src/routes/index.tsx`.

## 3. New Session fields (backward-compatible via `normalizeBill` / new `normalizeSession`)
- `Session.clockInTime`, `clockOutTime`, `departureTime`, `departurePhoto` (in-memory only, like other photos).
- `Session.viewMode: "load" | "deliver"` (default `"load"`).
- `Bill.subBillCount: number` (default 1), `Bill.pointLabel?: string`.
- New action: `actions.setClockIn()`, `actions.setDeparture()`, `actions.setViewMode()`, `actions.setSubBillCount()`.

## 4. New Session sheet (`NewSessionSheet.tsx`)
- Relabel "จำนวนบิล" → "จำนวนจุดส่ง" with helper text.
- Summary chip showing "X จุด".

## 5. Clock-in / Departure UI
- New component `ClockInSection.tsx` rendered above the bills list on the Load tab.
- Buttons: "บันทึกเวลาเข้างาน" / "บันทึกเวลาออกเดินทาง" (requires photo).
- Show entered times + duration "X ชม. Y นาที".
- Warning (not block) if clock-in outside 04:00–12:00.
- Departure share block: text template `กะ HH:MM น. (รอบที่ N) ออก HH:MM น.` with copy + LINE share.

## 6. Bills list sort toggle (`LoadTab.tsx`)
- Sticky toggle `[📦 โหลดลัง 1→9] [🚚 ส่งของ 9→1]`.
- Persists per session via `viewMode`.

## 7. Bill card improvements
- subBillCount stepper inside each bill.
- Proof progress indicator `[📄✅][📦✅][💳⏳]` (slot `payment` disabled when `deliveryStatus === "noone"`).

## 8. Photo timestamp overlay (`LineComposer.tsx` / proof upload path)
- Per-bill checkbox "ใส่ Timestamp บนรูป".
- On file pick: draw image to canvas, overlay Thai datetime `DD/MM/YYYY+543 HH:MM:SS` bottom-right with semi-transparent black bg, white monospace text, then convert back to File before passing to `setPhoto`.

## 9. Driving mode (`DrivingMode.tsx`)
- Full-screen overlay launched from header button.
- Shows current bill (next undelivered), huge "ส่งสำเร็จ" / "ถัดไป" buttons (min 80px).
- Close X in top corner.

## 10. Constraints
- All new fields backward-compatible via `??` defaults.
- All button taps `vibrate(12)`.
- No new dependencies.
- Thai labels throughout.

## Technical notes
- File scope: `delivery-store.ts`, `styles.css`, `routes/index.tsx`, `NewSessionSheet.tsx`, `LoadTab.tsx`, `DeliverTab.tsx`, `LineComposer.tsx`, plus new `ClockInSection.tsx`, `DrivingMode.tsx`, `ThemeToggle.tsx`, `ProofProgress.tsx`.
- Departure photo stored in the same in-memory photo Map under key `session:<id>:departure` (not persisted — matches existing photo model).
- Timestamp overlay is pure Canvas, no library.

This is a significant amount of work (~10 files, ~1000+ lines). Approve and I'll execute it in one pass with parallel writes.
