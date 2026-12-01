"use client";

import { useState } from "react";
import { EVENT } from "@/lib/event";

interface PassData {
  name: string;
  passId: string;
  members: number;
  zone: string;
  gate: string;
  color: string;
}

function loadImg(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Draws a share-ready pass image (1080x1700) entirely in the browser, so no server rendering is needed.
async function renderPassPng(qr: string, d: PassData): Promise<Blob> {
  const W = 1080, H = 1640;
  const LOGO_SRC = ["/brand/yuva-sanskruti-trust.png", "/brand/sanskrutidham-logo.png", "/brand/vedant-group.png", "/brand/avadh-elevators.png"];
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  await document.fonts.ready;
  const cs = getComputedStyle(document.body);
  const body = cs.getPropertyValue("--font-body") || cs.fontFamily;
  const heading = cs.getPropertyValue("--font-heading") || body;
  const INK = "#1C2B2E", MUTED = "#5E6B6D", LINE = "#E3DED3", TEAL = "#0D3B42";
  const [title, qrImg, ...logos] = await Promise.all([loadImg("/brand/title-lockup-white.png"), loadImg(qr), ...LOGO_SRC.map(loadImg)]);

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);

  // Header
  ctx.fillStyle = TEAL;
  ctx.fillRect(0, 0, W, 520);
  ctx.drawImage(title, (W - 620) / 2, 50, 620, 315);
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `500 38px ${body}`;
  ctx.fillText("ગુરુવાર, ૧૭ ડિસેમ્બર ૨૦૨૬", W / 2, 420);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = `400 30px ${body}`;
  ctx.fillText(`${EVENT.timeGu} · ${EVENT.venueGu}`, W / 2, 470);

  // Name + members
  ctx.textAlign = "left";
  ctx.fillStyle = MUTED;
  ctx.font = `400 28px ${body}`;
  ctx.fillText("Entry Pass", 80, 600);
  ctx.fillStyle = INK;
  ctx.font = `600 60px ${heading}`;
  let name = d.name;
  while (ctx.measureText(name).width > 760 && name.length > 3) name = name.slice(0, -2) + "…";
  ctx.fillText(name, 80, 670);
  ctx.textAlign = "right";
  ctx.font = `600 76px ${heading}`;
  ctx.fillText(String(d.members), W - 80, 665);
  ctx.fillStyle = MUTED;
  ctx.font = `400 28px ${body}`;
  ctx.fillText("વ્યક્તિ", W - 80, 705);

  // QR
  ctx.drawImage(qrImg, (W - 520) / 2, 740, 520, 520);
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = `500 40px ui-monospace, Menlo, monospace`;
  ctx.fillText(d.passId.split("").join(" "), W / 2, 1310);

  // Zone / gate
  ctx.fillStyle = LINE;
  ctx.fillRect(80, 1350, W - 160, 2);
  ctx.fillRect(80, 1500, W - 160, 2);
  ctx.fillRect(W / 2, 1350, 2, 150);
  ctx.fillStyle = MUTED;
  ctx.font = `400 28px ${body}`;
  ctx.fillText("Zone", W / 4 + 40, 1405);
  ctx.fillText("Entry Gate", (W * 3) / 4 - 40, 1405);
  ctx.fillStyle = INK;
  ctx.font = `600 46px ${body}`;
  const zoneW = ctx.measureText(d.zone).width;
  ctx.fillText(d.zone, W / 4 + 40 + 18, 1465);
  ctx.fillStyle = d.color;
  ctx.fillRect(W / 4 + 40 - zoneW / 2 - 18, 1440, 22, 22);
  ctx.fillStyle = INK;
  ctx.fillText(d.gate || "—", (W * 3) / 4 - 40, 1465);

  // Footer: all four organiser logos, balanced by aspect ratio
  const heights = [76, 62, 64, 62];
  const widths = logos.map((img, i) => (img.naturalWidth / img.naturalHeight) * heights[i]);
  const gap = 56;
  let x = (W - (widths.reduce((s, w) => s + w, 0) + gap * (logos.length - 1))) / 2;
  logos.forEach((img, i) => {
    ctx.drawImage(img, x, 1555 - heights[i] / 2, widths[i], heights[i]);
    x += widths[i] + gap;
  });

  return new Promise((resolve) => c.toBlob((b) => resolve(b!), "image/png"));
}

export function PassActions({ qr, data }: { qr: string; data: PassData }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const fileName = `${data.passId}-sambandho-no-setu.png`;

  async function download() {
    setBusy(true);
    setMsg("");
    try {
      const blob = await renderPassPng(qr, data);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      setMsg("Image બની શકી નથી. કૃપા કરીને આ Pass નો screenshot લઈ લો.");
    }
    setBusy(false);
  }

  async function share() {
    const text = `${EVENT.nameGu} – ${EVENT.dateEn}, ${EVENT.timeEn}\n${EVENT.venueEn}\nMy pass ${data.passId} (${data.members} ${data.members === 1 ? "person" : "people"}, ${data.zone}): ${location.href.split("?")[0]}`;
    try {
      const blob = await renderPassPng(qr, data);
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
    } catch {
      /* fall through to WhatsApp link */
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  const btn = "btn-press flex min-h-12 items-center justify-center rounded-md px-4 py-3 font-semibold transition disabled:opacity-60";
  return (
    <div className="no-print mt-5 grid grid-cols-2 gap-3">
      <button onClick={download} disabled={busy} className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>
        {busy ? "તૈયાર થાય છે…" : "Pass Download કરો"}
      </button>
      <button onClick={share} className={`${btn} border border-line bg-white text-ink hover:border-muted`}>
        WhatsApp પર મોકલો
      </button>
      <button onClick={() => window.print()} className={`${btn} col-span-2 text-muted hover:text-ink`}>
        Print કરો
      </button>
      {msg && <p className="col-span-2 text-center text-sm text-sindoor">{msg}</p>}
    </div>
  );
}
