import { useEffect, useState, useCallback, useSyncExternalStore } from "react";

export type CrateCounts = { red: number; gray: number; vip: number };

export type DeliveryStatusKey =
  | "delivered"
  | "partial"
  | "noone"
  | "reschedule";

export type PaymentStatusKey =
  | "paid_cash"
  | "paid_app"
  | "scan_followup"
  | "transferred"
  | "unpaid"
  | "no_contact";

export type ProofFlags = { bill: boolean; delivery: boolean; payment: boolean };

export const DELIVERY_STATUSES: ReadonlyArray<{
  key: DeliveryStatusKey;
  label: string;
  icon: string;
  cls: string;
}> = [
  { key: "delivered", label: "จัดส่งเรียบร้อย", icon: "✅", cls: "bg-success/15 text-success border-success/40" },
  { key: "partial", label: "ส่งบางส่วน", icon: "⚠️", cls: "bg-crate-vip/15 text-crate-vip border-crate-vip/40" },
  { key: "noone", label: "ไม่มีคนรับ", icon: "❌", cls: "bg-crate-red/15 text-crate-red border-crate-red/40" },
  { key: "reschedule", label: "นัดส่งใหม่", icon: "📅", cls: "bg-primary/15 text-primary border-primary/40" },
];

export const PAYMENT_STATUSES: ReadonlyArray<{
  key: PaymentStatusKey;
  label: string;
}> = [
  { key: "paid_cash", label: "ชำระเงินแล้ว" },
  { key: "paid_app", label: "ลูกค้าชำระผ่านแอพ" },
  { key: "scan_followup", label: "ลูกค้าสแกนตามมา ขนส่งจะตามยอดให้" },
  { key: "transferred", label: "โอนเงินแล้ว" },
  { key: "unpaid", label: "ยังไม่ชำระ" },
  { key: "no_contact", label: "ติดต่อไม่ได้" },
];

export function deliveryLabel(k: DeliveryStatusKey | null | undefined) {
  return DELIVERY_STATUSES.find((x) => x.key === k)?.label ?? null;
}
export function paymentLabel(k: PaymentStatusKey | null | undefined) {
  return PAYMENT_STATUSES.find((x) => x.key === k)?.label ?? null;
}

export type Bill = {
  id: string;
  number: number;
  crates: CrateCounts;
  delivered: boolean;
  photoSent: boolean;
  notes: string;
  customerName: string;
  phone: string;
  location: string;
  deliveryStatus: DeliveryStatusKey | null;
  paymentStatus: PaymentStatusKey | null;
  proofFlags: ProofFlags;
  subBillCount: number;
  pointLabel: string;
};
export type NoteEntry = {
  id: string;
  type: "problem" | "outstanding" | "general";
  text: string;
  amount?: number;
  billRef?: number;
  createdAt: number;
};
export type Session = {
  id: string;
  date: string; // ISO date (YYYY-MM-DD)
  round: 1 | 2;
  billCount: number;
  bills: Bill[];
  notes: NoteEntry[];
  locked: boolean;
  createdAt: number;
  clockInTime: string | null;
  clockOutTime: string | null;
  departureTime: string | null;
  viewMode: "load" | "deliver";
  clockInShared: boolean;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  location: string;
  billCount: number;
  lastSeen: number;
  createdAt: number;
};

const KEY = "makro-delivery-v1";
const ACTIVE_KEY = "makro-delivery-active";
const CUST_KEY = "makro-delivery-customers-v1";
const THEME_KEY = "makro-theme";

export type Theme = "dark" | "light";

type State = {
  sessions: Session[];
  activeId: string | null;
  customers: Customer[];
  theme: Theme;
};

function normalizeBill(b: Partial<Bill> & { id: string; number: number }): Bill {
  return {
    id: b.id,
    number: b.number,
    crates: b.crates ?? { red: 0, gray: 0, vip: 0 },
    delivered: !!b.delivered,
    photoSent: !!b.photoSent,
    notes: b.notes ?? "",
    customerName: b.customerName ?? "",
    phone: b.phone ?? "",
    location: b.location ?? "",
    deliveryStatus: b.deliveryStatus ?? null,
    paymentStatus: b.paymentStatus ?? null,
    proofFlags: b.proofFlags ?? { bill: false, delivery: false, payment: false },
    subBillCount: Math.max(1, b.subBillCount ?? 1),
    pointLabel: b.pointLabel ?? `จุดที่ ${b.number}`,
  };
}

function normalizeSession(s: Partial<Session> & { id: string }): Session {
  return {
    id: s.id,
    date: s.date ?? new Date().toISOString().slice(0, 10),
    round: (s.round as 1 | 2) ?? 1,
    billCount: s.billCount ?? (s.bills?.length ?? 0),
    bills: (s.bills ?? []).map((b) => normalizeBill(b as Bill)),
    notes: s.notes ?? [],
    locked: !!s.locked,
    createdAt: s.createdAt ?? Date.now(),
    clockInTime: s.clockInTime ?? null,
    clockOutTime: s.clockOutTime ?? null,
    departureTime: s.departureTime ?? null,
    viewMode: s.viewMode ?? "load",
    clockInShared: !!s.clockInShared,
  };
}

function safeGet(key: string): string | null {
  try {
    const v = localStorage.getItem(key);
    if (v != null) return v;
  } catch {}
  try {
    return sessionStorage.getItem(key);
  } catch {}
  return null;
}

function load(): State {
  const empty: State = { sessions: [], activeId: null, customers: [], theme: "dark" };
  if (typeof window === "undefined") return empty;
  try {
    const raw = safeGet(KEY);
    const active = safeGet(ACTIVE_KEY);
    const custRaw = safeGet(CUST_KEY);
    const themeRaw = safeGet(THEME_KEY);
    const sessionsRaw: Session[] = raw ? JSON.parse(raw) : [];
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const kept = sessionsRaw
      .filter((s) => (s.createdAt ?? 0) >= cutoff)
      .map((s) => normalizeSession(s));
    const customers: Customer[] = custRaw ? JSON.parse(custRaw) : [];
    const theme: Theme = themeRaw === "light" ? "light" : "dark";
    return { sessions: kept, activeId: active || null, customers, theme };
  } catch {
    return empty;
  }
}

let state: State = { sessions: [], activeId: null, customers: [], theme: "dark" };
let initialized = false;
const listeners = new Set<() => void>();

function ensureInit() {
  if (!initialized && typeof window !== "undefined") {
    state = load();
    initialized = true;
    applyThemeClass(state.theme);
    installLifecycleListeners();
  }
}

function safeSet(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch {}
  try { sessionStorage.setItem(key, value); } catch {}
}
function safeRemove(key: string) {
  try { localStorage.removeItem(key); } catch {}
  try { sessionStorage.removeItem(key); } catch {}
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;
function persistNow() {
  if (typeof window === "undefined") return;
  try {
    safeSet(KEY, JSON.stringify(state.sessions));
    if (state.activeId) safeSet(ACTIVE_KEY, state.activeId);
    else safeRemove(ACTIVE_KEY);
    safeSet(CUST_KEY, JSON.stringify(state.customers));
    safeSet(THEME_KEY, state.theme);
  } catch (e) {
    console.warn("persist failed", e);
  }
}
function persist() {
  persistNow();
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(persistNow, 500);
}

let lifecycleInstalled = false;
function installLifecycleListeners() {
  if (lifecycleInstalled || typeof window === "undefined") return;
  lifecycleInstalled = true;
  try {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") persistNow();
    });
    window.addEventListener("beforeunload", persistNow);
    window.addEventListener("pagehide", persistNow);
  } catch {}
}

function applyThemeClass(t: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("light", t === "light");
  root.classList.toggle("dark", t === "dark");
}

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  ensureInit();
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot(): State {
  ensureInit();
  return state;
}

function getServerSnapshot(): State {
  return { sessions: [], activeId: null, customers: [], theme: "dark" };
}

function setState(updater: (s: State) => State) {
  state = updater(state);
  persist();
  emit();
}

export function useDeliveryState() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useActiveSession(): Session | null {
  const s = useDeliveryState();
  return s.sessions.find((x) => x.id === s.activeId) ?? null;
}

export function useTheme(): Theme {
  const s = useDeliveryState();
  return s.theme;
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function makeBills(count: number): Bill[] {
  return Array.from({ length: count }, (_, i) => normalizeBill({
    id: uid(),
    number: i + 1,
  }));
}

export const actions = {
  createSession(round: 1 | 2, billCount: number) {
    const today = new Date().toISOString().slice(0, 10);
    const sess: Session = normalizeSession({
      id: uid(),
      date: today,
      round,
      billCount,
      bills: makeBills(billCount),
      notes: [],
      locked: false,
      createdAt: Date.now(),
    });
    setState((s) => ({ ...s, sessions: [sess, ...s.sessions], activeId: sess.id }));
    return sess.id;
  },
  switchSession(id: string) {
    setState((s) => ({ ...s, activeId: id }));
  },
  deleteSession(id: string) {
    setState((s) => ({
      ...s,
      sessions: s.sessions.filter((x) => x.id !== id),
      activeId: s.activeId === id ? null : s.activeId,
    }));
  },
  updateActive(fn: (sess: Session) => Session) {
    setState((s) => {
      if (!s.activeId) return s;
      return {
        ...s,
        sessions: s.sessions.map((x) => (x.id === s.activeId ? fn(x) : x)),
      };
    });
  },
  updateBill(billId: string, fn: (b: Bill) => Bill) {
    actions.updateActive((sess) => ({
      ...sess,
      bills: sess.bills.map((b) => (b.id === billId ? fn(b) : b)),
    }));
  },
  incCrate(billId: string, key: keyof CrateCounts, delta: number) {
    actions.updateBill(billId, (b) => ({
      ...b,
      crates: { ...b.crates, [key]: Math.max(0, b.crates[key] + delta) },
    }));
  },
  toggleDelivered(billId: string) {
    actions.updateBill(billId, (b) => ({ ...b, delivered: !b.delivered }));
  },
  togglePhoto(billId: string) {
    actions.updateBill(billId, (b) => ({ ...b, photoSent: !b.photoSent }));
  },
  setBillNotes(billId: string, notes: string) {
    actions.updateBill(billId, (b) => ({ ...b, notes }));
  },
  setBillCustomer(
    billId: string,
    patch: Partial<Pick<Bill, "customerName" | "phone" | "location">>,
  ) {
    actions.updateBill(billId, (b) => ({ ...b, ...patch }));
  },
  setDeliveryStatus(billId: string, key: DeliveryStatusKey | null) {
    actions.updateBill(billId, (b) => ({ ...b, deliveryStatus: key }));
  },
  setPaymentStatus(billId: string, key: PaymentStatusKey | null) {
    actions.updateBill(billId, (b) => ({ ...b, paymentStatus: key }));
  },
  setProofFlag(billId: string, slot: keyof ProofFlags, v: boolean) {
    actions.updateBill(billId, (b) => ({
      ...b,
      proofFlags: { ...b.proofFlags, [slot]: v },
      photoSent: v || b.photoSent,
    }));
  },
  markDelivered(billId: string) {
    actions.updateBill(billId, (b) => ({
      ...b,
      delivered: true,
      deliveryStatus: b.deliveryStatus ?? "delivered",
    }));
  },
  upsertCustomerFromBill(billId: string) {
    const sess = state.sessions.find((s) => s.id === state.activeId);
    const bill = sess?.bills.find((b) => b.id === billId);
    if (!bill || !bill.customerName.trim()) return;
    const name = bill.customerName.trim();
    setState((s) => {
      const existing = s.customers.find(
        (c) => c.name.toLowerCase() === name.toLowerCase(),
      );
      if (existing) {
        return {
          ...s,
          customers: s.customers.map((c) =>
            c.id === existing.id
              ? {
                  ...c,
                  phone: bill.phone || c.phone,
                  location: bill.location || c.location,
                  billCount: c.billCount + 1,
                  lastSeen: Date.now(),
                }
              : c,
          ),
        };
      }
      const newCust: Customer = {
        id: uid(),
        name,
        phone: bill.phone,
        location: bill.location,
        billCount: 1,
        lastSeen: Date.now(),
        createdAt: Date.now(),
      };
      return { ...s, customers: [newCust, ...s.customers] };
    });
  },
  deleteCustomer(id: string) {
    setState((s) => ({ ...s, customers: s.customers.filter((c) => c.id !== id) }));
  },
  addNote(note: Omit<NoteEntry, "id" | "createdAt">) {
    actions.updateActive((sess) => ({
      ...sess,
      notes: [{ ...note, id: uid(), createdAt: Date.now() }, ...sess.notes],
    }));
  },
  updateNote(id: string, patch: Partial<NoteEntry>) {
    actions.updateActive((sess) => ({
      ...sess,
      notes: sess.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    }));
  },
  deleteNote(id: string) {
    actions.updateActive((sess) => ({
      ...sess,
      notes: sess.notes.filter((n) => n.id !== id),
    }));
  },
  lockSession() {
    actions.updateActive((sess) => ({
      ...sess,
      locked: true,
      clockOutTime: sess.clockOutTime ?? new Date().toISOString(),
    }));
  },
  setClockIn(iso: string | null) {
    actions.updateActive((sess) => ({ ...sess, clockInTime: iso }));
  },
  setDeparture(iso: string | null) {
    actions.updateActive((sess) => ({ ...sess, departureTime: iso }));
  },
  setViewMode(mode: "load" | "deliver") {
    actions.updateActive((sess) => ({ ...sess, viewMode: mode }));
  },
  setClockInShared(v: boolean) {
    actions.updateActive((sess) => ({ ...sess, clockInShared: v }));
  },
  setSubBillCount(billId: string, count: number) {
    actions.updateBill(billId, (b) => ({
      ...b,
      subBillCount: Math.max(1, Math.min(20, count)),
    }));
  },
  toggleTheme() {
    setState((s) => {
      const next: Theme = s.theme === "dark" ? "light" : "dark";
      applyThemeClass(next);
      return { ...s, theme: next };
    });
  },
};

/* ============ Customers ============ */

export function useCustomers(): Customer[] {
  const s = useDeliveryState();
  return s.customers;
}

export function searchCustomers(q: string, list: Customer[]): Customer[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  return list
    .filter((c) => c.name.toLowerCase().includes(t))
    .slice(0, 6);
}

/* ============ Nav intent (cross-tab jump) ============ */

export type NavIntent = { billIdx: number; sub: "crate" | "customer" | "proof" };
let navIntent: NavIntent | null = null;
const navListeners = new Set<() => void>();
export function setNavIntent(intent: NavIntent | null) {
  navIntent = intent;
  navListeners.forEach((l) => l());
}
export function useNavIntent(): NavIntent | null {
  return useSyncExternalStore(
    (cb) => {
      navListeners.add(cb);
      return () => navListeners.delete(cb);
    },
    () => navIntent,
    () => null,
  );
}

/* ============ In-memory photo store (not persisted) ============ */

type PhotoSlot = "bill" | "delivery" | "payment";
const photos = new Map<string, string>(); // key = `${billId}:${slot}`
const photoSubs = new Set<() => void>();
let photoVersion = 0;
const photoSnapshotCache = new Map<
  string,
  { version: number; value: Record<PhotoSlot, string | undefined> }
>();
function pkey(billId: string, slot: PhotoSlot) {
  return `${billId}:${slot}`;
}
export function setPhoto(billId: string, slot: PhotoSlot, file: File) {
  const prev = photos.get(pkey(billId, slot));
  if (prev) URL.revokeObjectURL(prev);
  const url = URL.createObjectURL(file);
  photos.set(pkey(billId, slot), url);
  actions.setProofFlag(billId, slot, true);
  photoVersion++;
  photoSubs.forEach((l) => l());
}
export function clearPhoto(billId: string, slot: PhotoSlot) {
  const prev = photos.get(pkey(billId, slot));
  if (prev) URL.revokeObjectURL(prev);
  photos.delete(pkey(billId, slot));
  actions.setProofFlag(billId, slot, false);
  photoVersion++;
  photoSubs.forEach((l) => l());
}
export function getPhoto(billId: string, slot: PhotoSlot): string | undefined {
  return photos.get(pkey(billId, slot));
}
export function useBillPhotos(billId: string): Record<PhotoSlot, string | undefined> {
  return useSyncExternalStore(
    (cb) => {
      photoSubs.add(cb);
      return () => photoSubs.delete(cb);
    },
    () => {
      const cached = photoSnapshotCache.get(billId);
      if (cached && cached.version === photoVersion) return cached.value;
      const value: Record<PhotoSlot, string | undefined> = {
        bill: photos.get(pkey(billId, "bill")),
        delivery: photos.get(pkey(billId, "delivery")),
        payment: photos.get(pkey(billId, "payment")),
      };
      photoSnapshotCache.set(billId, { version: photoVersion, value });
      return value;
    },
    () => ({ bill: undefined, delivery: undefined, payment: undefined }),
  );
}

export function totalsFor(bills: Bill[]) {
  return bills.reduce(
    (acc, b) => {
      acc.red += b.crates.red;
      acc.gray += b.crates.gray;
      acc.vip += b.crates.vip;
      return acc;
    },
    { red: 0, gray: 0, vip: 0 }
  );
}

export function thaiDate(iso: string) {
  // iso = YYYY-MM-DD
  const [y, m, d] = iso.split("-").map(Number);
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y + 543}`;
}

export function thaiDateTimeNow(date: Date = new Date()) {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = date.getFullYear() + 543;
  const HH = String(date.getHours()).padStart(2, "0");
  const MM = String(date.getMinutes()).padStart(2, "0");
  const SS = String(date.getSeconds()).padStart(2, "0");
  return `${dd}/${mm}/${yy} ${HH}:${MM}:${SS}`;
}

export function formatHM(iso: string | null | undefined): string {
  if (!iso) return "--:--";
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function durationLabel(fromIso: string | null, toIso: string | null): string {
  if (!fromIso || !toIso) return "";
  const ms = new Date(toIso).getTime() - new Date(fromIso).getTime();
  if (ms <= 0) return "";
  const mins = Math.floor(ms / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} นาที`;
  return `${h} ชม. ${m} นาที`;
}

// Apply a Thai datetime overlay to an image file and return a new File
export async function applyTimestampOverlay(file: File): Promise<File> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = URL.createObjectURL(file);
    });
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, w, h);
    const text = thaiDateTimeNow();
    const fontSize = Math.max(18, Math.round(w / 32));
    ctx.font = `bold ${fontSize}px ui-monospace, "SFMono-Regular", Menlo, monospace`;
    ctx.textBaseline = "bottom";
    const padding = Math.round(fontSize * 0.5);
    const metrics = ctx.measureText(text);
    const tw = metrics.width + padding * 2;
    const th = fontSize + padding;
    const x = w - tw - padding;
    const y = h - padding;
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(x, y - th + padding * 0.3, tw, th);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, x + padding, y);
    URL.revokeObjectURL(img.src);
    const blob: Blob | null = await new Promise((res) =>
      canvas.toBlob((b) => res(b), "image/jpeg", 0.9),
    );
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + "-ts.jpg", {
      type: "image/jpeg",
    });
  } catch (e) {
    console.warn("timestamp overlay failed", e);
    return file;
  }
}

/* ============ Session-level photos (in-memory) ============ */
const sessionPhotos = new Map<string, string>();
let sessionPhotoVersion = 0;
const sessionPhotoSubs = new Set<() => void>();
const sessionPhotoCache = new Map<string, { version: number; value: string | undefined }>();
export function setSessionPhoto(sessionId: string, file: File) {
  const prev = sessionPhotos.get(sessionId);
  if (prev) URL.revokeObjectURL(prev);
  sessionPhotos.set(sessionId, URL.createObjectURL(file));
  sessionPhotoVersion++;
  sessionPhotoSubs.forEach((l) => l());
}
export function clearSessionPhoto(sessionId: string) {
  const prev = sessionPhotos.get(sessionId);
  if (prev) URL.revokeObjectURL(prev);
  sessionPhotos.delete(sessionId);
  sessionPhotoVersion++;
  sessionPhotoSubs.forEach((l) => l());
}
export function useSessionPhoto(sessionId: string): string | undefined {
  return useSyncExternalStore(
    (cb) => {
      sessionPhotoSubs.add(cb);
      return () => sessionPhotoSubs.delete(cb);
    },
    () => {
      const c = sessionPhotoCache.get(sessionId);
      if (c && c.version === sessionPhotoVersion) return c.value;
      const v = sessionPhotos.get(sessionId);
      sessionPhotoCache.set(sessionId, { version: sessionPhotoVersion, value: v });
      return v;
    },
    () => undefined,
  );
}

export function vibrate(ms: number | number[] = 12) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try { navigator.vibrate(ms); } catch {}
  }
}

// Convenience hook to ensure rerender after mount (hydration safe)
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}

export { uid };
