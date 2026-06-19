import { useMemo, useState } from "react";
import { Camera, Check, Search } from "lucide-react";
import { motion } from "motion/react";
import {
  actions,
  deliveryLabel,
  paymentLabel,
  setNavIntent,
  totalsFor,
  useActiveSession,
  vibrate,
  type Bill,
} from "@/lib/delivery-store";

type Props = { onJumpToBill?: (billIdx: number) => void };

type Filter = "all" | "pending" | "done";

export function DeliverTab({ onJumpToBill }: Props) {
  const sess = useActiveSession();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  if (!sess) return null;

  const bills = sess.bills;
  const totals = totalsFor(bills);
  const totalBoxes = totals.red + totals.gray + totals.vip;
  const doneCount = bills.filter((b) => b.delivered).length;
  const pct = bills.length ? Math.round((doneCount / bills.length) * 100) : 0;

  const visible = useMemo(() => {
    let list = bills;
    if (filter === "pending") list = list.filter((b) => !b.delivered);
    if (filter === "done") list = list.filter((b) => b.delivered);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (b) =>
          String(b.number).includes(q) ||
          b.customerName.toLowerCase().includes(q),
      );
    }
    return list;
  }, [bills, filter, query]);

  return (
    <div className="pb-32 space-y-3 px-4">
      {/* Summary */}
      <div className="rounded-2xl bg-surface border border-border p-4 space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-xs text-muted-foreground font-bold">ส่งแล้ว</div>
            <div className="text-3xl font-black text-foreground">
              {doneCount}<span className="text-muted-foreground text-xl">/{bills.length}</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground font-bold">รวมทั้งหมด</div>
            <div className="text-3xl font-black text-primary">{totalBoxes} <span className="text-sm text-muted-foreground">ลัง</span></div>
          </div>
        </div>
        <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.4 }}
            className="h-full bg-success"
          />
        </div>
        <div className="flex justify-between text-xs font-bold">
          <span className="text-crate-red">🔴 {totals.red}</span>
          <span className="text-crate-gray">⚫ {totals.gray}</span>
          <span className="text-crate-vip">👑 {totals.vip}</span>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          inputMode="numeric"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ค้นหาบิล / ลูกค้า..."
          className="w-full h-11 pl-9 pr-3 rounded-xl bg-surface-2 border border-border text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {/* Filters */}
      <div className="grid grid-cols-3 gap-2">
        {([
          ["all", "ทั้งหมด"],
          ["pending", "ค้างส่ง"],
          ["done", "ส่งแล้ว"],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`tap-press h-10 rounded-xl border font-bold text-sm ${
              filter === k
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-surface-2 text-foreground border-border"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="space-y-2">
        {visible.map((b) => (
          <BillCard
            key={b.id}
            bill={b}
            editing={editing === b.id}
            onLongPress={() => setEditing(editing === b.id ? null : b.id)}
            onJump={() => {
              if (!onJumpToBill) return;
              const idx = bills.findIndex((x) => x.id === b.id);
              if (idx < 0) return;
              setNavIntent({ billIdx: idx, sub: "customer" });
              onJumpToBill(idx);
            }}
          />
        ))}
        {visible.length === 0 && (
          <div className="text-center py-12 text-muted-foreground text-sm">ไม่พบบิล</div>
        )}
      </div>
    </div>
  );
}

function BillCard({
  bill,
  editing,
  onLongPress,
  onJump,
}: {
  bill: Bill;
  editing: boolean;
  onLongPress: () => void;
  onJump: () => void;
}) {
  const total = bill.crates.red + bill.crates.gray + bill.crates.vip;
  let pressTimer: ReturnType<typeof setTimeout> | null = null;
  const startPress = () => {
    pressTimer = setTimeout(() => { vibrate(25); onLongPress(); }, 500);
  };
  const endPress = () => { if (pressTimer) clearTimeout(pressTimer); };
  const dl = deliveryLabel(bill.deliveryStatus);
  const pl = paymentLabel(bill.paymentStatus);
  const dlCls = bill.deliveryStatus === "delivered"
    ? "text-success"
    : bill.deliveryStatus === "partial"
    ? "text-crate-vip"
    : bill.deliveryStatus === "noone"
    ? "text-crate-red"
    : "text-primary";

  return (
    <motion.div
      layout
      onPointerDown={startPress}
      onPointerUp={endPress}
      onPointerLeave={endPress}
      onClick={() => { if (!bill.delivered) onJump(); }}
      className={`rounded-2xl border bg-surface p-3 ${bill.delivered ? "border-success/40" : "border-border"}`}
    >
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            {bill.customerName.trim() ? (
              <>
                <span className="text-lg font-black text-foreground">{bill.customerName}</span>
                <span className="text-xs text-muted-foreground">บิล {bill.number}</span>
              </>
            ) : (
              <span className="text-xl font-black text-foreground">บิล {bill.number}</span>
            )}
            {bill.photoSent && <Camera className="h-3.5 w-3.5 text-success" />}
          </div>
          <div className="flex gap-2 mt-1 text-xs font-bold">
            <span className="text-crate-red">🔴 {bill.crates.red}</span>
            <span className="text-crate-gray">⚫ {bill.crates.gray}</span>
            <span className="text-crate-vip">👑 {bill.crates.vip}</span>
            <span className="text-muted-foreground">= {total}</span>
          </div>
          {(dl || pl) && (
            <div className="mt-1 text-[11px] font-bold flex flex-wrap gap-x-2">
              {dl && <span className={dlCls}>{dl}</span>}
              {pl && <span className="text-accent-cyan">· {pl}</span>}
            </div>
          )}
          {bill.notes && (
            <div className="mt-1 text-xs text-muted-foreground line-clamp-1">{bill.notes}</div>
          )}
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); actions.toggleDelivered(bill.id); vibrate(15); }}
          className={`tap-press h-12 w-12 rounded-xl border flex items-center justify-center ${
            bill.delivered
              ? "bg-success text-background border-success"
              : "bg-surface-2 border-border text-muted-foreground"
          }`}
        >
          <Check className="h-5 w-5" />
        </button>
      </div>

      {editing && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-border"
        >
          {(["red", "gray", "vip"] as const).map((k) => (
            <InlineCounter key={k} billId={bill.id} crateKey={k} value={bill.crates[k]} />
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}

function InlineCounter({ billId, crateKey, value }: { billId: string; crateKey: "red" | "gray" | "vip"; value: number }) {
  const labels = { red: "🔴", gray: "⚫", vip: "👑" };
  return (
    <div className="rounded-xl bg-surface-2 border border-border p-2 text-center">
      <div className="text-xs mb-1">{labels[crateKey]}</div>
      <div className="flex items-center justify-between gap-1">
        <button
          onClick={() => actions.incCrate(billId, crateKey, -1)}
          className="tap-press h-8 w-8 rounded-lg bg-surface border border-border text-foreground"
        >−</button>
        <span className="font-black text-foreground tabular-nums">{value}</span>
        <button
          onClick={() => actions.incCrate(billId, crateKey, 1)}
          className="tap-press h-8 w-8 rounded-lg bg-primary text-primary-foreground"
        >+</button>
      </div>
    </div>
  );
}
