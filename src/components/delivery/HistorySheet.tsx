import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { actions, durationLabel, formatHM, thaiDate, totalsFor, useDeliveryState } from "@/lib/delivery-store";
import { ChevronDown, Copy, Trash2 } from "lucide-react";
import { toast } from "sonner";

type Props = { open: boolean; onOpenChange: (o: boolean) => void };

export function HistorySheet({ open, onOpenChange }: Props) {
  const { sessions, activeId } = useDeliveryState();
  const [expanded, setExpanded] = useState<string | null>(null);

  // group by date
  const grouped = sessions.reduce<Record<string, typeof sessions>>((acc, s) => {
    (acc[s.date] = acc[s.date] || []).push(s);
    return acc;
  }, {});

  const exportSummary = (sessId: string) => {
    const s = sessions.find((x) => x.id === sessId);
    if (!s) return;
    const totals = totalsFor(s.bills);
    const done = s.bills.filter((b) => b.delivered).length;
    const text = [
      `📦 สรุปรอบส่งของ`,
      `วันที่: ${thaiDate(s.date)} รอบที่ ${s.round}`,
      `บิลทั้งหมด: ${s.bills.length} (ส่งแล้ว ${done})`,
      `ลังแดง: ${totals.red} / ลังดำ: ${totals.gray} / VIP: ${totals.vip}`,
      `รวม: ${totals.red + totals.gray + totals.vip} ลัง`,
      ``,
      ...s.bills.map((b) =>
        `บิล ${b.number} | 🔴${b.crates.red} ⚫${b.crates.gray} 👑${b.crates.vip}${b.delivered ? " ✓" : ""}${b.notes ? ` (${b.notes})` : ""}`
      ),
    ].join("\n");
    navigator.clipboard?.writeText(text);
    toast.success("คัดลอกแล้ว");
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="bg-surface border-border rounded-t-3xl max-h-[85vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="text-foreground text-xl font-extrabold">ประวัติ 30 วัน</SheetTitle>
        </SheetHeader>
        <div className="space-y-4 mt-4">
          {Object.keys(grouped).length === 0 && (
            <div className="text-center text-muted-foreground py-8 text-sm">ยังไม่มีประวัติ</div>
          )}
          {Object.entries(grouped)
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([date, list]) => (
              <div key={date}>
                <div className="text-xs font-bold text-muted-foreground mb-2">{thaiDate(date)}</div>
                <div className="space-y-2">
                  {list.map((s) => {
                    const totals = totalsFor(s.bills);
                    const total = totals.red + totals.gray + totals.vip;
                    const done = s.bills.filter((b) => b.delivered).length;
                    const pct = s.bills.length ? Math.round((done / s.bills.length) * 100) : 0;
                    const isOpen = expanded === s.id;
                    return (
                      <div key={s.id} className={`rounded-2xl border bg-surface-2 ${s.id === activeId ? "border-primary" : "border-border"}`}>
                        <button
                          onClick={() => setExpanded(isOpen ? null : s.id)}
                          className="w-full p-3 flex items-center gap-3 text-left"
                        >
                          <div className="flex-1">
                            <div className="font-extrabold text-foreground">รอบที่ {s.round} · {s.bills.length} บิล</div>
                            <div className="text-xs text-muted-foreground">
                              {total} ลัง · ส่งแล้ว {pct}% {s.locked && "· 🔒"}
                            </div>
                          </div>
                          <ChevronDown className={`h-4 w-4 text-muted-foreground transition ${isOpen ? "rotate-180" : ""}`} />
                        </button>
                        {isOpen && (
                          <div className="px-3 pb-3 space-y-2">
                            {(s.clockInTime || s.departureTime) && (
                              <div className="rounded-lg bg-surface border border-border p-2 text-[11px] font-bold text-foreground flex flex-wrap gap-x-3 gap-y-1">
                                {s.clockInTime && (
                                  <span>⏰ เข้างาน {formatHM(s.clockInTime)} น.</span>
                                )}
                                {s.departureTime && (
                                  <span>🚚 ออก {formatHM(s.departureTime)} น.</span>
                                )}
                                {durationLabel(s.clockInTime, s.departureTime) && (
                                  <span className="text-muted-foreground">
                                    (ในคลัง {durationLabel(s.clockInTime, s.departureTime)})
                                  </span>
                                )}
                              </div>
                            )}
                            <div className="space-y-1 text-xs">
                              {s.bills.map((b) => (
                                <div key={b.id} className="flex justify-between border-b border-border/50 py-1">
                                  <span className="text-foreground font-bold">บิล {b.number}{b.delivered && " ✓"}</span>
                                  <span className="text-muted-foreground">
                                    🔴{b.crates.red} ⚫{b.crates.gray} 👑{b.crates.vip}
                                  </span>
                                </div>
                              ))}
                            </div>
                            <div className="grid grid-cols-3 gap-2 pt-2">
                              <button
                                onClick={() => { actions.switchSession(s.id); onOpenChange(false); }}
                                className="tap-press h-10 rounded-lg bg-primary text-primary-foreground font-bold text-sm"
                              >เปิด</button>
                              <button
                                onClick={() => exportSummary(s.id)}
                                className="tap-press h-10 rounded-lg bg-surface border border-border font-bold text-sm text-foreground flex items-center justify-center gap-1"
                              ><Copy className="h-3.5 w-3.5" /> คัดลอก</button>
                              <button
                                onClick={() => { if (confirm("ลบรอบนี้?")) actions.deleteSession(s.id); }}
                                className="tap-press h-10 rounded-lg bg-surface border border-border text-crate-red font-bold text-sm flex items-center justify-center gap-1"
                              ><Trash2 className="h-3.5 w-3.5" /> ลบ</button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
