import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Check } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { actions, thaiDate, vibrate } from "@/lib/delivery-store";

type Props = { open: boolean; onOpenChange: (o: boolean) => void };

const PRESETS = [5, 8, 10, 12, 15];

export function NewSessionSheet({ open, onOpenChange }: Props) {
  const [round, setRound] = useState<1 | 2>(1);
  const [count, setCount] = useState<number>(10);
  const [custom, setCustom] = useState("");
  const [success, setSuccess] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  const create = () => {
    const c = custom ? Math.max(1, Math.min(50, parseInt(custom))) : count;
    vibrate([10, 30, 10]);
    setSuccess(true);
    setTimeout(() => {
      actions.createSession(round, c);
      onOpenChange(false);
      setCustom("");
      setSuccess(false);
    }, 900);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="bg-surface border-border rounded-t-3xl overflow-hidden">
        <AnimatePresence>
          {success && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 flex items-center justify-center bg-surface"
            >
              <motion.div
                initial={{ opacity: 0.8, scale: 0 }}
                animate={{ opacity: 0, scale: 3 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="absolute h-32 w-32 rounded-full bg-primary"
              />
              <motion.div
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 14 }}
                className="relative h-20 w-20 rounded-full bg-success flex items-center justify-center"
              >
                <Check className="h-10 w-10 text-background" strokeWidth={4} />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        <SheetHeader>
          <SheetTitle className="text-foreground text-xl font-extrabold">เริ่มรอบใหม่</SheetTitle>
          <p className="text-sm text-muted-foreground">{thaiDate(today)}</p>
        </SheetHeader>
        <div className="space-y-5 mt-4">
          <div>
            <div className="text-sm font-bold mb-2 text-foreground">เลือกรอบ</div>
            <div className="grid grid-cols-2 gap-2">
              {[1, 2].map((r) => (
                <button
                  key={r}
                  onClick={() => setRound(r as 1 | 2)}
                  className={`tap-press h-14 rounded-xl border font-bold text-lg ${
                    round === r
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-surface-2 text-foreground border-border"
                  }`}
                >
                  รอบที่ {r}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-sm font-bold mb-1 text-foreground">จำนวนจุดส่ง</div>
            <div className="text-[11px] text-muted-foreground mb-2">
              ลูกค้า 1 ราย = 1 จุด (แม้สั่งหลายบิล)
            </div>
            <div className="grid grid-cols-5 gap-2">
              {PRESETS.map((n) => (
                <button
                  key={n}
                  onClick={() => { setCount(n); setCustom(""); }}
                  className={`tap-press h-12 rounded-xl border font-bold ${
                    count === n && !custom
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-surface-2 text-foreground border-border"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <input
              type="number"
              inputMode="numeric"
              placeholder="กำหนดเอง..."
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              className="mt-2 w-full h-12 rounded-xl bg-surface-2 border border-border px-3 text-foreground placeholder:text-muted-foreground"
            />
            <div className="mt-2 text-[11px] text-muted-foreground font-bold">
              จะสร้าง {custom ? Math.max(1, Math.min(50, parseInt(custom) || 0)) : count} จุด
            </div>
          </div>
          <button
            onClick={create}
            className="tap-press w-full h-14 rounded-xl bg-primary text-primary-foreground font-extrabold text-lg"
          >
            เริ่มรอบส่งของ
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
