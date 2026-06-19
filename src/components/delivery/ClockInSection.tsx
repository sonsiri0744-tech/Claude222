import { useRef, useState } from "react";
import { Clock, X, Copy, Share2 } from "lucide-react";
import { toast } from "sonner";
import {
  actions,
  applyTimestampOverlay,
  clearSessionPhoto,
  durationLabel,
  formatHM,
  setSessionPhoto,
  useActiveSession,
  useSessionPhoto,
  vibrate,
} from "@/lib/delivery-store";

// ตารางกะตามวันที่ของเดือน (config ได้ ไม่ hardcode ใน render)
const SHIFT_MAP: Record<number, string> = {
  12: "10:00",
  13: "07:00",
  14: "06:00",
  15: "05:00",
  16: "หยุด",
  17: "12:00",
  18: "12:00",
  19: "10:00",
  20: "10:00",
  21: "06:00",
  22: "05:00",
  23: "หยุด",
  24: "12:00",
  25: "10:00",
  26: "10:00",
  27: "07:00",
  28: "06:00",
  29: "05:00",
  30: "หยุด",
};

function getShiftTime(): string {
  const day = new Date().getDate();
  return SHIFT_MAP[day] ?? "ไม่ระบุ";
}

export function ClockInSection() {
  const sess = useActiveSession();
  const departurePhoto = useSessionPhoto(sess?.id ?? "_none");
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [withTs, setWithTs] = useState(true);

  if (!sess) return null;
  if (sess.clockInShared) return null;

  const shiftTime = getShiftTime();

  const clockIn = () => {
    const now = new Date();
    const h = now.getHours();
    if (h < 4 || h >= 21) toast.warning("เวลานอกช่วงปกติ");
    actions.setClockIn(now.toISOString());
    vibrate(15);
    toast.success(`เข้างาน ${formatHM(now.toISOString())} น.`);
  };

  const clockOut = () => {
    const now = new Date();
    actions.setClockOut(now.toISOString());
    vibrate(15);
    toast.success(`ออกงาน ${formatHM(now.toISOString())} น.`);
  };

  const onDeparturePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (!files.length) return;
    try {
      for (const f of files) {
        const file = withTs ? await applyTimestampOverlay(f) : f;
        setSessionPhoto(sess.id, file);
      }
      actions.setDeparture(new Date().toISOString());
      vibrate([10, 30, 10]);
      toast.success("บันทึกการออกเดินทาง");
    } catch (err) {
      console.error(err);
      toast.error("บันทึกรูปไม่สำเร็จ");
    }
  };

  const dur = durationLabel(sess.clockInTime, sess.departureTime);

  const clockOutDisplay = sess.clockOutTime
    ? formatHM(sess.clockOutTime)
    : sess.departureTime
    ? formatHM(sess.departureTime)
    : null;

  const shareText =
    sess.clockInTime
      ? `กะ [${shiftTime}น.]\nรอบที่ ${sess.round}\nออก [${clockOutDisplay ? clockOutDisplay + "น." : "..."}]`
      : "";

  const copyText = async () => {
    if (!shareText) return;
    try {
      await navigator.clipboard.writeText(shareText);
      toast.success("คัดลอกแล้ว");
    } catch {
      toast.error("คัดลอกไม่สำเร็จ");
    }
  };

  const shareLine = async () => {
    if (!shareText) return;
    vibrate(15);
    try {
      try {
        await navigator.clipboard.writeText(shareText);
      } catch {}
      if (navigator.share) {
        await navigator.share({ text: shareText });
        toast.success("ส่งแล้ว ✓");
      } else {
        window.open("line://msg/text/" + encodeURIComponent(shareText), "_blank");
        toast.success("เปิด LINE แล้ว");
      }
      actions.setClockInShared(true);
    } catch (err) {
      console.error(err);
      toast.error("เกิดข้อผิดพลาด");
    }
  };

  return (
    <div className="mx-4 mb-3 rounded-2xl border border-border bg-surface p-3 space-y-3">
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 text-primary" />
        <div className="text-sm font-extrabold text-foreground">เวลาทำงาน</div>
        {shiftTime !== "หยุด" && shiftTime !== "ไม่ระบุ" && (
          <span className="ml-1 text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
            กะ {shiftTime}น.
          </span>
        )}
        {dur && (
          <span className="ml-auto text-[11px] text-muted-foreground font-bold">
            ในคลัง {dur}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={clockIn}
          className="tap-press h-14 rounded-xl bg-surface-2 border border-border text-left px-3"
        >
          <div className="text-[10px] text-muted-foreground font-bold">เข้างาน</div>
          <div className="text-lg font-black text-foreground tabular-nums">
            {sess.clockInTime ? `${formatHM(sess.clockInTime)} น.` : "+ บันทึก"}
          </div>
        </button>

        <button
          onClick={clockOut}
          className="tap-press h-14 rounded-xl bg-surface-2 border border-border text-left px-3"
        >
          <div className="text-[10px] text-muted-foreground font-bold">ออกงาน</div>
          <div className="text-lg font-black text-foreground tabular-nums">
            {sess.clockOutTime
              ? `${formatHM(sess.clockOutTime)} น.`
              : sess.departureTime
              ? `${formatHM(sess.departureTime)} น.`
              : "+ บันทึก"}
          </div>
        </button>
      </div>

      <div className="rounded-xl bg-surface-2 border border-border px-2 py-2">
        <div className="text-[10px] text-muted-foreground font-bold mb-1 px-1">
          รูปออกเดินทาง{sess.departureTime ? ` · ${formatHM(sess.departureTime)} น.` : ""}
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            onClick={() => fileRef.current?.click()}
            className="tap-press h-9 rounded-lg bg-surface border border-border text-foreground text-[11px] font-extrabold"
          >
            📷 ถ่ายรูป
          </button>
          <button
            onClick={() => galleryRef.current?.click()}
            className="tap-press h-9 rounded-lg bg-surface border border-border text-foreground text-[11px] font-extrabold"
          >
            🖼 เลือกรูป
          </button>
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
        <input
          type="checkbox"
          checked={withTs}
          onChange={(e) => setWithTs(e.target.checked)}
          className="accent-primary"
        />
        ใส่ Timestamp บนรูป
      </label>

      <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={onDeparturePhoto} className="hidden" />
      <input ref={galleryRef} type="file" accept="image/*" multiple onChange={onDeparturePhoto} className="hidden" />

      {departurePhoto && (
        <div className="relative rounded-xl overflow-hidden border border-border">
          <img src={departurePhoto} alt="หลักฐานออกเดินทาง" className="w-full h-40 object-cover" />
          <button
            onClick={() => { clearSessionPhoto(sess.id); actions.setDeparture(null); }}
            aria-label="ลบรูป"
            className="absolute top-1 right-1 h-7 w-7 rounded-full bg-black/70 text-white flex items-center justify-center"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {shareText && (
        <>
          <div className="rounded-xl bg-surface-2 border border-border p-3 text-sm text-foreground font-bold whitespace-pre-line">
            {shareText}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={copyText}
              className="tap-press h-10 rounded-xl bg-surface-2 border border-border text-foreground font-bold text-sm flex items-center justify-center gap-1"
            >
              <Copy className="h-3.5 w-3.5" /> คัดลอก
            </button>
            <button
              onClick={shareLine}
              className="tap-press h-10 rounded-xl bg-[#00B900] text-white font-extrabold text-sm flex items-center justify-center gap-1"
            >
              <Share2 className="h-3.5 w-3.5" /> ส่ง LINE
            </button>
          </div>
        </>
      )}
    </div>
  );
}