import { Minus, Plus } from "lucide-react";
import { vibrate } from "@/lib/delivery-store";

type Props = {
  label: string;
  value: number;
  color: "red" | "gray" | "vip";
  onChange: (delta: number) => void;
};

const colorMap = {
  red: "text-crate-red border-crate-red/30 bg-crate-red/10",
  gray: "text-crate-gray border-crate-gray/30 bg-crate-gray/10",
  vip: "text-crate-vip border-crate-vip/30 bg-crate-vip/10",
};

export function CrateCounter({ label, value, color, onChange }: Props) {
  const handle = (d: number) => {
    vibrate(15);
    onChange(d);
  };
  return (
    <div className={`rounded-2xl border ${colorMap[color]} p-3`}>
      <div className="flex items-center justify-between text-sm font-bold mb-2">
        <span>{label}</span>
        <span className="opacity-60 text-xs">×{value}</span>
      </div>
      <div className="flex items-center gap-3">
        <button
          aria-label="ลด"
          onClick={() => handle(-1)}
          className="tap-press h-14 w-14 rounded-xl bg-surface border border-border flex items-center justify-center active:bg-surface-2"
        >
          <Minus className="h-6 w-6 text-foreground" />
        </button>
        <div className="flex-1 text-center text-[44px] leading-none font-black tabular-nums text-foreground">
          {value}
        </div>
        <button
          aria-label="เพิ่ม"
          onClick={() => handle(1)}
          className="tap-press h-14 w-14 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold"
        >
          <Plus className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
