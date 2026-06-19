import { useMemo, useState } from "react";
import { X, Check, ChevronRight } from "lucide-react";
import { actions, useActiveSession, vibrate } from "@/lib/delivery-store";

export function DrivingMode({ open, onClose }: { open: boolean; onClose: () => void }) {
  const sess = useActiveSession();
  const [idx, setIdx] = useState(0);

  const bills = sess?.bills ?? [];
  const current = useMemo(() => {
    if (!bills.length) return null;
    const pending = bills.findIndex((b, i) => !b.delivered && i >= idx);
    return pending >= 0 ? bills[pending] : bills[Math.min(idx, bills.length - 1)];
  }, [bills, idx]);

  if (!open || !sess || !current) return null;

  const currentIdx = bills.findIndex((b) => b.id === current.id);
  const total = current.crates.red + current.crates.gray + current.crates.vip;

  const markDone = () => {
    actions.markDelivered(current.id);
    vibrate([10, 30, 10]);
    setIdx(currentIdx + 1);
  };
  const next = () => {
    vibrate(10);
    setIdx(Math.min(currentIdx + 1, bills.length - 1));
  };

  return (
    <div className="fixed inset-0 z-[80] bg-background text-foreground flex flex-col">
      <div className="flex items-center justify-between p-4">
        <div className="text-sm font-bold text-muted-foreground">โหมดขับรถ</div>
        <button
          onClick={onClose}
          aria-label="ปิด"
          className="tap-press h-14 w-14 rounded-2xl bg-surface border border-border flex items-center justify-center"
        >
          <X className="h-7 w-7" />
        </button>
      </div>

      <div className="flex-1 px-6 flex flex-col items-center justify-center text-center">
        <div className="text-xl font-bold text-muted-foreground">
          บิลที่ {currentIdx + 1} / {bills.length}
        </div>
        <div className="mt-2 text-6xl font-black text-foreground">
          บิล {current.number}
        </div>
        {current.customerName && (
          <div className="mt-3 text-3xl font-black text-primary truncate max-w-full">
            {current.customerName}
          </div>
        )}
        <div className="mt-6 flex gap-4 text-2xl font-black">
          <span className="text-crate-red">🔴 {current.crates.red}</span>
          <span className="text-crate-gray">⚫ {current.crates.gray}</span>
          <span className="text-crate-vip">👑 {current.crates.vip}</span>
        </div>
        <div className="mt-2 text-lg text-muted-foreground font-bold">
          รวม {total} ลัง
        </div>
        {current.location && (
          <div className="mt-4 text-xl text-foreground">{current.location}</div>
        )}
      </div>

      <div className="p-4 space-y-3">
        <button
          onClick={markDone}
          disabled={current.delivered}
          className="tap-press w-full rounded-2xl bg-success text-background font-black text-3xl flex items-center justify-center gap-3 disabled:opacity-50"
          style={{ minHeight: 96 }}
        >
          <Check className="h-10 w-10" />
          {current.delivered ? "ส่งแล้ว" : "ส่งสำเร็จ"}
        </button>
        <button
          onClick={next}
          className="tap-press w-full rounded-2xl bg-surface border border-border text-foreground font-black text-2xl flex items-center justify-center gap-3"
          style={{ minHeight: 80 }}
        >
          ถัดไป <ChevronRight className="h-8 w-8" />
        </button>
      </div>
    </div>
  );
}