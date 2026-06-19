import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Box, Truck, NotebookPen, History, Plus, ChevronDown, Lock, Calendar, Users, Sun, Moon, Car, Boxes } from "lucide-react";
import { Toaster, toast } from "sonner";
import { LoadTab } from "@/components/delivery/LoadTab";
import { DeliverTab } from "@/components/delivery/DeliverTab";
import { NotesTab } from "@/components/delivery/NotesTab";
import { CustomersTab } from "@/components/delivery/CustomersTab";
import { NewSessionSheet } from "@/components/delivery/NewSessionSheet";
import { HistorySheet } from "@/components/delivery/HistorySheet";
import { DrivingMode } from "@/components/delivery/DrivingMode";
import { CrateCountMode } from "@/components/delivery/CrateCountMode";
import {
  actions,
  thaiDate,
  totalsFor,
  useActiveSession,
  useDeliveryState,
  useMounted,
  useTheme,
} from "@/lib/delivery-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Makro Delivery — จัดการการส่งสินค้า" },
      { name: "description", content: "PWA จัดการรอบส่งของและลังของพนักงานส่ง Makro" },
      { name: "theme-color", content: "#080808" },
    ],
    links: [{ rel: "manifest", href: "/manifest.json" }],
  }),
  component: App,
  ssr: false,
});

type Tab = "load" | "deliver" | "notes" | "customers";

function App() {
  const mounted = useMounted();
  const sess = useActiveSession();
  const { sessions } = useDeliveryState();
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>("load");
  const [newOpen, setNewOpen] = useState(false);
  const [histOpen, setHistOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [driving, setDriving] = useState(false);
  const [counting, setCounting] = useState(false);

  if (!mounted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <span className="text-primary font-black tracking-widest text-lg animate-pulse">
          LOADING...
        </span>
      </div>
    );
  }

  if (!sess) {
    const today = new Date().toISOString().slice(0, 10);
    const todayCount = sessions.filter((s) => s.date === today).length;
    const weekday = new Date().toLocaleDateString("th-TH", { weekday: "long" });
    return (
      <main className="min-h-screen bg-background text-foreground flex flex-col px-6 pt-10 pb-8">
        <Toaster theme={theme} position="top-center" />

        {/* Top: brand */}
        <div className="flex items-center gap-2">
          <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center">
            <Truck className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-black leading-none">Makro Delivery</h1>
            <p className="text-[11px] text-muted-foreground mt-0.5">ระบบจัดการการส่งสินค้า</p>
          </div>
          <ThemeToggle />
        </div>

        {/* Dashboard */}
        <div className="mt-8 rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-muted-foreground text-xs font-bold">
            <Calendar className="h-3.5 w-3.5" />
            <span>วันนี้ · {weekday}</span>
          </div>
          <div className="text-3xl font-black text-foreground mt-1 tabular-nums">
            {thaiDate(today)}
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <div className="rounded-xl bg-background border border-border p-3">
              <div className="text-[10px] text-muted-foreground font-bold">รอบวันนี้</div>
              <div className="text-2xl font-black text-primary tabular-nums">{todayCount}</div>
            </div>
            <div className="rounded-xl bg-background border border-border p-3">
              <div className="text-[10px] text-muted-foreground font-bold">ทั้งหม��</div>
              <div className="text-2xl font-black text-foreground tabular-nums">{sessions.length}</div>
            </div>
          </div>
        </div>

        {/* Truck hero with orange glow */}
        <div className="relative flex-1 flex items-center justify-center my-6 min-h-[180px]">
          <div
            aria-hidden
            className="absolute inset-0 m-auto h-56 w-56 rounded-full blur-3xl opacity-60"
            style={{ background: "radial-gradient(circle, #F97316 0%, transparent 70%)" }}
          />
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
            className="relative"
          >
            <div className="h-28 w-28 rounded-3xl bg-gradient-to-br from-primary to-orange-600 flex items-center justify-center border border-primary/40">
              <Truck className="h-14 w-14 text-primary-foreground" strokeWidth={2.2} />
            </div>
            <motion.div
              animate={{ scale: [1, 1.25, 1], opacity: [0.6, 0, 0.6] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
              className="absolute inset-0 rounded-3xl border-2 border-primary"
            />
          </motion.div>
        </div>

        {/* CTA */}
        <button
          onClick={() => setNewOpen(true)}
          className="tap-press w-full h-16 rounded-2xl bg-primary text-primary-foreground font-black text-lg flex items-center justify-center gap-2"
        >
          <Plus className="h-5 w-5" /> เริ่มรอบใหม่
        </button>
        {sessions.length > 0 && (
          <button
            onClick={() => setHistOpen(true)}
            className="tap-press mt-3 h-12 w-full rounded-xl border border-border bg-surface text-foreground font-bold text-sm flex items-center justify-center gap-2"
          >
            <History className="h-4 w-4" /> ดูประวัติ ({sessions.length})
          </button>
        )}
        <NewSessionSheet open={newOpen} onOpenChange={setNewOpen} />
        <HistorySheet open={histOpen} onOpenChange={setHistOpen} />
      </main>
    );
  }

  const totals = totalsFor(sess.bills);
  const totalBoxes = totals.red + totals.gray + totals.vip;
  const doneCount = sess.bills.filter((b) => b.delivered).length;

  const endRound = () => {
    if (confirm("จบรอบและล็อกข้อมูลรอบนี้?")) {
      actions.lockSession();
      toast.success("จบรอบเรียบร้อย");
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground pb-20">
      <Toaster theme={theme} position="top-center" />

      {/* Header */}
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur border-b border-border">
        <div className="px-4 pt-3 pb-2 flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-primary flex items-center justify-center shrink-0">
            <Truck className="h-5 w-5 text-primary-foreground" />
          </div>
          <button
            onClick={() => setSwitcherOpen((v) => !v)}
            className="flex-1 text-left tap-press"
          >
            <div className="flex items-center gap-1">
              <span className="font-extrabold text-foreground">รอบที่ {sess.round}</span>
              {sess.locked && <Lock className="h-3 w-3 text-muted-foreground" />}
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="text-xs text-muted-foreground">{thaiDate(sess.date)} · {sess.bills.length} จุด</div>
          </button>
          <button
            onClick={() => setDriving(true)}
            aria-label="โหมดขับรถ"
            className="tap-press h-10 w-10 rounded-xl bg-surface border border-border flex items-center justify-center"
          >
            <Car className="h-4 w-4 text-foreground" />
          </button>
          <button
            onClick={() => setCounting(true)}
            aria-label="โหมดนับลัง"
            className="tap-press h-10 w-10 rounded-xl bg-surface border border-border flex items-center justify-center"
          >
            <Boxes className="h-4 w-4 text-foreground" />
          </button>
          <ThemeToggle compact />
          <button
            onClick={() => setHistOpen(true)}
            aria-label="ประวัติ"
            className="tap-press h-10 w-10 rounded-xl bg-surface border border-border flex items-center justify-center"
          >
            <History className="h-4 w-4 text-foreground" />
          </button>
          <button
            onClick={() => setNewOpen(true)}
            aria-label="รอบใหม่"
            className="tap-press h-10 w-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        {/* Running totals strip */}
        <div className="px-4 pb-3 flex gap-2 text-xs font-bold">
          <Stat label="ลังแดง" value={totals.red} color="text-crate-red" />
          <Stat label="ลังดำ" value={totals.gray} color="text-crate-gray" />
          <Stat label="VIP" value={totals.vip} color="text-crate-vip" />
          <Stat label="รวม" value={totalBoxes} color="text-primary" />
          <Stat label="ส่ง" value={`${doneCount}/${sess.bills.length}`} color="text-success" />
        </div>

        <AnimatePresence>
          {switcherOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden border-t border-border bg-surface"
            >
              <div className="p-2 space-y-1 max-h-64 overflow-y-auto">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => { actions.switchSession(s.id); setSwitcherOpen(false); }}
                    className={`tap-press w-full text-left px-3 py-2 rounded-lg flex justify-between items-center ${
                      s.id === sess.id ? "bg-primary/15 text-primary" : "text-foreground"
                    }`}
                  >
                    <span className="font-bold text-sm">{thaiDate(s.date)} · รอบ {s.round}</span>
                    <span className="text-xs text-muted-foreground">{s.bills.length} จุด</span>
                  </button>
                ))}
                {!sess.locked && (
                  <button
                    onClick={() => { setSwitcherOpen(false); endRound(); }}
                    className="tap-press w-full px-3 py-2 rounded-lg text-crate-red font-bold text-sm"
                  >
                    🔒 จบรอบนี้
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="pt-3"
        >
          {tab === "load" && <LoadTab />}
          {tab === "deliver" && <DeliverTab onJumpToBill={() => setTab("load")} />}
          {tab === "notes" && <NotesTab />}
          {tab === "customers" && <CustomersTab />}
        </motion.div>
      </AnimatePresence>

      {/* Bottom tab nav */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-border">
        <div className="grid grid-cols-4">
          <TabBtn icon={<Box className="h-5 w-5" />} label="โหลดลัง" active={tab === "load"} onClick={() => setTab("load")} />
          <TabBtn icon={<Truck className="h-5 w-5" />} label="ส่งของ" active={tab === "deliver"} onClick={() => setTab("deliver")} />
          <TabBtn icon={<NotebookPen className="h-5 w-5" />} label="บันทึก" active={tab === "notes"} onClick={() => setTab("notes")} />
          <TabBtn icon={<Users className="h-5 w-5" />} label="ลูกค้า" active={tab === "customers"} onClick={() => setTab("customers")} />
        </div>
      </nav>

      <NewSessionSheet open={newOpen} onOpenChange={setNewOpen} />
      <HistorySheet open={histOpen} onOpenChange={setHistOpen} />
      <DrivingMode open={driving} onClose={() => setDriving(false)} />
      <CrateCountMode open={counting} onClose={() => setCounting(false)} />
    </main>
  );
}

function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      onClick={() => actions.toggleTheme()}
      aria-label="สลับธีม"
      className={`tap-press ${compact ? "h-10 w-10" : "h-10 w-10"} rounded-xl bg-surface border border-border flex items-center justify-center`}
    >
      {isDark ? <Sun className="h-4 w-4 text-foreground" /> : <Moon className="h-4 w-4 text-foreground" />}
    </button>
  );
}

function Stat({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <div className="flex-1 rounded-xl bg-surface border border-border px-2 py-1.5 text-center">
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className={`font-black tabular-nums ${color}`}>{value}</div>
    </div>
  );
}

function TabBtn({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`tap-press flex flex-col items-center gap-0.5 py-3 ${
        active ? "text-primary" : "text-muted-foreground"
      }`}
    >
      {icon}
      <span className="text-xs font-bold">{label}</span>
    </button>
  );
}
