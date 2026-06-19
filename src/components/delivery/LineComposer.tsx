import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Copy, Send, ImageOff } from "lucide-react";
import { toast } from "sonner";
import {
  deliveryLabel,
  paymentLabel,
  useBillPhotos,
  vibrate,
  type Bill,
} from "@/lib/delivery-store";

type Props = {
  open: boolean;
  bill: Bill | null;
  onClose: () => void;
};

const SLOTS = [
  { key: "bill" as const, label: "หน้าบิล", emoji: "🧾" },
  { key: "delivery" as const, label: "หลักฐานส่ง", emoji: "📦" },
  { key: "payment" as const, label: "ชำระเงิน", emoji: "💳" },
];

function buildMessage(bill: Bill): string {
  const dl = deliveryLabel(bill.deliveryStatus) ?? "จัดส่งเรียบร้อย";
  const pl = paymentLabel(bill.paymentStatus);
  const who = bill.customerName.trim() || `บิล ${bill.number}`;
  return pl ? `@All ${who} | ${dl} - ${pl}` : `@All ${who} | ${dl}`;
}

export function LineComposer({ open, bill, onClose }: Props) {
  const photos = useBillPhotos(bill?.id ?? "_none");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (open && bill) setMsg(buildMessage(bill));
  }, [open, bill]);

  const ready = useMemo(
    () => SLOTS.filter((s) => photos[s.key]).length,
    [photos],
  );

  if (!bill) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(msg);
      vibrate(10);
      toast.success("คัดลอกข้อความแล้ว");
    } catch {
      toast.error("คัดลอกไม่สำเร็จ");
    }
  };

  const sendLine = async () => {
    vibrate(20);
    try {
      const files: File[] = [];
      for (const s of SLOTS) {
        const url = photos[s.key];
        if (!url) continue;
        const blob = await fetch(url).then((r) => r.blob());
        files.push(
          new File([blob], `${s.key}-${bill.number}.jpg`, {
            type: blob.type || "image/jpeg",
          }),
        );
      }
      const nav = navigator as Navigator & {
        canShare?: (data: { files?: File[]; text?: string }) => boolean;
      };
      const canFiles =
        typeof nav !== "undefined" &&
        files.length > 0 &&
        typeof nav.canShare === "function" &&
        nav.canShare({ files });
      if (canFiles && navigator.share) {
        await navigator.share({ text: msg, files });
        toast.success("ส่งแล้ว ✓");
        onClose();
        return;
      }
      // Fallback
      try {
        await navigator.clipboard.writeText(msg);
      } catch {}
      window.open(
        "line://msg/text/" + encodeURIComponent(msg),
        "_blank",
      );
      toast.success("คัดลอกข้อความ + เปิด LINE");
      onClose();
    } catch (err) {
      console.error(err);
      toast.error("เกิดข้อผิดพลาด");
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 30 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[60] bg-[#f6f7f9] text-zinc-900 flex flex-col"
        >
          {/* Header */}
          <div className="bg-zinc-900 text-white px-4 h-14 flex items-center gap-3 shrink-0">
            <div className="flex-1 font-extrabold">💬 ส่งหลักฐาน LINE</div>
            <button
              onClick={onClose}
              aria-label="ปิด"
              className="tap-press h-9 w-9 rounded-full bg-white/10 flex items-center justify-center"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pt-4 pb-32 space-y-5">
            {/* Message bubble */}
            <section>
              <div className="text-xs font-bold text-zinc-500 mb-2">ข้อความ</div>
              <div className="flex justify-end">
                <div className="relative max-w-[88%] rounded-2xl rounded-tr-md bg-[#00B900] text-white p-3 shadow-sm">
                  <textarea
                    value={msg}
                    onChange={(e) => setMsg(e.target.value)}
                    rows={3}
                    className="w-full bg-transparent resize-none outline-none font-bold placeholder:text-white/60 min-w-[220px]"
                  />
                </div>
              </div>
            </section>

            {/* Photos */}
            <section>
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-bold text-zinc-500">รูปหลักฐาน</div>
                <div
                  className={`text-xs font-bold ${ready === 3 ? "text-emerald-600" : "text-zinc-500"}`}
                >
                  {ready === 3 ? "3/3 รูปพร้อม ✓" : `${ready}/3 รูป`}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {SLOTS.map((s) => {
                  const url = photos[s.key];
                  return (
                    <div key={s.key} className="space-y-1">
                      <div
                        className={`aspect-[3/4] rounded-xl overflow-hidden border-2 flex items-center justify-center bg-white ${
                          url ? "border-emerald-500" : "border-dashed border-zinc-300"
                        }`}
                      >
                        {url ? (
                          <img src={url} alt={s.label} className="h-full w-full object-cover" />
                        ) : (
                          <ImageOff className="h-6 w-6 text-zinc-300" />
                        )}
                      </div>
                      <div className="text-[11px] text-center text-zinc-600 font-bold">
                        {s.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <p className="text-[11px] text-zinc-500 text-center">
              กด ส่ง LINE → เลือก LINE ในช่องแชร์ แล้วส่งรูป+ข้อความพร้อมกัน
            </p>
          </div>

          {/* Footer actions */}
          <div className="fixed bottom-0 inset-x-0 bg-white border-t border-zinc-200 p-3 grid grid-cols-5 gap-2">
            <button
              onClick={copy}
              className="tap-press col-span-2 h-12 rounded-xl bg-zinc-100 text-zinc-900 font-bold flex items-center justify-center gap-2"
            >
              <Copy className="h-4 w-4" />
              คัดลอก
            </button>
            <button
              onClick={sendLine}
              className="tap-press col-span-3 h-12 rounded-xl bg-[#00B900] text-white font-extrabold flex items-center justify-center gap-2"
            >
              <Send className="h-4 w-4" />
              ส่ง LINE →
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}