// HUD and screens: compass ribbon, speed/altitude tapes, artificial horizon,
// throttle/fuel/hull bars, minimap, mission card, warnings, menu and debrief.
// Everything a pilot reads at a glance — altitude, speed, heading up front.

import { PALETTE, CONTROLS, AIRCRAFT } from "./config.js";
import { ISLANDS, RUNWAY, RINGS, BEACON } from "./world.js";
import { headingDeg, currentTarget } from "./physics.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(10,24,40,${alpha})`;
  ctx.strokeStyle = "rgba(160,205,240,0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
}
function text(ctx, str, x, y, size, colour = "#eaf4fd", align = "left", weight = "bold") {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

// Compass ribbon across the top: N/E/S/W scrolling with the nose.
function drawCompass(ctx, w, f) {
  const cw = 430, x = w / 2 - cw / 2, y = 14;
  panel(ctx, x, y, cw, 46);
  const hdg = headingDeg(f);
  const names = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, cw - 8, 38, 9); ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const px = w / 2 + (d - (hdg - Math.round(hdg / 5) * 5)) * 3.4;
    const major = deg % 45 === 0;
    ctx.strokeStyle = major ? PALETTE.hudAmber : "rgba(200,225,245,0.7)";
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, y + 30); ctx.lineTo(px, y + (major ? 18 : 24)); ctx.stroke();
    if (names[deg]) text(ctx, names[deg], px, y + 16, 15,
      deg === 0 ? PALETTE.hudAmber : "#eaf4fd", "center");
    else if (deg % 30 === 0) text(ctx, String(deg / 10).padStart(2, "0"), px, y + 16, 12, "#9fc3e2", "center");
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, y + 46); ctx.lineTo(w / 2 + 8, y + 46); ctx.lineTo(w / 2, y + 56);
  ctx.closePath(); ctx.fill();
  text(ctx, `HDG ${String(Math.round(hdg)).padStart(3, "0")}°`, w / 2, y + 78, 17, PALETTE.hudGreen, "center");
}

// Vertical tape: speed on the left, altitude on the right, bug at centre.
function drawTape(ctx, x, y, hgt, value, step, label, unit, dangerBelow) {
  panel(ctx, x, y, 86, hgt);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, 80, hgt - 6, 9); ctx.clip();
  const mid = y + hgt / 2;
  for (let k = -6; k <= 6; k++) {
    const v = Math.round(value / step) * step + k * step;
    if (v < 0) continue;
    const py = mid - (v - value) * (hgt / (step * 7));
    ctx.strokeStyle = "rgba(200,225,245,0.65)"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + 52, py); ctx.lineTo(x + 80, py); ctx.stroke();
    text(ctx, String(v), x + 48, py + 5, 14, "#cfe3f5", "right");
  }
  if (dangerBelow !== undefined) {
    const py = mid - (dangerBelow - value) * (hgt / (step * 7));
    ctx.fillStyle = "rgba(255,70,70,0.35)";
    ctx.fillRect(x + 4, clamp(py, y + 4, y + hgt - 4), 78, y + hgt - clamp(py, y + 4, y + hgt - 4) - 4);
  }
  ctx.restore();
  ctx.fillStyle = value < (dangerBelow ?? -1) ? PALETTE.hudRed : PALETTE.ember;
  ctx.beginPath();
  ctx.roundRect(x + 6, mid - 19, 74, 38, 8); ctx.fill();
  text(ctx, String(Math.round(value)), x + 43, mid + 8, 24, "#ffffff", "center");
  text(ctx, label, x + 43, y - 8, 14, "#cfe3f5", "center");
  text(ctx, unit, x + 43, y + hgt + 20, 12, "#9fc3e2", "center");
}

function drawHorizon(ctx, x, y, r, f) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-f.bank);
  const dip = f.pitch * r * 1.5;
  ctx.fillStyle = "#3d8fd1"; ctx.fillRect(-r * 1.6, -r * 1.6 + dip, r * 3.2, r * 1.6);
  ctx.fillStyle = "#8a6a42"; ctx.fillRect(-r * 1.6, dip, r * 3.2, r * 1.6);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, dip); ctx.lineTo(r * 1.6, dip); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 1.6;
  for (const p of [-30, -15, 15, 30]) {
    const py = dip - p * r / 45, len = p % 30 === 0 ? r * 0.5 : r * 0.3;
    ctx.beginPath(); ctx.moveTo(-len, py); ctx.lineTo(len, py); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "#cfe3f5"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = PALETTE.hudAmber; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x, y + r * 0.14);
  ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.62, y);
  ctx.stroke();
}

function drawBar(ctx, x, y, w, label, frac, colour, valueText) {
  text(ctx, label, x, y + 13, 13, "#cfe3f5");
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.roundRect(x + 52, y, w, 15, 7); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 52, y, Math.max(0, w * clamp(frac, 0, 1)), 15, 7); ctx.fill();
  text(ctx, valueText, x + 60 + w, y + 13, 13, "#eaf4fd");
}

// Minimap of the Shattered Isles with strip, rings, beacon and your arrow.
function drawMinimap(ctx, x, y, size, f) {
  panel(ctx, x, y, size, size, 0.55);
  const world = 6200;
  const mx = (wx) => x + size / 2 + (wx / world) * size;
  const mz = (wz) => y + size / 2 - ((wz - 700) / world) * size;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 10); ctx.clip();
  ctx.fillStyle = "rgba(24,80,120,0.8)";
  ctx.fillRect(x, y, size, size);
  for (const isle of ISLANDS) {
    ctx.fillStyle = "#4c8a4a";
    ctx.beginPath();
    ctx.ellipse(mx(isle.x), mz(isle.z), isle.r / world * size, isle.r / world * size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7fae5e";
    ctx.beginPath();
    ctx.ellipse(mx(isle.x), mz(isle.z), isle.r * 0.55 / world * size, isle.r * 0.55 / world * size, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#fdf6e3"; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mx(RUNWAY.x), mz(RUNWAY.zNear));
  ctx.lineTo(mx(RUNWAY.x), mz(RUNWAY.zFar));
  ctx.stroke();
  RINGS.forEach((r, i) => {
    ctx.strokeStyle = i === f.ring ? "#ff7a1a" : "rgba(255,200,120,0.7)";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(mx(r.x), mz(r.z), 6, 0, Math.PI * 2); ctx.stroke();
  });
  ctx.fillStyle = "#ffc857";
  ctx.beginPath(); ctx.arc(mx(BEACON.x), mz(BEACON.z), 5, 0, Math.PI * 2); ctx.fill();
  // The Emberwing, pointing where her nose points.
  ctx.save();
  ctx.translate(mx(f.x), mz(f.z));
  ctx.rotate(f.heading);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = PALETTE.ember; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, "SHATTERED ISLES", x + size / 2, y + size + 18, 11, "#9fc3e2", "center");
}

export function drawHud(ctx, w, h, f, cam, cockpit) {
  drawCompass(ctx, w, f);
  drawTape(ctx, 22, h * 0.3, h * 0.36, f.speed, 20, "SPEED", "knots",
    AIRCRAFT.stallSpeed - (f.flaps ? AIRCRAFT.flapLift : 0));
  drawTape(ctx, w - 108, h * 0.3, h * 0.36, f.alt, 100, "ALTITUDE", "feet");
  // Vertical speed readout under the alt tape.
  const vs = Math.round(f.vspeed * 10);
  if (!cockpit) text(ctx, `V/S ${vs >= 0 ? "+" : ""}${vs} fpm`, w - 65, h * 0.3 + h * 0.36 + 44, 14,
    Math.abs(vs) > 900 ? PALETTE.hudAmber : PALETTE.hudGreen, "center");

  // Mission card, top-left.
  panel(ctx, 22, 16, 308, 104);
  text(ctx, f.mission.title.toUpperCase(), 38, 44, 17, PALETTE.hudAmber);
  const goalText = f.mission.goal === "rings" ? `Rings ${f.ring} / ${RINGS.length}`
    : f.mission.goal === "cargo" ? (f.cargo ? "Crate aboard — press B over the beacon" : "Crate away!")
    : `Gear ${f.gear ? "DOWN" : "UP"} · Flaps ${f.flaps ? "SET" : "UP"} · land < 95 kt`;
  text(ctx, goalText, 38, 70, 15, "#eaf4fd");
  const mm = String(Math.floor(f.time / 60)), ss = String(Math.floor(f.time % 60)).padStart(2, "0");
  text(ctx, `TIME ${mm}:${ss}   SCORE ${f.score}`, 38, 96, 15, PALETTE.hudGreen);

  // Artificial horizon + engine bars, bottom-left (cockpit gauges cover this).
  const hy = h - 96;
  if (!cockpit) {
  panel(ctx, 14, hy - 78, 404, 156, 0.5);
  drawHorizon(ctx, 96, hy, 62, f);
  drawBar(ctx, 176, hy - 52, 130, "THR", f.throttle, PALETTE.hudAmber, `${Math.round(f.throttle * 100)}%`);
  drawBar(ctx, 176, hy - 24, 130, "FUEL", f.fuel / 100,
    f.fuel < 18 ? PALETTE.hudRed : PALETTE.hudGreen, `${Math.round(f.fuel)}%`);
  drawBar(ctx, 176, hy + 4, 130, "HULL", f.hull / 100,
    f.hull < 40 ? PALETTE.hudRed : "#7db8e8", `${Math.round(f.hull)}%`);
  text(ctx, `GEAR ${f.gear ? "▼ DOWN" : "▲ UP"}   FLAPS ${f.flaps ? "SET" : "UP"}   CAM CHASE`,
    176, hy + 52, 13, "#cfe3f5");
  }
  if (!cockpit) drawMinimap(ctx, w - 188, h - 200, 164, f);

  // Centre reticle + flight-path marker.
  const cx = w / 2, cy = h * 0.44;
  ctx.strokeStyle = "rgba(125,255,176,0.9)"; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 20, cy);
  ctx.moveTo(cx + 20, cy); ctx.lineTo(cx + 34, cy);
  ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 20);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudGreen;
  ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, Math.PI * 2); ctx.fill();

  // Target diamond with range, clamped to the screen edge when behind you.
  const t = currentTarget(f);
  const dist = Math.hypot(t.x - f.x, t.z - f.z);
  let p = cam.project(t.x, t.alt, t.z);
  if (!p || p.x < -80 || p.x > w + 80 || p.y < -80 || p.y > h + 80) {
    const bearing = Math.atan2(t.x - f.x, t.z - f.z) - f.heading;
    const ex = cx + Math.sin(bearing) * w * 0.36;
    const ey = cy - Math.cos(bearing) * h * 0.3;
    p = { x: clamp(ex, 140, w - 140), y: clamp(ey, 120, h - 160) };
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = PALETTE.hudAmber; ctx.lineWidth = 3;
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.restore();
  text(ctx, `${t.label} · ${Math.round(dist)} m`, p.x, p.y + 36, 15, PALETTE.hudAmber, "center");

  // Warnings, loud and unambiguous.
  const warnings = [];
  if (f.stall && f.state === "flying") warnings.push(["STALL — NOSE DOWN, POWER UP", PALETTE.hudRed]);
  if (f.fuel < 18 && f.fuel > 0) warnings.push(["LOW FUEL", PALETTE.hudAmber]);
  if (f.fuel <= 0) warnings.push(["ENGINE OUT — GLIDING", PALETTE.hudRed]);
  if (f.mission.goal === "landing" && !f.gear && f.alt < 190 && f.state === "flying")
    warnings.push(["GEAR UP — PRESS G", PALETTE.hudAmber]);
  warnings.forEach(([msg, colour], i) => {
    if (Math.floor(f.time * 2.4) % 2 === 0 || colour !== PALETTE.hudRed) {
      panel(ctx, w / 2 - 215, 118 + i * 44, 430, 38, 0.72);
      text(ctx, `⚠ ${msg}`, w / 2, 143 + i * 44, 18, colour, "center");
    }
  });

  if (f.messageT > 0 && f.message) {
    ctx.globalAlpha = clamp(f.messageT, 0, 1);
    text(ctx, f.message, w / 2, h * 0.24, 27, "#ffffff", "center");
    ctx.globalAlpha = 1;
  }
  text(ctx, "Mouse steer · W/S throttle · Shift boost · Space brake · G gear · F flaps · B drop · C camera · P pause · R restart",
    w / 2, h - 14, 13, "rgba(220,238,252,0.85)", "center", "normal");
}

// Title / mission-select screen over the live dawn scene.
export function drawMenu(ctx, w, h, missions, selected) {
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "rgba(8,20,38,0.42)");
  shade.addColorStop(0.55, "rgba(8,20,38,0.12)");
  shade.addColorStop(1, "rgba(8,20,38,0.55)");
  ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);

  text(ctx, "EMBERWING COURIER", w / 2, h * 0.16, 64, "#ffffff", "center");
  text(ctx, "Dawn patrol over the Shattered Isles", w / 2, h * 0.16 + 40, 24, PALETTE.hudAmber, "center", "normal");
  text(ctx, "One little ember-orange aeroplane. Three sorties. Mind the fuel, the stall, and the islands.",
    w / 2, h * 0.16 + 72, 16, "#dceefc", "center", "normal");

  const cardW = Math.min(330, w * 0.29), cardH = 148, gap = 22;
  const totalW = cardW * 3 + gap * 2;
  missions.forEach((m, i) => {
    const x = w / 2 - totalW / 2 + i * (cardW + gap), y = h * 0.42;
    const active = i === selected;
    ctx.fillStyle = active ? "rgba(232,100,30,0.88)" : "rgba(10,24,40,0.72)";
    ctx.strokeStyle = active ? "#ffd76a" : "rgba(160,205,240,0.6)";
    ctx.lineWidth = active ? 3.4 : 1.6;
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 16); ctx.fill(); ctx.stroke();
    text(ctx, m.title, x + 20, y + 40, 21, "#ffffff");
    wrapText(ctx, m.brief, x + 20, y + 72, cardW - 40, 16, "#eaf4fd");
    text(ctx, `Par ${m.par}s · press ${m.key}`, x + 20, y + cardH - 18, 14,
      active ? "#fff3c4" : "#9fc3e2");
  });

  const cy = h * 0.42 + cardH + 46;
  text(ctx, "Press 1, 2 or 3 — or click a sortie — to take off.  Enter flies the highlighted one.",
    w / 2, cy, 18, "#ffffff", "center");
  const colW = 300;
  CONTROLS.forEach(([k, v], i) => {
    const col = Math.floor(i / 6), row = i % 6;
    const x = w / 2 - colW + col * colW;
    text(ctx, k, x, cy + 38 + row * 24, 14, PALETTE.hudAmber, "right");
    text(ctx, v, x + 14, cy + 38 + row * 24, 14, "#dceefc", "left", "normal");
  });
}

function wrapText(ctx, str, x, y, maxW, size, colour) {
  ctx.font = `normal ${size}px system-ui, sans-serif`;
  const words = str.split(" ");
  let line = "", ly = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), x, ly, size, colour, "left", "normal");
      line = ""; ly += size + 6;
    }
    line += word + " ";
  }
  if (line.trim()) text(ctx, line.trim(), x, ly, size, colour, "left", "normal");
}

// Debrief after a win or a crash: grade, score breakdown, next sortie.
export function drawDebrief(ctx, w, h, f) {
  ctx.fillStyle = f.state === "won" ? "rgba(10,40,26,0.45)" : "rgba(46,12,8,0.5)";
  ctx.fillRect(0, 0, w, h);
  const bw = 620, bh = 330, x = w / 2 - bw / 2, y = h / 2 - bh / 2;
  panel(ctx, x, y, bw, bh, 0.88);
  const won = f.state === "won";
  text(ctx, won ? "★ SORTIE COMPLETE ★" : "✖ THE ISLES CLAIM ANOTHER", w / 2, y + 62, 34,
    won ? PALETTE.hudGreen : PALETTE.hudRed, "center");
  text(ctx, f.mission.title, w / 2, y + 98, 19, PALETTE.hudAmber, "center");
  wrapTextCentered(ctx, f.grade, w / 2, y + 136, bw - 90, 18);
  const mm = String(Math.floor(f.time / 60)), ss = String(Math.floor(f.time % 60)).padStart(2, "0");
  const rows = [
    ["Time", `${mm}:${ss}  (par ${f.mission.par}s)`],
    ["Fuel remaining", `${Math.round(f.fuel)}%`],
    ["Hull", `${Math.round(f.hull)}%`],
    ["Score", String(f.score)],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, w / 2 - 190, y + 196 + i * 30, 17, "#cfe3f5", "left", "normal");
    text(ctx, v, w / 2 + 190, y + 196 + i * 30, 17, "#ffffff", "right");
  });
  text(ctx, "R — fly it again      1 / 2 / 3 — another sortie      Esc — title",
    w / 2, y + bh - 22, 15, "#9fc3e2", "center");
}

function wrapTextCentered(ctx, str, cx, y, maxW, size) {
  ctx.font = `normal ${size}px system-ui, sans-serif`;
  const words = str.split(" ");
  let line = "", ly = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), cx, ly, size, "#eaf4fd", "center", "normal");
      line = ""; ly += size + 7;
    }
    line += word + " ";
  }
  if (line.trim()) text(ctx, line.trim(), cx, ly, size, "#eaf4fd", "center", "normal");
}

export function drawPaused(ctx, w, h) {
  ctx.fillStyle = "rgba(8,20,38,0.55)";
  ctx.fillRect(0, 0, w, h);
  text(ctx, "⏸ PAUSED", w / 2, h / 2 - 10, 44, "#ffffff", "center");
  text(ctx, "P to resume · R to restart · Esc for title", w / 2, h / 2 + 34, 17, "#dceefc", "center", "normal");
}
