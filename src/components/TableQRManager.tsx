"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import {
  Download,
  ExternalLink,
  FileDown,
  Globe,
  Loader2,
  Palette,
  Printer,
} from "lucide-react";

type QRThemeKey = "harsha-berry" | "royal-purple" | "choco-crimson";

interface QRTheme {
  key: QRThemeKey;
  label: string;
  swatch: string;
  bgTop: string;
  bgBottom: string;
  headerAccent: string;
  badgeBg: string;
  badgeText: string;
  qrGradStart: string;
  qrGradMid: string;
  qrGradEnd: string;
  eyeOuter: string;
  eyeInner: string;
  footerStrip: string;
}

const QR_THEMES: QRTheme[] = [
  {
    key: "harsha-berry",
    label: "Harsha Berry Gold",
    swatch: "from-[#2B0801] via-[#A3105E] to-[#FAB20A]",
    bgTop: "#2A0801",
    bgBottom: "#170400",
    headerAccent: "#F632AB",
    badgeBg: "#FAB20A",
    badgeText: "#240701",
    qrGradStart: "#2B0801",
    qrGradMid: "#8E0D4E",
    qrGradEnd: "#B8126C",
    eyeOuter: "#2B0801",
    eyeInner: "#B8126C",
    footerStrip: "#F632AB",
  },
  {
    key: "royal-purple",
    label: "Royal Purple Gold",
    swatch: "from-[#3B1078] via-[#6B1FA2] to-[#FAB20A]",
    bgTop: "#3B1078",
    bgBottom: "#22064A",
    headerAccent: "#8B3DFF",
    badgeBg: "#FDD90C",
    badgeText: "#240701",
    qrGradStart: "#2C0A5E",
    qrGradMid: "#5F259F",
    qrGradEnd: "#9C1972",
    eyeOuter: "#3B1078",
    eyeInner: "#9C1972",
    footerStrip: "#7C3AED",
  },
  {
    key: "choco-crimson",
    label: "Choco Crimson Gold",
    swatch: "from-[#2B0801] via-[#9E0B22] to-[#E5830F]",
    bgTop: "#2D0902",
    bgBottom: "#160300",
    headerAccent: "#D10D1F",
    badgeBg: "#FDD90C",
    badgeText: "#240701",
    qrGradStart: "#240701",
    qrGradMid: "#7A1208",
    qrGradEnd: "#B00B22",
    eyeOuter: "#240701",
    eyeInner: "#B00B22",
    footerStrip: "#D10D1F",
  },
];

const TABLES = [
  { id: "1", label: "Table - 1", fileTag: "Table-1", sub: "Scan to Order at Table - 1" },
  { id: "2", label: "Table - 2", fileTag: "Table-2", sub: "Scan to Order at Table - 2" },
  { id: "3", label: "Table - 3", fileTag: "Table-3", sub: "Scan to Order at Table - 3" },
  { id: "4", label: "Table - 4", fileTag: "Table-4", sub: "Scan to Order at Table - 4" },
  {
    id: "takeaway",
    label: "Takeaway",
    fileTag: "Counter-Takeaway",
    sub: "Scan for Counter / Takeaway",
  },
];

// Counter sticker dimensions: 105 mm × 148 mm (300 DPI)
const STICKER_MM_W = 105;
const STICKER_MM_H = 148;
const CANVAS_W = 1240;
const CANVAS_H = 1748;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadLogoImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function isFinderModule(r: number, c: number, size: number): boolean {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= size - 7;
  const inBottomLeft = r >= size - 7 && c < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function drawFinderEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  outerColor: string,
  innerColor: string
) {
  const outerSize = cell * 7;
  const midOffset = cell;
  const midSize = cell * 5;
  const innerOffset = cell * 2;
  const innerSize = cell * 3;

  ctx.fillStyle = outerColor;
  drawRoundedRect(ctx, x, y, outerSize, outerSize, cell * 1.6);
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(
    ctx,
    x + midOffset,
    y + midOffset,
    midSize,
    midSize,
    cell * 1.05
  );
  ctx.fill();

  ctx.fillStyle = innerColor;
  drawRoundedRect(
    ctx,
    x + innerOffset,
    y + innerOffset,
    innerSize,
    innerSize,
    cell * 0.85
  );
  ctx.fill();
}

function renderTableQRSticker(
  url: string,
  tableLabel: string,
  theme: QRTheme,
  logoImg: HTMLImageElement | null
): string {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // 1. Sticker Background Gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  bgGrad.addColorStop(0, theme.bgTop);
  bgGrad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle decorative top arc glow
  const glowGrad = ctx.createRadialGradient(
    CANVAS_W / 2,
    210,
    40,
    CANVAS_W / 2,
    210,
    620
  );
  glowGrad.addColorStop(0, "rgba(250, 178, 10, 0.25)");
  glowGrad.addColorStop(0.55, "rgba(246, 50, 171, 0.14)");
  glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, CANVAS_W, 760);

  // Outer Gold Border Frame
  ctx.strokeStyle = "#FAB20A";
  ctx.lineWidth = 14;
  drawRoundedRect(ctx, 26, 26, CANVAS_W - 52, CANVAS_H - 52, 54);
  ctx.stroke();

  // Inner thin accent rim
  ctx.strokeStyle = theme.headerAccent;
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 44, 44, CANVAS_W - 88, CANVAS_H - 88, 44);
  ctx.stroke();

  // 2. Top Brand Header (Logo + Brand Name + Table Pill)
  const topLogoR = 64;
  const topLogoCx = CANVAS_W / 2;
  const topLogoCy = 142;

  ctx.save();
  ctx.beginPath();
  ctx.arc(topLogoCx, topLogoCy, topLogoR + 6, 0, Math.PI * 2);
  ctx.fillStyle = "#FDD90C";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(topLogoCx, topLogoCy, topLogoR, 0, Math.PI * 2);
  ctx.clip();
  if (logoImg) {
    ctx.drawImage(
      logoImg,
      topLogoCx - topLogoR,
      topLogoCy - topLogoR,
      topLogoR * 2,
      topLogoR * 2
    );
  } else {
    ctx.fillStyle = "#240701";
    ctx.fillRect(
      topLogoCx - topLogoR,
      topLogoCy - topLogoR,
      topLogoR * 2,
      topLogoR * 2
    );
  }
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = "#FDD90C";
  ctx.font = "900 58px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("HARSHA WAFFLES", CANVAS_W / 2, 268);

  ctx.fillStyle = "#FF8FD6";
  ctx.font = "800 28px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("& ICE CREAMS", CANVAS_W / 2, 308);

  // Prominent Table Pill below Brand Header
  const pillW = 420;
  const pillH = 74;
  const pillX = (CANVAS_W - pillW) / 2;
  const pillY = 336;
  ctx.fillStyle = theme.badgeBg;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 37);
  ctx.fill();

  ctx.fillStyle = theme.badgeText;
  ctx.font = "900 40px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(tableLabel.toUpperCase(), CANVAS_W / 2, pillY + 51);

  // 3. Pure White QR Card (Guarantees High-Contrast Quiet Zone)
  const cardSize = 1020;
  const cardX = (CANVAS_W - cardSize) / 2;
  const cardY = 448;

  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(ctx, cardX, cardY, cardSize, cardSize, 46);
  ctx.fill();

  ctx.strokeStyle = "#FAB20A";
  ctx.lineWidth = 8;
  drawRoundedRect(ctx, cardX, cardY, cardSize, cardSize, 46);
  ctx.stroke();

  // 4. Generate High Error-Correction QR Matrix (Level H = 30% recovery)
  const qr = QRCode.create(url, { errorCorrectionLevel: "H" });
  const modules = qr.modules;
  const count = modules.size;

  const quietPadding = 68;
  const qrDrawSize = cardSize - quietPadding * 2;
  const cell = qrDrawSize / count;
  const qrOriginX = cardX + quietPadding;
  const qrOriginY = cardY + quietPadding;

  // Safe center badge footprint (~25% width × ~30% height => ~7.5% area, well within H-level 30% recovery)
  const centerW = qrDrawSize * 0.27;
  const centerH = qrDrawSize * 0.31;
  const centerX = qrOriginX + (qrDrawSize - centerW) / 2;
  const centerY = qrOriginY + (qrDrawSize - centerH) / 2;
  const clearPad = cell * 0.85;

  // High-Contrast Colorful Gradient for QR Modules
  const qrGrad = ctx.createLinearGradient(
    qrOriginX,
    qrOriginY,
    qrOriginX + qrDrawSize,
    qrOriginY + qrDrawSize
  );
  qrGrad.addColorStop(0, theme.qrGradStart);
  qrGrad.addColorStop(0.5, theme.qrGradMid);
  qrGrad.addColorStop(1, theme.qrGradEnd);
  ctx.fillStyle = qrGrad;

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!modules.get(r, c)) continue;
      if (isFinderModule(r, c, count)) continue;

      const x = qrOriginX + c * cell;
      const y = qrOriginY + r * cell;

      // Skip modules overlapping the center logo + Table label shield
      const overlapsCenter =
        x + cell > centerX - clearPad &&
        x < centerX + centerW + clearPad &&
        y + cell > centerY - clearPad &&
        y < centerY + centerH + clearPad;
      if (overlapsCenter) continue;

      const pad = cell * 0.08;
      drawRoundedRect(
        ctx,
        x + pad,
        y + pad,
        cell - pad * 2,
        cell - pad * 2,
        cell * 0.32
      );
      ctx.fill();
    }
  }

  // Styled High-Contrast Corner Finder Eyes
  drawFinderEye(ctx, qrOriginX, qrOriginY, cell, theme.eyeOuter, theme.eyeInner);
  drawFinderEye(
    ctx,
    qrOriginX + (count - 7) * cell,
    qrOriginY,
    cell,
    theme.eyeOuter,
    theme.eyeInner
  );
  drawFinderEye(
    ctx,
    qrOriginX,
    qrOriginY + (count - 7) * cell,
    cell,
    theme.eyeOuter,
    theme.eyeInner
  );

  // 5. Center Shield Inside QR: Circular Logo + "Table - X" Right Below Logo
  ctx.fillStyle = "#FFFFFF";
  drawRoundedRect(
    ctx,
    centerX - 8,
    centerY - 8,
    centerW + 16,
    centerH + 16,
    30
  );
  ctx.fill();

  ctx.strokeStyle = "#FAB20A";
  ctx.lineWidth = 5;
  drawRoundedRect(
    ctx,
    centerX - 2,
    centerY - 2,
    centerW + 4,
    centerH + 4,
    26
  );
  ctx.stroke();

  // Logo circle inside QR middle
  const qrLogoR = Math.round(centerW * 0.33);
  const qrLogoCx = centerX + centerW / 2;
  const qrLogoCy = centerY + qrLogoR + 18;

  ctx.save();
  ctx.beginPath();
  ctx.arc(qrLogoCx, qrLogoCy, qrLogoR + 5, 0, Math.PI * 2);
  ctx.fillStyle = "#FAB20A";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(qrLogoCx, qrLogoCy, qrLogoR, 0, Math.PI * 2);
  ctx.clip();
  if (logoImg) {
    ctx.drawImage(
      logoImg,
      qrLogoCx - qrLogoR,
      qrLogoCy - qrLogoR,
      qrLogoR * 2,
      qrLogoR * 2
    );
  } else {
    ctx.fillStyle = "#240701";
    ctx.fillRect(
      qrLogoCx - qrLogoR,
      qrLogoCy - qrLogoR,
      qrLogoR * 2,
      qrLogoR * 2
    );
  }
  ctx.restore();

  // Table Number Pill RIGHT BELOW Logo inside the QR middle
  const miniPillW = centerW - 22;
  const miniPillH = 54;
  const miniPillX = centerX + 11;
  const miniPillY = qrLogoCy + qrLogoR + 16;

  ctx.fillStyle = theme.bgTop;
  drawRoundedRect(ctx, miniPillX, miniPillY, miniPillW, miniPillH, 16);
  ctx.fill();

  ctx.strokeStyle = "#FAB20A";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, miniPillX, miniPillY, miniPillW, miniPillH, 16);
  ctx.stroke();

  ctx.fillStyle = "#FDD90C";
  ctx.font = "900 32px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(tableLabel, qrLogoCx, miniPillY + 38);

  // 6. Bottom Call-to-Action Footer
  const ctaY = 1546;
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 46px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("SCAN HERE TO ORDER", CANVAS_W / 2, ctaY);

  // Feature Strip Pills
  const stripY = 1584;
  const stripW = 860;
  const stripH = 54;
  const stripX = (CANVAS_W - stripW) / 2;
  ctx.fillStyle = theme.footerStrip;
  drawRoundedRect(ctx, stripX, stripY, stripW, stripH, 27);
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 25px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    "LIVE MENU   •   INSTANT ORDER   •   WHATSAPP RECEIPT",
    CANVAS_W / 2,
    stripY + 36
  );

  ctx.fillStyle = "rgba(253, 240, 194, 0.78)";
  ctx.font = "700 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("Fresh • Crispy • Happiness in Every Bite", CANVAS_W / 2, 1686);

  return canvas.toDataURL("image/png");
}

export default function TableQRManager() {
  const [baseUrl, setBaseUrl] = useState("http://localhost:3000");
  const [themeKey, setThemeKey] = useState<QRThemeKey>("harsha-berry");
  const [stickerDataUrls, setStickerDataUrls] = useState<Record<string, string>>(
    {}
  );
  const [generating, setGenerating] = useState(true);
  const [exportingAll, setExportingAll] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBaseUrl(window.location.origin);
    }
  }, []);

  const activeTheme =
    QR_THEMES.find((t) => t.key === themeKey) || QR_THEMES[0];

  useEffect(() => {
    let cancelled = false;

    const generateAllStickers = async () => {
      setGenerating(true);
      const cleanBase = baseUrl.replace(/\/+$/, "");
      const logoImg = await loadLogoImage("/images/logo.png");
      if (cancelled) return;

      const results: Record<string, string> = {};
      for (const table of TABLES) {
        const targetUrl = `${cleanBase}/order?table=${table.id}`;
        results[table.id] = renderTableQRSticker(
          targetUrl,
          table.label,
          activeTheme,
          logoImg
        );
      }

      if (!cancelled) {
        setStickerDataUrls(results);
        setGenerating(false);
      }
    };

    void generateAllStickers();
    return () => {
      cancelled = true;
    };
  }, [baseUrl, activeTheme]);

  const cleanBase = baseUrl.replace(/\/+$/, "");

  const downloadPng = (tableId: string, fileTag: string) => {
    const dataUrl = stickerDataUrls[tableId];
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `Harsha-Waffles-${fileTag}-QR-Sticker.png`;
    a.click();
  };

  const downloadSinglePdf = (tableId: string, fileTag: string) => {
    const dataUrl = stickerDataUrls[tableId];
    if (!dataUrl) return;
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: [STICKER_MM_W, STICKER_MM_H],
    });
    pdf.addImage(dataUrl, "PNG", 0, 0, STICKER_MM_W, STICKER_MM_H, undefined, "FAST");
    pdf.save(`Harsha-Waffles-${fileTag}-QR-Sticker.pdf`);
  };

  const downloadAllPdf = () => {
    setExportingAll(true);
    try {
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: [STICKER_MM_W, STICKER_MM_H],
      });

      TABLES.forEach((table, idx) => {
        const dataUrl = stickerDataUrls[table.id];
        if (!dataUrl) return;
        if (idx > 0) {
          pdf.addPage([STICKER_MM_W, STICKER_MM_H], "portrait");
        }
        pdf.addImage(
          dataUrl,
          "PNG",
          0,
          0,
          STICKER_MM_W,
          STICKER_MM_H,
          undefined,
          "FAST"
        );
      });

      pdf.save("Harsha-Waffles-All-Table-QR-Stickers.pdf");
    } finally {
      setExportingAll(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Controls Card */}
      <div className="rounded-3xl bg-[#320C03] border-2 border-[#FAB20A]/55 p-5 sm:p-6 space-y-5 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1 space-y-1.5">
            <label className="text-sm font-black text-[#FAB20A] flex items-center gap-2">
              <Globe className="w-4 h-4" />
              Live Website URL for QR Stickers
            </label>
            <input
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://harsha-waffels.vercel.app"
              className="w-full rounded-xl bg-[#240701] border border-[#7E2107] focus:border-[#FAB20A] px-4 py-3 text-base font-mono text-[#FCF9EE] outline-none"
            />
            <p className="text-xs text-[#FDF0C2]/75">
              Each PDF sticker is sized to exact{" "}
              <strong className="text-[#FDD90C]">
                Counter sticker size (105 mm × 148 mm, 300 DPI)
              </strong>{" "}
              with Level-H error correction for instant scanning.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={generating || exportingAll}
              onClick={downloadAllPdf}
              className="px-5 py-3.5 rounded-2xl bg-gradient-to-r from-[#FFE033] via-[#FAB20A] to-[#E5830F] text-[#240701] font-black text-sm flex items-center gap-2 shadow-lg active:scale-95 disabled:opacity-55 transition"
            >
              {exportingAll ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              Download All PDF (5 Stickers)
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-5 py-3.5 rounded-2xl bg-[#240701] border-2 border-[#FAB20A]/75 text-[#FDD90C] font-extrabold text-sm flex items-center gap-2 hover:bg-[#FAB20A]/15 transition"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
          </div>
        </div>

        {/* Colorful High-Contrast QR Theme Radio Buttons */}
        <div className="pt-4 border-t border-[#7E2107] space-y-2.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#FAE383] flex items-center gap-1.5">
            <Palette className="w-4 h-4 text-[#F632AB]" />
            Sticker &amp; QR Color Theme (All High-Contrast Scannable)
          </p>
          <div role="radiogroup" className="flex flex-wrap gap-2.5">
            {QR_THEMES.map((t) => {
              const checked = themeKey === t.key;
              return (
                <label
                  key={t.key}
                  className={`cursor-pointer inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-2 text-sm font-extrabold transition select-none ${
                    checked
                      ? "bg-[#FAB20A]/20 border-[#FDD90C] text-[#FDD90C]"
                      : "bg-[#240701] border-[#7E2107] text-[#FDF0C2]/80 hover:border-[#FAB20A]/60"
                  }`}
                >
                  <input
                    type="radio"
                    name="qr-theme-radio"
                    value={t.key}
                    checked={checked}
                    onChange={() => setThemeKey(t.key)}
                    className="sr-only"
                  />
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      checked ? "border-[#FDD90C]" : "border-[#FDF0C2]/45"
                    }`}
                  >
                    {checked && (
                      <span className="w-2 h-2 rounded-full bg-[#FDD90C]" />
                    )}
                  </span>
                  <span
                    className={`w-4 h-4 rounded-full bg-gradient-to-tr ${t.swatch} border border-white/30 shrink-0`}
                  />
                  <span>{t.label}</span>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sticker Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 print:grid-cols-2 print:gap-4">
        {TABLES.map((table) => {
          const targetUrl = `${cleanBase}/order?table=${table.id}`;
          const imgSrc = stickerDataUrls[table.id];

          return (
            <div
              key={table.id}
              className="rounded-3xl bg-[#320C03] border-2 border-[#FAB20A]/50 p-4 flex flex-col items-center gap-3.5 shadow-xl print:border-0 print:bg-white print:p-0 print:shadow-none print:break-inside-avoid"
            >
              {/* Sticker Preview (105:148 ratio) */}
              <div className="w-full aspect-[105/148] rounded-2xl overflow-hidden bg-[#180400] border border-[#FAB20A]/40 flex items-center justify-center shadow-lg print:w-[105mm] print:h-[148mm] print:rounded-none print:border-0">
                {imgSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imgSrc}
                    alt={`${table.label} QR Sticker`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-[#FAB20A]">
                    <Loader2 className="w-7 h-7 animate-spin" />
                    <span className="text-xs font-bold">Rendering Sticker...</span>
                  </div>
                )}
              </div>

              <div className="w-full text-center space-y-0.5 print:hidden">
                <p className="text-sm font-black text-[#FDD90C]">{table.sub}</p>
                <p className="text-[11px] font-mono text-[#FDF0C2]/65 truncate">
                  {targetUrl}
                </p>
              </div>

              {/* Action Buttons: PDF Sticker, PNG, Test */}
              <div className="w-full space-y-2 print:hidden">
                <button
                  type="button"
                  disabled={!imgSrc}
                  onClick={() => downloadSinglePdf(table.id, table.fileTag)}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FFE033] via-[#FAB20A] to-[#E5830F] text-[#240701] font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow active:scale-95 disabled:opacity-50 transition"
                >
                  <FileDown className="w-4 h-4" />
                  Download PDF Sticker
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!imgSrc}
                    onClick={() => downloadPng(table.id, table.fileTag)}
                    className="py-2.5 rounded-xl bg-[#240701] border border-[#FAB20A]/65 text-xs font-extrabold text-[#FAB20A] flex items-center justify-center gap-1.5 hover:bg-[#FAB20A]/15 disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PNG
                  </button>
                  <a
                    href={targetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 rounded-xl bg-[#240701] border border-[#F632AB]/65 text-xs font-extrabold text-[#FF9BD9] flex items-center justify-center gap-1.5 hover:bg-[#F632AB]/15"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Test
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
