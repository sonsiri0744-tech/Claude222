import { useRef } from "react";
import { X } from "lucide-react";

type Props = {
  onCapture: (file: File) => void;
  label?: string;
  existingPhoto?: string;
  onClear?: () => void;
  disabled?: boolean;
};

export function PhotoCapture({ onCapture, label, existingPhoto, onClear, disabled }: Props) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) onCapture(f);
  };

  return (
    <div className="space-y-2">
      {label && (
        <div className="text-xs font-bold text-muted-foreground">{label}</div>
      )}

      {existingPhoto ? (
        <div className="relative rounded-xl overflow-hidden border border-border">
          <img src={existingPhoto} alt={label ?? "รูปภาพ"} className="w-full h-40 object-cover" />
          {onClear && (
            <button
              onClick={onClear}
              aria-label="ลบรูป"
              className="absolute top-1 right-1 h-7 w-7 rounded-full bg-black/70 text-white flex items-center justify-center"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => cameraRef.current?.click()}
          className="tap-press h-11 rounded-xl bg-surface-2 border border-border text-foreground text-sm font-extrabold flex items-center justify-center gap-1 disabled:opacity-50"
        >
          📷 ถ่ายภาพ
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => galleryRef.current?.click()}
          className="tap-press h-11 rounded-xl bg-surface-2 border border-border text-foreground text-sm font-extrabold flex items-center justify-center gap-1 disabled:opacity-50"
        >
          🖼️ เลือกรูป
        </button>
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        className="hidden"
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
      />
    </div>
  );
}