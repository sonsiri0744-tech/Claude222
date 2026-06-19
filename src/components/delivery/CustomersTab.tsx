import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Search, Trash2, Phone, MapPin } from "lucide-react";
import { actions, thaiDate, useCustomers, vibrate, type Customer } from "@/lib/delivery-store";
import { toast } from "sonner";

export function CustomersTab() {
  const customers = useCustomers();
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const base = [...customers].sort((a, b) => b.lastSeen - a.lastSeen);
    if (!t) return base;
    return base.filter(
      (c) =>
        c.name.toLowerCase().includes(t) ||
        c.phone.includes(t) ||
        c.location.toLowerCase().includes(t),
    );
  }, [customers, q]);

  return (
    <div className="pb-32 px-4 space-y-3">
      <div>
        <div className="text-xs font-bold text-muted-foreground">ประวัติลูกค้า</div>
        <div className="text-2xl font-black text-foreground">
          {customers.length} <span className="text-sm text-muted-foreground font-bold">ราย</span>
        </div>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ค้นหาชื่อ / เบอร์ / สถานที่..."
          className="w-full h-11 pl-9 pr-3 rounded-xl bg-surface-2 border border-border text-foreground placeholder:text-muted-foreground"
        />
      </div>
      <AnimatePresence initial={false}>
        {list.map((c) => (
          <CustomerCard key={c.id} c={c} />
        ))}
      </AnimatePresence>
      {list.length === 0 && (
        <div className="text-center py-12 text-muted-foreground text-sm">
          {customers.length === 0 ? "ยังไม่มีลูกค้า" : "ไม่พบลูกค้า"}
        </div>
      )}
    </div>
  );
}

function CustomerCard({ c }: { c: Customer }) {
  const [confirm, setConfirm] = useState(false);
  const remove = () => {
    actions.deleteCustomer(c.id);
    vibrate(20);
    toast.success("ลบลูกค้าแล้ว");
  };
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -100 }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.3}
      onDragEnd={(_, info) => {
        if (info.offset.x < -100) setConfirm(true);
      }}
      className="rounded-2xl border border-border bg-surface p-3"
    >
      <div className="flex items-start gap-3">
        <div className="h-12 w-12 shrink-0 rounded-full bg-accent-cyan/20 text-accent-cyan flex items-center justify-center font-black text-lg">
          {c.name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-extrabold text-foreground truncate">{c.name}</div>
          <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 mt-0.5">
            {c.phone && (
              <span className="flex items-center gap-1">
                <Phone className="h-3 w-3" /> {c.phone}
              </span>
            )}
            {c.location && (
              <span className="flex items-center gap-1 truncate">
                <MapPin className="h-3 w-3" /> {c.location}
              </span>
            )}
          </div>
          <div className="text-[11px] text-muted-foreground mt-1">
            {c.billCount} บิล · ล่าสุด {thaiDate(new Date(c.lastSeen).toISOString().slice(0, 10))}
          </div>
        </div>
        <button
          onClick={() => setConfirm(true)}
          aria-label="ลบ"
          className="tap-press h-9 w-9 rounded-lg bg-surface-2 border border-border flex items-center justify-center"
        >
          <Trash2 className="h-4 w-4 text-crate-red" />
        </button>
      </div>
      {confirm && (
        <div className="mt-3 pt-3 border-t border-border flex gap-2">
          <button
            onClick={() => setConfirm(false)}
            className="flex-1 h-10 rounded-lg bg-surface-2 border border-border text-foreground font-bold text-sm"
          >
            ยกเลิก
          </button>
          <button
            onClick={remove}
            className="flex-1 h-10 rounded-lg bg-crate-red/90 text-background font-bold text-sm"
          >
            ลบ
          </button>
        </div>
      )}
    </motion.div>
  );
}