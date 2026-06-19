import { useRef, useState } from "react";
import { Clock, Truck, Camera, Copy, Share2, X } from "lucide-react";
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

export function ClockInSection() {
  const sess = useActiveSession();
  const departurePhoto = useSessionPhoto(sess?.id ?? "_none");
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [withTs, setWithTs] = useState(true);

  if (!sess) return null;
  if (sess.clockInShared) return null;

  const clockIn = () => {
    const now = new Date();
    const h = now.getHours();
    if (h < 4 || h >= 12) toast.warning("เวลานอกช่วงปกติ 04:00–12:00 น.");
    actions.setClockIn(now.toISOString());
    vibrate(15);
    toast.success(`เข้างาน ${formatHM(now.toISOString())} น.`);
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
  const shareText =
    sess.clockInTime && sess.departureTime
      ? `กะ ${formatHM(sess.clockInTime)} น. (รอบที่ ${sess.round}) ออก ${formatHM(sess.departureTime)} น.`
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
      const files: File[] = [];
      if (departurePhoto) {
        const blob = await fetch(departurePhoto).then((r) => r.blob());
        files.push(new File([blob], `departure.jpg`, { type: blob.type || "image/jpeg" }));
      }
      const nav = navigator as Navigator & {
        canShare?: (d: { files?: File[]; text?: string }) => boolean;
      };
      if (
        files.length &&
        typeof nav.canShare === "function" &&
        nav.canShare({ files }) &&
        navigator.share
      ) {
        await navigator.share({ text: shareText, files });
        toast.success("ส่งแล้ว ✓");
        actions.setClockInShared(true);
        return;
      }
      try {
        await navigator.clipboard.writeText(shareText);
      } catch {}
      window.open("line://msg/text/" + encodeURIComponent(shareText), "_blank");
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
        <div className="h-14 rounded-xl bg-surface-2 border border-border px-2 flex flex-col justify-center">
          <div className="text-[10px] text-muted-foreground font-bold px-1">
            ออกเดินทาง{sess.departureTime ? ` ${formatHM(sess.departureTime)} น.` : ""}
          </div>
          <div className="grid grid-cols-2 gap-1 mt-1">
            <button
              onClick={() => fileRef.current?.click()}
              className="tap-press h-7 rounded-lg bg-surface border border-border text-foreground text-[11px] font-extrabold"
            >
              📷 ถ่ายรูป
            </button>
            <button
              onClick={() => galleryRef.current?.click()}
              className="tap-press h-7 rounded-lg bg-surface border border-border text-foreground text-[11px] font-extrabold"
            >
              🖼 คลัง
            </button>
          </div>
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
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={onDeparturePhoto}
        className="hidden"
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        onChange={onDeparturePhoto}
        className="hidden"
      />

      {departurePhoto && (
        <div className="relative rounded-xl overflow-hidden border border-border">
          <img src={departurePhoto} alt="หลักฐานออกเดินทาง" className="w-full h-40 object-cover" />
          <button
            onClick={() => {
              clearSessionPhoto(sess.id);
              actions.setDeparture(null);
            }}
            aria-label="ลบรูป"
            className="absolute top-1 right-1 h-7 w-7 rounded-full bg-black/70 text-white flex items-center justify-center"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {shareText && (
        <>
          <div className="rounded-xl bg-surface-2 border border-border p-2 text-xs text-foreground font-bold">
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