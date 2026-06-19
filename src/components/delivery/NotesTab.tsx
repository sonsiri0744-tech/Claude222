import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Trash2, Pencil, X } from "lucide-react";
import { actions, thaiDate, useActiveSession, vibrate, type NoteEntry } from "@/lib/delivery-store";
import { toast } from "sonner";

type NType = NoteEntry["type"];

const typeMeta: Record<NType, { label: string; emoji: string; cls: string }> = {
  problem: { label: "ปัญหา", emoji: "🔴", cls: "text-crate-red border-crate-red/40 bg-crate-red/10" },
  outstanding: { label: "ค้างจ่าย", emoji: "💰", cls: "text-crate-vip border-crate-vip/40 bg-crate-vip/10" },
  general: { label: "ทั่วไป", emoji: "📋", cls: "text-foreground border-border bg-surface-2" },
};

export function NotesTab() {
  const sess = useActiveSession();
  const [type, setType] = useState<NType>("problem");
  const [text, setText] = useState("");
  const [amount, setAmount] = useState("");
  const [billRef, setBillRef] = useState<string>("");
  const [filter, setFilter] = useState<NType | "all">("all");
  const [editingId, setEditingId] = useState<string | null>(null);

  if (!sess) return null;

  const reset = () => { setText(""); setAmount(""); setBillRef(""); setEditingId(null); };

  const submit = () => {
    if (!text.trim()) { toast.error("กรุณาใส่รายละเอียด"); return; }
    const payload = {
      type,
      text: text.trim(),
      amount: type === "outstanding" ? Number(amount) || 0 : undefined,
      billRef: billRef ? Number(billRef) : undefined,
    };
    if (editingId) {
      actions.updateNote(editingId, payload);
      toast.success("แก้ไขแล้ว");
    } else {
      actions.addNote(payload);
      toast.success("บันทึกแล้ว");
    }
    vibrate(15);
    reset();
  };

  const startEdit = (n: NoteEntry) => {
    setEditingId(n.id);
    setType(n.type);
    setText(n.text);
    setAmount(n.amount ? String(n.amount) : "");
    setBillRef(n.billRef ? String(n.billRef) : "");
  };

  const visible = sess.notes.filter((n) => filter === "all" || n.type === filter);
  const outstanding = useMemo(() => sess.notes.filter((n) => n.type === "outstanding"), [sess.notes]);
  const totalOwed = outstanding.reduce((s, n) => s + (n.amount || 0), 0);

  return (
    <div className="pb-32 px-4 space-y-3">
      {/* Outstanding summary */}
      {outstanding.length > 0 && (
        <div className="rounded-2xl border border-crate-vip/40 bg-crate-vip/10 p-4">
          <div className="text-xs font-bold text-crate-vip">ยอดค้างจ่ายรวม</div>
          <div className="text-3xl font-black text-foreground">฿ {totalOwed.toLocaleString()}</div>
          <div className="text-xs text-muted-foreground mt-1">{outstanding.length} บิล</div>
        </div>
      )}

      {/* Add form */}
      <div className="rounded-2xl border border-border bg-surface p-3 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-extrabold text-foreground">
            {editingId ? "แก้ไขบันทึก" : "เพิ่มบันทึก"}
          </div>
          {editingId && (
            <button onClick={reset} className="text-muted-foreground"><X className="h-4 w-4" /></button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(typeMeta) as NType[]).map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`tap-press h-12 rounded-xl border font-bold text-sm ${
                type === t ? typeMeta[t].cls : "bg-surface-2 text-muted-foreground border-border"
              }`}
            >
              {typeMeta[t].emoji} {typeMeta[t].label}
            </button>
          ))}
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="รายละเอียด..."
          rows={3}
          className="w-full rounded-xl bg-surface-2 border border-border px-3 py-2 text-foreground placeholder:text-muted-foreground resize-none"
        />
        <div className="grid grid-cols-2 gap-2">
          {type === "outstanding" && (
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">฿</span>
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full h-12 pl-8 pr-3 rounded-xl bg-surface-2 border border-border text-foreground"
              />
            </div>
          )}
          <select
            value={billRef}
            onChange={(e) => setBillRef(e.target.value)}
            className={`h-12 rounded-xl bg-surface-2 border border-border px-3 text-foreground ${type !== "outstanding" ? "col-span-2" : ""}`}
          >
            <option value="">— ไม่ระบุบิล —</option>
            {sess.bills.map((b) => (
              <option key={b.id} value={b.number}>บิลที่ {b.number}</option>
            ))}
          </select>
        </div>
        <button
          onClick={submit}
          className="tap-press w-full h-12 rounded-xl bg-primary text-primary-foreground font-extrabold"
        >
          {editingId ? "บันทึกการแก้ไข" : "เพิ่มบันทึก"}
        </button>
      </div>

      {/* Filter */}
      <div className="grid grid-cols-4 gap-2">
        {(["all", "problem", "outstanding", "general"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`tap-press h-10 rounded-xl border font-bold text-xs ${
              filter === f
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-surface-2 text-foreground border-border"
            }`}
          >
            {f === "all" ? "ทั้งหมด" : typeMeta[f].label}
          </button>
        ))}
      </div>

      {/* List */}
      <AnimatePresence initial={false}>
        {visible.map((n) => (
          <SwipeNote key={n.id} note={n} onEdit={() => startEdit(n)} />
        ))}
      </AnimatePresence>
      {visible.length === 0 && (
        <div className="text-center py-8 text-muted-foreground text-sm">ยังไม่มีบันทึก</div>
      )}
    </div>
  );
}

function SwipeNote({ note, onEdit }: { note: NoteEntry; onEdit: () => void }) {
  const meta = typeMeta[note.type];
  const [confirm, setConfirm] = useState(false);

  const handleDelete = () => {
    actions.deleteNote(note.id);
    vibrate(20);
    toast.success("ลบแล้ว");
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -120 }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.3}
      onDragEnd={(_, info) => { if (info.offset.x < -100) setConfirm(true); }}
      className={`rounded-2xl border p-3 ${meta.cls}`}
    >
      <div className="flex justify-between items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="text-xs font-bold opacity-70 flex items-center gap-2">
            <span>{meta.emoji} {meta.label}</span>
            {note.billRef && <span>· บิล {note.billRef}</span>}
            <span>· {thaiDate(new Date(note.createdAt).toISOString().slice(0, 10))}</span>
          </div>
          <div className="mt-1 text-foreground whitespace-pre-wrap break-words">{note.text}</div>
          {note.amount ? (
            <div className="mt-1 font-black text-foreground">฿ {note.amount.toLocaleString()}</div>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <button onClick={onEdit} className="tap-press h-8 w-8 rounded-lg bg-surface-2 border border-border flex items-center justify-center">
            <Pencil className="h-3.5 w-3.5 text-foreground" />
          </button>
          <button onClick={() => setConfirm(true)} className="tap-press h-8 w-8 rounded-lg bg-surface-2 border border-border flex items-center justify-center">
            <Trash2 className="h-3.5 w-3.5 text-crate-red" />
          </button>
        </div>
      </div>
      {confirm && (
        <div className="mt-3 pt-3 border-t border-border flex gap-2">
          <button onClick={() => setConfirm(false)} className="flex-1 h-10 rounded-lg bg-surface-2 border border-border text-foreground font-bold text-sm">ยกเลิก</button>
          <button onClick={handleDelete} className="flex-1 h-10 rounded-lg bg-crate-red/90 text-background font-bold text-sm">ลบ</button>
        </div>
      )}
    </motion.div>
  );
}
