import { useState } from "react";
import { X, RotateCcw, Minus, Plus } from "lucide-react";
import { vibrate } from "@/lib/delivery-store";

type Counts = { red: number; gray: number; vip: number };

export function CrateCountMode({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [c, setC] = useState<Counts>({ red: 0, gray: 0, vip: 0 });

  if (!open) return null;

  const bump = (k: keyof Counts, d: number) => {
    vibrate(8);
    setC((p) => ({ ...p, [k]: Math.max(0, p[k] + d) }));
  };
  const reset = () => {
    if (confirm("รีเซ็ตการนับ?")) {
      vibrate(15);
      setC({ red: 0, gray: 0, vip: 0 });
    }
  };

  const total = c.red + c.gray + c.vip;

  return (
    <div className="fixed inset-0 z-[80] bg-background text-foreground flex flex-col">
      <div className="flex items-center justify-between p-4">
        <div className="text-sm font-bold text-muted-foreground">
          โหมดนับลัง · รวม <span className="text-foreground text-base font-black tabular-nums">{total}</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={reset}
            aria-label="รีเซ็ต"
            className="tap-press h-12 w-12 rounded-2xl bg-surface border border-border flex items-center justify-center"
          >
            <RotateCcw className="h-5 w-5" />
          </button>
          <button
            onClick={onClose}
            aria-label="ปิด"
            className="tap-press h-12 w-12 rounded-2xl bg-surface border border-border flex items-center justify-center"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-3 p-4 pt-0">
        <Row label="🔴 ลังแดง" value={c.red} accent="text-crate-red" onInc={() => bump("red", 1)} onDec={() => bump("red", -1)} />
        <Row label="⚫ ลังดำ" value={c.gray} accent="text-crate-gray" onInc={() => bump("gray", 1)} onDec={() => bump("gray", -1)} />
        <Row label="👑 VIP" value={c.vip} accent="text-crate-vip" onInc={() => bump("vip", 1)} onDec={() => bump("vip", -1)} />
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  accent,
  onInc,
  onDec,
}: {
  label: string;
  value: number;
  accent: string;
  onInc: () => void;
  onDec: () => void;
}) {
  return (
    <div className="flex-1 rounded-3xl border border-border bg-surface flex flex-col p-4 min-h-0">
      <div className="flex items-center justify-between">
        <div className="text-2xl font-black text-foreground">{label}</div>
        <div className={`text-6xl font-black tabular-nums ${accent}`}>{value}</div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 flex-1 min-h-0">
        <button
          onClick={onDec}
          className="tap-press rounded-2xl bg-surface-2 border border-border flex items-center justify-center"
        >
          <Minus className="h-16 w-16 text-foreground" strokeWidth={3} />
        </button>
        <button
          onClick={onInc}
          className={`tap-press rounded-2xl border border-border flex items-center justify-center bg-primary text-primary-foreground`}
        >
          <Plus className="h-20 w-20" strokeWidth={3} />
        </button>
      </div>
    </div>
  );
}