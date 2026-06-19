import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, PanInfo } from "motion/react";
import { Check, X, ImagePlus, Package, Truck, ScanLine, Loader2 } from "lucide-react";
import { CrateCounter } from "./CrateCounter";
import { LineComposer } from "./LineComposer";
import { ClockInSection } from "./ClockInSection";
import {
  DELIVERY_STATUSES,
  PAYMENT_STATUSES,
  actions,
  applyTimestampOverlay,
  searchCustomers,
  setPhoto,
  clearPhoto,
  useActiveSession,
  useBillPhotos,
  useCustomers,
  useNavIntent,
  setNavIntent,
  vibrate,
  type Bill,
  type Customer,
} from "@/lib/delivery-store";
import { toast } from "sonner";

type SubTab = "crate" | "customer" | "proof";

export function LoadTab() {
  const sess = useActiveSession();
  const [activeIdx, setActiveIdx] = useState(0);
  const [sub, setSub] = useState<SubTab>("crate");
  const [composerBillId, setComposerBillId] = useState<string | null>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const intent = useNavIntent();

  useEffect(() => {
    if (intent) {
      setActiveIdx(intent.billIdx);
      setSub(intent.sub);
      setNavIntent(null);
    }
  }, [intent]);

  useEffect(() => {
    // scroll active pill into view
    const el = pillRef.current?.querySelector<HTMLButtonElement>(`[data-idx="${activeIdx}"]`);
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [activeIdx]);

  if (!sess) return null;

  const viewMode = sess.viewMode ?? "load";
  const orderedBills = viewMode === "deliver" ? [...sess.bills].reverse() : sess.bills;
  const bills = sess.bills; // canonical for indexing/actions
  const bill = bills[activeIdx];
  const composerBill =
    composerBillId ? bills.find((b) => b.id === composerBillId) ?? null : null;

  const hasData = (b: typeof bill) =>
    b.crates.red + b.crates.gray + b.crates.vip > 0;
  const hasPhotos = (b: Bill) =>
    b.proofFlags.bill || b.proofFlags.delivery || b.proofFlags.payment;

  const goto = (i: number) => {
    if (i < 0 || i >= bills.length) return;
    vibrate(8);
    setActiveIdx(i);
  };

  const jumpUnfinished = () => {
    const idx = bills.findIndex((b) => !hasData(b));
    if (idx >= 0) setActiveIdx(idx);
    else toast.success("ทุกบิลกรอกครบแล้ว 🎉");
  };

  const onSwipe = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -60) goto(activeIdx + 1);
    else if (info.offset.x > 60) goto(activeIdx - 1);
  };

  const completeDelivery = () => {
    actions.markDelivered(bill.id);
    actions.upsertCustomerFromBill(bill.id);
    vibrate([10, 30, 10]);
    setComposerBillId(bill.id);
  };

  return (
    <div className="pb-32">
      <ClockInSection />

      {/* View-mode toggle */}
      <div className="mx-4 mb-2 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-2 border border-border">
        {([
          ["load", "📦 โหลดลัง: 1→" + bills.length, <Package key="p" className="h-3.5 w-3.5" />],
          ["deliver", "🚚 ส่งของ: " + bills.length + "→1", <Truck key="t" className="h-3.5 w-3.5" />],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            onClick={() => actions.setViewMode(k as "load" | "deliver")}
            className={`tap-press h-9 rounded-lg font-bold text-xs ${
              viewMode === k
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Pills */}
      <div
        ref={pillRef}
        className="flex gap-2 overflow-x-auto no-scrollbar px-4 py-3 sticky top-[112px] bg-background/95 backdrop-blur z-10"
      >
        {orderedBills.map((b) => {
          const i = bills.findIndex((x) => x.id === b.id);
          const active = i === activeIdx;
          const done = b.delivered;
          const filled = hasData(b);
          let cls = "bg-surface-2 text-muted-foreground border-border";
          if (active) cls = "bg-primary text-primary-foreground border-primary";
          else if (done) cls = "bg-success/15 text-success border-success/30";
          else if (filled) cls = "bg-surface text-foreground border-border";
          return (
            <button
              key={b.id}
              data-idx={i}
              onClick={() => goto(i)}
              className={`tap-press relative shrink-0 h-12 min-w-[64px] rounded-xl border font-bold ${cls}`}
            >
              บิล {b.number}
              {b.customerName.trim() && (
                <span className="absolute -top-1 -left-1 h-2.5 w-2.5 rounded-full bg-accent-cyan border-2 border-background" />
              )}
              {done && (
                <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-success border-2 border-background" />
              )}
              {hasPhotos(b) && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-primary border-2 border-background" />
              )}
            </button>
          );
        })}
      </div>

      {/* Jump button */}
      <div className="px-4 pb-2">
        <button
          onClick={jumpUnfinished}
          className="tap-press text-xs text-primary font-bold"
        >
          ↪ ไปบิลที่ยังไม่กรอก
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={bill.id}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.2}
          onDragEnd={onSwipe}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.15 }}
          className="px-4 space-y-3"
        >
          <div className="flex items-end justify-between">
            <div>
              <div className="text-xs text-muted-foreground font-bold">
                {viewMode === "deliver" ? "กำลังส่ง" : "กำลังโหลด"} · จุดที่ {bill.number}
              </div>
              <div className="text-3xl font-black text-foreground">
                บิลที่ {bill.number}
                {bill.customerName.trim() && (
                  <span className="text-accent-cyan text-xl"> · {bill.customerName}</span>
                )}
              </div>
              <ProofProgress bill={bill} />
            </div>
            <div className="text-xs text-muted-foreground">
              {activeIdx + 1} / {bills.length}
            </div>
          </div>

          {/* SubBill count stepper */}
          <div className="flex items-center justify-between rounded-xl bg-surface-2 border border-border px-3 py-2">
            <div className="text-xs font-bold text-muted-foreground">
              จำนวนบิลในจุดนี้
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { actions.setSubBillCount(bill.id, (bill.subBillCount ?? 1) - 1); vibrate(8); }}
                className="tap-press h-8 w-8 rounded-lg bg-surface border border-border text-foreground font-black"
              >−</button>
              <span className="font-black text-foreground tabular-nums w-6 text-center">
                {bill.subBillCount ?? 1}
              </span>
              <button
                onClick={() => { actions.setSubBillCount(bill.id, (bill.subBillCount ?? 1) + 1); vibrate(8); }}
                className="tap-press h-8 w-8 rounded-lg bg-primary text-primary-foreground font-black"
              >+</button>
            </div>
          </div>

          {/* Sub-tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-surface-2 border border-border">
            {([
              ["crate", "📦 ลัง"],
              ["customer", "👤 ลูกค้า"],
              ["proof", "📷 หลักฐาน"],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setSub(k)}
                className={`tap-press h-10 rounded-lg font-bold text-sm ${
                  sub === k
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {sub === "crate" && (
            <div className="space-y-3">
              <CrateCounter
                label="ลังแดง 🔴"
                value={bill.crates.red}
                color="red"
                onChange={(d) => actions.incCrate(bill.id, "red", d)}
              />
              <CrateCounter
                label="ลังดำ ⚫"
                value={bill.crates.gray}
                color="gray"
                onChange={(d) => actions.incCrate(bill.id, "gray", d)}
              />
              <CrateCounter
                label="ลัง VIP 👑"
                value={bill.crates.vip}
                color="vip"
                onChange={(d) => actions.incCrate(bill.id, "vip", d)}
              />
              <textarea
                value={bill.notes}
                onChange={(e) => actions.setBillNotes(bill.id, e.target.value)}
                placeholder="โน้ตเพิ่มเติม..."
                rows={2}
                className="w-full rounded-xl bg-surface-2 border border-border px-3 py-2 text-foreground placeholder:text-muted-foreground resize-none"
              />
            </div>
          )}

          {sub === "customer" && <CustomerSub bill={bill} />}

          {sub === "proof" && <ProofSub bill={bill} />}

          {/* Complete button */}
          <button
            onClick={completeDelivery}
            className={`tap-press w-full h-14 rounded-xl font-extrabold text-lg flex items-center justify-center gap-2 border ${
              bill.delivered
                ? "bg-success/20 text-success border-success/40"
                : "bg-success text-background border-success"
            }`}
          >
            <Check className="h-5 w-5" />
            {bill.delivered ? "ส่งเรียบร้อย · ส่งหลักฐานอีกครั้ง" : "ส่งเรียบร้อย →"}
          </button>
        </motion.div>
      </AnimatePresence>

      {/* Bottom prev/next */}
      <div className="fixed bottom-[72px] inset-x-0 px-4">
        <div className="flex gap-2 bg-background/90 backdrop-blur rounded-xl">
          <button
            disabled={activeIdx === 0}
            onClick={() => goto(activeIdx - 1)}
            className="tap-press flex-1 h-12 rounded-xl bg-surface border border-border font-bold text-foreground disabled:opacity-40"
          >
            ← ก่อนหน้า
          </button>
          <button
            disabled={activeIdx === bills.length - 1}
            onClick={() => goto(activeIdx + 1)}
            className="tap-press flex-1 h-12 rounded-xl bg-surface border border-border font-bold text-foreground disabled:opacity-40"
          >
            ถัดไป →
          </button>
        </div>
      </div>

      <LineComposer
        open={!!composerBill}
        bill={composerBill}
        onClose={() => setComposerBillId(null)}
      />
    </div>
  );
}

function CustomerSub({ bill }: { bill: Bill }) {
  const customers = useCustomers();
  const [focus, setFocus] = useState(false);
  const [scanning, setScanning] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const suggestions = useMemo(
    () => searchCustomers(bill.customerName, customers),
    [bill.customerName, customers],
  );
  const applyCustomer = (c: Customer) => {
    actions.setBillCustomer(bill.id, {
      customerName: c.name,
      phone: c.phone,
      location: c.location,
    });
    setFocus(false);
    vibrate(10);
  };
  const onScanFile = async (file: File) => {
    setScanning(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("language", "tha");
      const r = await fetch("/api/public/ocr-bill", { method: "POST", body: fd });
      const data = await r.json();
      if (!data.success) {
        toast.error(data.error || "สแกนไม่สำเร็จ");
        return;
      }
      if (data.customerName) {
        actions.setBillCustomer(bill.id, { customerName: data.customerName });
        toast.success(`พบชื่อ: ${data.customerName}`);
        vibrate(20);
      } else {
        toast.message("ไม่พบชื่อในบิล", { description: "กรอกด้วยตนเอง" });
      }
    } catch (e) {
      toast.error("สแกนไม่สำเร็จ");
    } finally {
      setScanning(false);
    }
  };
  return (
    <div className="space-y-3">
      <div className="relative">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-muted-foreground">
            ชื่อลูกค้า / ร้านค้า
          </label>
          <button
            type="button"
            disabled={scanning}
            onClick={() => fileRef.current?.click()}
            className="tap-press inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-primary/15 text-primary text-[11px] font-bold disabled:opacity-50"
          >
            {scanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanLine className="h-3.5 w-3.5" />}
            {scanning ? "กำลังสแกน..." : "สแกนชื่อจากบิล"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onScanFile(f);
              e.target.value = "";
            }}
          />
        </div>
        <input
          value={bill.customerName}
          onFocus={() => setFocus(true)}
          onBlur={() => setTimeout(() => setFocus(false), 150)}
          onChange={(e) =>
            actions.setBillCustomer(bill.id, { customerName: e.target.value })
          }
          placeholder="เช่น ร้านอรทัย"
          className="mt-1 w-full h-12 rounded-xl bg-surface-2 border border-border px-3 text-foreground placeholder:text-muted-foreground"
        />
        {focus && suggestions.length > 0 && (
          <div className="absolute z-20 top-full left-0 right-0 mt-1 rounded-xl bg-surface border border-border overflow-hidden shadow-lg">
            {suggestions.map((c) => (
              <button
                key={c.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyCustomer(c)}
                className="tap-press w-full text-left px-3 py-2 hover:bg-surface-2 flex items-center gap-2"
              >
                <span className="h-7 w-7 rounded-full bg-accent-cyan/20 text-accent-cyan flex items-center justify-center font-black text-xs">
                  {c.name.charAt(0).toUpperCase()}
                </span>
                <span className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-foreground truncate">{c.name}</div>
                  {(c.phone || c.location) && (
                    <div className="text-[11px] text-muted-foreground truncate">
                      {c.phone}{c.phone && c.location ? " · " : ""}{c.location}
                    </div>
                  )}
                </span>
                <span className="text-[10px] text-muted-foreground">{c.billCount} บิล</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs font-bold text-muted-foreground">เบอร์โทร</label>
          <input
            inputMode="tel"
            type="tel"
            value={bill.phone}
            onChange={(e) => actions.setBillCustomer(bill.id, { phone: e.target.value })}
            placeholder="08x-xxx-xxxx"
            className="mt-1 w-full h-12 rounded-xl bg-surface-2 border border-border px-3 text-foreground placeholder:text-muted-foreground"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-muted-foreground">สถานที่</label>
          <input
            value={bill.location}
            onChange={(e) =>
              actions.setBillCustomer(bill.id, { location: e.target.value })
            }
            placeholder="เช่น ตลาดสด ซอย 3"
            className="mt-1 w-full h-12 rounded-xl bg-surface-2 border border-border px-3 text-foreground placeholder:text-muted-foreground"
          />
        </div>
      </div>

      <div>
        <div className="text-xs font-bold text-muted-foreground mb-2">
          สถานะจัดส่ง <span className="text-crate-red">*</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {DELIVERY_STATUSES.map((s) => {
            const active = bill.deliveryStatus === s.key;
            return (
              <button
                key={s.key}
                onClick={() => {
                  actions.setDeliveryStatus(bill.id, active ? null : s.key);
                  vibrate(10);
                }}
                className={`tap-press h-12 rounded-xl border font-bold text-sm ${
                  active ? s.cls : "bg-surface-2 text-foreground border-border"
                }`}
              >
                {s.icon} {s.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-xs font-bold text-muted-foreground mb-2">สถานะชำระเงิน</div>
        <div className="grid grid-cols-1 gap-2">
          {PAYMENT_STATUSES.map((p) => {
            const active = bill.paymentStatus === p.key;
            return (
              <button
                key={p.key}
                onClick={() => {
                  actions.setPaymentStatus(bill.id, active ? null : p.key);
                  vibrate(10);
                }}
                className={`tap-press text-left px-3 h-11 rounded-xl border font-bold text-sm ${
                  active
                    ? "bg-accent-cyan/15 text-accent-cyan border-accent-cyan/40"
                    : "bg-surface-2 text-foreground border-border"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const PROOF_SLOTS = [
  { key: "bill" as const, label: "หน้าบิล", emoji: "🧾" },
  { key: "delivery" as const, label: "หลักฐานส่ง", emoji: "📦" },
  { key: "payment" as const, label: "ชำระเงิน", emoji: "💳" },
];

function ProofSub({ bill }: { bill: Bill }) {
  const photos = useBillPhotos(bill.id);
  const [composerOpen, setComposerOpen] = useState(false);
  const [withTs, setWithTs] = useState(true);
  const noPayment = bill.deliveryStatus === "noone";
  const [picker, setPicker] = useState<null | "bill" | "delivery" | "payment">(null);
  const cameraRefs = {
    bill: useRef<HTMLInputElement>(null),
    delivery: useRef<HTMLInputElement>(null),
    payment: useRef<HTMLInputElement>(null),
  };
  const galleryRefs = {
    bill: useRef<HTMLInputElement>(null),
    delivery: useRef<HTMLInputElement>(null),
    payment: useRef<HTMLInputElement>(null),
  };

  const onPick = (slot: "bill" | "delivery" | "payment") =>
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (!f) return;
      try {
        const file = withTs ? await applyTimestampOverlay(f) : f;
        setPhoto(bill.id, slot, file);
        toast.success("บันทึกรูปแล้ว");
      } catch (err) {
        console.error(err);
        toast.error("บันทึกรูปไม่สำเร็จ");
      }
    };

  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
        <input
          type="checkbox"
          checked={withTs}
          onChange={(e) => setWithTs(e.target.checked)}
          className="accent-primary"
        />
        ใส่ Timestamp บนรูป
      </label>
      <ProofProgress bill={bill} />
      <div className="grid grid-cols-3 gap-2">
        {PROOF_SLOTS.map((s) => {
          const url = photos[s.key];
          const disabled = s.key === "payment" && noPayment;
          return (
            <div key={s.key} className="space-y-1">
              <button
                type="button"
                disabled={disabled}
                onClick={() => setPicker(s.key)}
                className={`relative block w-full aspect-[3/4] rounded-xl overflow-hidden border-2 ${
                  disabled
                    ? "border-dashed border-border bg-surface-2 opacity-50 pointer-events-none"
                    : url
                    ? "border-success cursor-pointer"
                    : "border-dashed border-border bg-surface-2 cursor-pointer"
                }`}
              >
                {url ? (
                  <img src={url} alt={s.label} className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center text-muted-foreground gap-1">
                    <ImagePlus className="h-5 w-5" />
                    <span className="text-lg">{s.emoji}</span>
                    {disabled && (
                      <span className="text-[9px] px-1 text-center">ไม่ต้องใช้</span>
                    )}
                  </div>
                )}
                {url && (
                  <span
                    role="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      clearPhoto(bill.id, s.key);
                    }}
                    aria-label="ลบรูป"
                    className="absolute top-1 right-1 h-6 w-6 rounded-full bg-black/70 text-white flex items-center justify-center"
                  >
                    <X className="h-3.5 w-3.5" />
                  </span>
                )}
              </button>
              <input
                ref={cameraRefs[s.key]}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={onPick(s.key)}
                className="hidden"
              />
              <input
                ref={galleryRefs[s.key]}
                type="file"
                accept="image/*"
                multiple
                onChange={onPick(s.key)}
                className="hidden"
              />
              <div className="text-[11px] text-center font-bold text-foreground">
                {s.emoji} {s.label}
              </div>
            </div>
          );
        })}
      </div>

      <button
        onClick={() => setComposerOpen(true)}
        className="tap-press w-full h-14 rounded-xl bg-success text-background font-extrabold text-base flex items-center justify-center gap-2"
      >
        💬 ส่งหลักฐาน LINE →
      </button>

      <LineComposer
        open={composerOpen}
        bill={bill}
        onClose={() => setComposerOpen(false)}
      />

      {picker && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-end"
          onClick={() => setPicker(null)}
        >
          <div
            className="w-full bg-surface-1 rounded-t-2xl p-4 space-y-2 safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-bold text-muted-foreground text-center pb-2">
              เลือกแหล่งรูป
            </div>
            <button
              type="button"
              onClick={() => {
                cameraRefs[picker].current?.click();
                setPicker(null);
              }}
              className="tap-press w-full h-14 rounded-xl bg-primary text-primary-foreground font-extrabold text-base"
            >
              📷 ถ่ายรูป
            </button>
            <button
              type="button"
              onClick={() => {
                galleryRefs[picker].current?.click();
                setPicker(null);
              }}
              className="tap-press w-full h-14 rounded-xl bg-surface-2 text-foreground font-extrabold text-base border border-border"
            >
              🖼 เลือกจากคลัง
            </button>
            <button
              type="button"
              onClick={() => setPicker(null)}
              className="tap-press w-full h-12 rounded-xl text-muted-foreground font-bold text-sm"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ProofProgress({ bill }: { bill: Bill }) {
  const noPayment = bill.deliveryStatus === "noone";
  const slots: { key: keyof typeof bill.proofFlags; icon: string }[] = [
    { key: "bill", icon: "📄" },
    { key: "delivery", icon: "📦" },
    { key: "payment", icon: "💳" },
  ];
  const required = noPayment ? 2 : 3;
  const done = slots.filter((s) => (s.key === "payment" && noPayment ? false : bill.proofFlags[s.key])).length;
  return (
    <div className="mt-1 flex items-center gap-1 text-xs">
      {slots.map((s) => {
        const skip = s.key === "payment" && noPayment;
        const ok = !skip && bill.proofFlags[s.key];
        return (
          <span
            key={s.key}
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border ${
              skip
                ? "border-border text-muted-foreground opacity-50"
                : ok
                ? "border-success/40 bg-success/15 text-success"
                : "border-border bg-surface-2 text-muted-foreground"
            }`}
          >
            {s.icon}
            {skip ? "—" : ok ? "✓" : "⏳"}
          </span>
        );
      })}
      <span className="ml-1 text-[10px] text-muted-foreground font-bold">
        {done}/{required}
      </span>
    </div>
  );
}
