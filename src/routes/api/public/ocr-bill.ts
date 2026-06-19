import { createFileRoute } from "@tanstack/react-router";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
} as const;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

function extractCustomerName(text: string): string | null {
  if (!text) return null;
  const patterns = [
    /ลูกค้า[:\s]*([^\n\r]+)/,
    /ชื่อ(?:ลูกค้า|ร้าน|ร้านค้า)?[:\s]*([^\n\r]+)/,
    /ร้าน[:\s]*([^\n\r]+)/,
    /Customer[:\s]*([^\n\r]+)/i,
    /Name[:\s]*([^\n\r]+)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const v = m[1].trim().replace(/[|*_=\-]+$/, "").trim();
      if (v.length >= 2 && v.length <= 120) return v;
    }
  }
  return null;
}

export const Route = createFileRoute("/api/public/ocr-bill")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const apiKey = process.env.OCR_SPACE_API_KEY;
        if (!apiKey) {
          return json({ success: false, error: "OCR_SPACE_API_KEY not configured" }, 500);
        }
        let incoming: FormData;
        try {
          incoming = await request.formData();
        } catch (e) {
          return json({ success: false, error: "expected multipart/form-data" }, 400);
        }
        const file = incoming.get("image");
        if (!(file instanceof File)) {
          return json({ success: false, error: "missing 'image' file field" }, 400);
        }
        if (file.size > 1024 * 1024) {
          return json({ success: false, error: "image must be <= 1MB (OCR.space free limit)" }, 413);
        }
        const language = (incoming.get("language") as string) || "tha";
        const fd = new FormData();
        fd.append("file", file, file.name || "bill.jpg");
        fd.append("language", language);
        fd.append("isOverlayRequired", "false");
        fd.append("scale", "true");
        fd.append("OCREngine", "1");
        try {
          const r = await fetch("https://api.ocr.space/parse/image", {
            method: "POST",
            headers: { apikey: apiKey },
            body: fd,
          });
          const data = (await r.json()) as {
            ParsedResults?: { ParsedText?: string }[];
            IsErroredOnProcessing?: boolean;
            ErrorMessage?: string | string[];
          };
          if (data.IsErroredOnProcessing) {
            const msg = Array.isArray(data.ErrorMessage)
              ? data.ErrorMessage.join("; ")
              : data.ErrorMessage || "OCR failed";
            return json({ success: false, error: msg }, 502);
          }
          const text = data.ParsedResults?.[0]?.ParsedText ?? "";
          const customerName = extractCustomerName(text);
          return json({
            success: true,
            customerName,
            ocrText: text,
            status: "processed",
          });
        } catch (e: unknown) {
          const msg = e instanceof Error ? e.message : "OCR request failed";
          return json({ success: false, error: msg }, 502);
        }
      },
    },
  },
});