// Scene renderer: dawn sky, projected heightfield isles, sea, runway,
// sky-rings, beacon and billboard scenery — all canvas 2D, no assets.
// A simple pinhole camera sits behind/above the Emberwing (or at her nose
// in cockpit view) and every world point is projected through it.

import { PALETTE } from "./config.js";
import { RINGS, BEACON, RUNWAY, terrainHeight } from "./world.js";
import { drawChasePlane, drawCockpit } from "./plane.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(c1, c2, t) {
  const a = hexRgb(c1), b = hexRgb(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(",")})`;
}

// Camera + projector for one frame. Heading/pitch/bank tilt the whole world.
export function makeCamera(w, h, f, cockpit) {
  const back = cockpit ? 0 : 58, up = cockpit ? 6 : 30;
  const camX = f.x - Math.sin(f.heading) * back;
  const camZ = f.z - Math.cos(f.heading) * back;
  const camY = f.alt + up;
  const focal = h * 1.02;
  const horizon = h * 0.46 + f.pitch * h * 0.34;
  const sinH = Math.sin(f.heading), cosH = Math.cos(f.heading);
  const cosB = Math.cos(f.bank * 0.55), sinB = Math.sin(f.bank * 0.55);

  function project(x, y, z) {
    const dx = x - camX, dz = z - camZ;
    const depth = dx * sinH + dz * cosH;
    if (depth < 8) return null;
    const right = dx * cosH - dz * sinH;
    let sx = w / 2 + (right / depth) * focal;
    let sy = horizon + ((camY - y) / depth) * focal;
    // Roll the world opposite the bank so the horizon tilts as you turn.
    const ox = sx - w / 2, oy = sy - horizon;
    sx = w / 2 + ox * cosB - oy * sinB;
    sy = horizon + ox * sinB + oy * cosB;
    return { x: sx, y: sy, depth, scale: focal / depth };
  }
  return { project, horizon, camX, camZ, camY, focal };
}

function drawSky(ctx, w, h, cam, f) {
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(h, cam.horizon + 220));
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.42, PALETTE.skyMid);
  sky.addColorStop(0.72, "#cfe4f2");
  sky.addColorStop(1, PALETTE.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // Sea base under the horizon so the frame never shows void.
  const sea = ctx.createLinearGradient(0, cam.horizon, 0, h);
  sea.addColorStop(0, "#7fb6cf"); sea.addColorStop(0.25, PALETTE.seaShallow);
  sea.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(0, cam.horizon, w, h - cam.horizon);
  // Dawn sun low in the east (+x), with a warm halo.
  const sun = cam.project(f.x + 5200, 640, f.z + 900);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 340);
    glow.addColorStop(0, "rgba(255,243,196,0.95)");
    glow.addColorStop(0.18, "rgba(255,214,140,0.55)");
    glow.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - 340, sun.y - 340, 680, 680);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, Math.PI * 2); ctx.fill();
  }
  // A few dawn birds, because the isles are alive.
  ctx.strokeStyle = "rgba(16,35,58,0.65)"; ctx.lineWidth = 2; ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const bx = ((i * 173 + f.time * 14) % (w + 160)) - 80;
    const by = 90 + (i % 3) * 34 + Math.sin(f.time * 2 + i) * 5;
    const flap = Math.sin(f.time * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
}

function terrainColour(hgt, slope, checker) {
  let c;
  if (hgt < 1) c = mix(PALETTE.seaDeep, PALETTE.seaShallow, clamp((hgt + 26) / 27, 0, 1));
  else if (hgt < 9) c = PALETTE.sand;
  else if (hgt < 55) c = mix(PALETTE.grass, "#8fbf57", checker);
  else if (hgt < 120) c = mix(PALETTE.forest, PALETTE.grass, checker * 0.6);
  else if (hgt < 185) c = mix(PALETTE.rock, "#6f6152", checker);
  else c = mix("#cfd8e2", PALETTE.snow, checker);
  if (slope > 0.55 && hgt > 8) c = mix("#7d6c58", "#5d5042", checker);
  return c;
}

// Heightfield mesh in camera-local rings: dense near, sparse at the horizon.
function drawTerrain(ctx, w, h, cam, f) {
  const rows = [];
  for (let i = 0; i < 26; i++) rows.push(36 * Math.pow(1.24, i)); // to ~4600
  const cols = 30;
  const sinH = Math.sin(f.heading), cosH = Math.cos(f.heading);
  const grid = rows.map((depth) => {
    const half = depth * 1.25 + 60;
    const row = [];
    for (let j = 0; j <= cols; j++) {
      const lat = -half + (2 * half * j) / cols;
      const x = cam.camX + sinH * depth + cosH * lat;
      const z = cam.camZ + cosH * depth - sinH * lat;
      const y = Math.max(terrainHeight(x, z), 0);
      row.push({ x, z, y, p: cam.project(x, y, z) });
    }
    return row;
  });
  for (let i = rows.length - 2; i >= 0; i--) {
    for (let j = 0; j < cols; j++) {
      const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j + 1], d = grid[i + 1][j];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const avgH = (a.y + b.y + c.y + d.y) / 4;
      const slope = Math.abs(a.y - c.y) / Math.max(20, rows[i + 1] - rows[i]);
      const checker = ((Math.floor(a.x / 72) + Math.floor(a.z / 72)) & 1) ? 0.62 : 0.3;
      const fog = clamp(rows[i] / 4300, 0, 0.82);
      ctx.fillStyle = mix(terrainColour(avgH, slope, checker).startsWith("#")
        ? terrainColour(avgH, slope, checker) : rgbToHex(terrainColour(avgH, slope, checker)),
        "#d9e6ef", fog);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.2; ctx.stroke(); // seal quad seams
      // Sun glints on near water.
      if (avgH <= 0.5 && rows[i] < 900 && ((i * 7 + j * 13) % 11 === 0)) {
        ctx.strokeStyle = "rgba(255,240,200,0.5)"; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(a.p.x + 4, (a.p.y + d.p.y) / 2);
        ctx.lineTo(b.p.x - 4, (b.p.y + c.p.y) / 2);
        ctx.stroke();
      }
    }
  }
}
function rgbToHex(rgb) {
  const m = rgb.match(/\d+/g).map(Number);
  return "#" + m.map((v) => v.toString(16).padStart(2, "0")).join("");
}

function poly(ctx, pts, fill, stroke) {
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

// Runway 36: asphalt, threshold bars, centreline dashes, edge lights, numbers.
function drawRunway(ctx, cam, f) {
  const { x, zNear, zFar, halfWidth, elevation } = RUNWAY;
  const P = (px, pz, py = elevation + 1) => cam.project(px, py, pz);
  poly(ctx, [P(x - halfWidth - 7, zNear - 14), P(x + halfWidth + 7, zNear - 14),
    P(x + halfWidth + 7, zFar + 14), P(x - halfWidth - 7, zFar + 14)], "#6d7a52");
  poly(ctx, [P(x - halfWidth, zNear), P(x + halfWidth, zNear),
    P(x + halfWidth, zFar), P(x - halfWidth, zFar)], "#333a44", "#f2ead2");
  // Threshold piano keys + touchdown zone.
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const kx = x + i * 6.4;
    poly(ctx, [P(kx - 2, zNear + 8), P(kx + 2, zNear + 8),
      P(kx + 2, zNear + 52), P(kx - 2, zNear + 52)], "#fdf6e3");
  }
  for (let z = zNear + 90; z < zFar - 40; z += 64)
    poly(ctx, [P(x - 1.6, z), P(x + 1.6, z), P(x + 1.6, z + 34), P(x - 1.6, z + 34)], "#fdf6e3");
  // PAPI lights beside the threshold: two white, two red = on glidepath.
  for (let i = 0; i < 4; i++) {
    const p = P(x - halfWidth - 16 - i * 7, zNear + 96, elevation + 5);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? "#ffffff" : "#ff4444";
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.scale * 3.2), 0, Math.PI * 2); ctx.fill();
  }
  // Edge lights marching up the strip.
  for (let z = zNear; z <= zFar; z += 58) {
    for (const side of [-1, 1]) {
      const p = P(x + side * (halfWidth + 4), z, elevation + 3);
      if (!p) continue;
      ctx.fillStyle = "#ffd76a";
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 2.4), 0, Math.PI * 2); ctx.fill();
    }
  }
  const num = P(x, zNear + 86);
  if (num && num.depth < 1500) {
    ctx.fillStyle = "rgba(253,246,227,0.95)";
    ctx.font = `bold ${Math.max(9, num.scale * 30)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("36", num.x, num.y);
  }
}

// Sky-rings: the next hoop burns ember, later hoops glow faint, done ones fade.
function drawRings(ctx, cam, f) {
  RINGS.forEach((r, i) => {
    const c = cam.project(r.x, r.alt, r.z);
    if (!c) return;
    const radius = r.r * c.scale;
    if (radius < 3) return;
    const next = i === f.ring && f.mission.goal === "rings";
    const done = i < f.ring;
    const pulse = next ? 1 + Math.sin(f.time * 5) * 0.05 : 1;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(1, 0.94);
    ctx.lineWidth = Math.max(2.5, radius * 0.09);
    ctx.strokeStyle = done ? "rgba(125,255,176,0.35)"
      : next ? "#ff7a1a" : "rgba(255,183,92,0.55)";
    ctx.shadowColor = next ? "#ff7a1a" : "transparent";
    ctx.shadowBlur = next ? 26 : 0;
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = next ? "rgba(255,240,200,0.95)" : "rgba(255,240,200,0.4)";
    ctx.lineWidth = Math.max(1.2, radius * 0.03);
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse * 0.9, 0, Math.PI * 2); ctx.stroke();
    // Chevrons on the next hoop point the way through.
    if (next) {
      ctx.fillStyle = "#ff7a1a";
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + f.time * 0.8;
        const px = Math.cos(a) * radius * 1.14, py = Math.sin(a) * radius * 1.14;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(a + 2.5) * radius * 0.16, py + Math.sin(a + 2.5) * radius * 0.16);
        ctx.lineTo(px + Math.cos(a - 2.5) * radius * 0.16, py + Math.sin(a - 2.5) * radius * 0.16);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  });
}

// Lantern beacon: a ring on the ground and a pillar of light to aim the drop.
function drawBeacon(ctx, cam, f) {
  const ground = Math.max(terrainHeight(BEACON.x, BEACON.z), 0);
  const c = cam.project(BEACON.x, ground + 2, BEACON.z);
  if (!c) return;
  const top = cam.project(BEACON.x, ground + 330, BEACON.z);
  if (top) {
    const beam = ctx.createLinearGradient(c.x, c.y, top.x, top.y);
    beam.addColorStop(0, "rgba(255,200,80,0.5)");
    beam.addColorStop(1, "rgba(255,200,80,0)");
    ctx.fillStyle = beam;
    const bw = Math.max(3, c.scale * 16);
    ctx.beginPath();
    ctx.moveTo(c.x - bw, c.y); ctx.lineTo(c.x + bw, c.y);
    ctx.lineTo(top.x + bw * 0.4, top.y); ctx.lineTo(top.x - bw * 0.4, top.y);
    ctx.closePath(); ctx.fill();
  }
  const r = BEACON.r * c.scale;
  ctx.strokeStyle = "#ffc857"; ctx.lineWidth = Math.max(2, r * 0.05);
  ctx.setLineDash([14, 9]); ctx.lineDashOffset = -f.time * 40;
  ctx.beginPath(); ctx.ellipse(c.x, c.y, r, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(3, c.scale * 7), 0, Math.PI * 2); ctx.fill();
}

function billboard(ctx, cam, item, f) {
  const p = cam.project(item.x, item.base, item.z);
  if (!p || p.depth > 5200) return;
  const s = p.scale;
  const size = item.size * s;
  if (size < 2) return;
  if (item.kind === "cloud") {
    ctx.fillStyle = "rgba(255,250,240,0.66)";
    for (const [ox, oy, r] of [[-0.42, 0.05, 0.34], [0, -0.12, 0.46], [0.44, 0.06, 0.36], [0.12, 0.14, 0.4]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * size, p.y + oy * size * 0.55, r * size, r * size * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,205,150,0.35)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + size * 0.14, size * 0.52, size * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (item.kind === "pine") {
    ctx.fillStyle = "#5e3f1c";
    ctx.fillRect(p.x - size * 0.05, p.y - size * 0.22, size * 0.1, size * 0.22);
    const green = mix("#1f5230", "#3d7d43", item.tone);
    ctx.fillStyle = green;
    for (let layer = 0; layer < 3; layer++) {
      const wdt = size * (0.62 - layer * 0.16), topY = p.y - size * (0.45 + layer * 0.3);
      ctx.beginPath();
      ctx.moveTo(p.x - wdt / 2, topY + size * 0.34);
      ctx.lineTo(p.x, topY);
      ctx.lineTo(p.x + wdt / 2, topY + size * 0.34);
      ctx.closePath(); ctx.fill();
    }
    return;
  }
  if (item.kind === "house") {
    const bw = size * 1.15, bh = size * 0.72;
    ctx.fillStyle = mix("#f3e5c3", "#e2cfa4", item.tone);
    ctx.fillRect(p.x - bw / 2, p.y - bh, bw, bh);
    ctx.fillStyle = "#b84a12";
    ctx.beginPath();
    ctx.moveTo(p.x - bw * 0.62, p.y - bh);
    ctx.lineTo(p.x, p.y - bh - size * 0.5);
    ctx.lineTo(p.x + bw * 0.62, p.y - bh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd76a";
    ctx.fillRect(p.x - bw * 0.28, p.y - bh * 0.66, bw * 0.18, bh * 0.24);
    ctx.fillRect(p.x + bw * 0.12, p.y - bh * 0.66, bw * 0.18, bh * 0.24);
    return;
  }
  if (item.kind === "lighthouse") {
    const bw = size * 0.24;
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? "#fdf6e3" : "#d9550f";
      const y0 = p.y - (size * i) / 5, y1 = p.y - (size * (i + 1)) / 5;
      const w0 = bw * (1 - i * 0.09), w1 = bw * (1 - (i + 1) * 0.09);
      ctx.beginPath();
      ctx.moveTo(p.x - w0, y0); ctx.lineTo(p.x + w0, y0);
      ctx.lineTo(p.x + w1, y1); ctx.lineTo(p.x - w1, y1);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#2c3542";
    ctx.fillRect(p.x - bw * 0.72, p.y - size * 1.1, bw * 1.44, size * 0.12);
    const lampY = p.y - size * 1.04;
    const sweep = Math.sin(f.time * 0.9) * size * 2.6;
    const beam = ctx.createLinearGradient(p.x, lampY, p.x + sweep, lampY + size * 0.2);
    beam.addColorStop(0, "rgba(255,240,180,0.55)");
    beam.addColorStop(1, "rgba(255,240,180,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(p.x, lampY);
    ctx.lineTo(p.x + sweep, lampY - size * 0.16);
    ctx.lineTo(p.x + sweep, lampY + size * 0.34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath(); ctx.arc(p.x, lampY, Math.max(2, size * 0.055), 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (item.kind === "mast" || item.kind === "tower") {
    ctx.strokeStyle = item.kind === "mast" ? "#5a6672" : "#8a6a4a";
    ctx.lineWidth = Math.max(1.4, size * 0.035);
    ctx.beginPath();
    ctx.moveTo(p.x - size * 0.2, p.y); ctx.lineTo(p.x, p.y - size);
    ctx.lineTo(p.x + size * 0.2, p.y);
    ctx.moveTo(p.x - size * 0.13, p.y - size * 0.45);
    ctx.lineTo(p.x + size * 0.13, p.y - size * 0.45);
    ctx.moveTo(p.x - size * 0.07, p.y - size * 0.75);
    ctx.lineTo(p.x + size * 0.07, p.y - size * 0.75);
    ctx.stroke();
    if (item.kind === "tower") {
      ctx.fillStyle = "#f3e5c3";
      ctx.fillRect(p.x - size * 0.3, p.y - size * 1.14, size * 0.6, size * 0.24);
      ctx.fillStyle = "#3d7ea6";
      ctx.fillRect(p.x - size * 0.3, p.y - size * 1.1, size * 0.6, size * 0.13);
      ctx.fillStyle = "#b84a12";
      ctx.beginPath();
      ctx.moveTo(p.x - size * 0.38, p.y - size * 1.14);
      ctx.lineTo(p.x, p.y - size * 1.34);
      ctx.lineTo(p.x + size * 0.38, p.y - size * 1.14);
      ctx.closePath(); ctx.fill();
    } else {
      const blink = (f.time % 1.4) < 0.7;
      ctx.fillStyle = blink ? "#ff4444" : "rgba(255,68,68,0.3)";
      ctx.beginPath(); ctx.arc(p.x, p.y - size, Math.max(2, size * 0.045), 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCargoAndParticles(ctx, cam, f) {
  const c = f.cargoDropped;
  if (c) {
    const p = cam.project(c.x, c.alt, c.z);
    if (p) {
      const s = Math.max(4, p.scale * 22);
      if (!c.landed) { // parachute canopy
        ctx.fillStyle = "#e8641e";
        ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.1, s * 0.95, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = "rgba(40,30,20,0.7)"; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p.x - s * 0.9, p.y - s * 1.1); ctx.lineTo(p.x, p.y);
        ctx.moveTo(p.x + s * 0.9, p.y - s * 1.1); ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.fillStyle = "#9a6a33";
      ctx.fillRect(p.x - s / 2, p.y, s, s * 0.78);
      ctx.strokeStyle = "#5e3f1c"; ctx.strokeRect(p.x - s / 2, p.y, s, s * 0.78);
      ctx.fillStyle = "#ffd76a";
      ctx.beginPath(); ctx.arc(p.x, p.y + s * 0.39, s * 0.16, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const p of f.particles) {
    const q = cam.project(p.x, p.alt, p.z);
    if (!q) continue;
    ctx.globalAlpha = clamp(p.life / 2, 0, 1);
    ctx.fillStyle = p.ember ? "#ff7a1a" : "#4a4238";
    ctx.beginPath();
    ctx.arc(q.x, q.y, Math.max(2, q.scale * (p.ember ? 7 : 11)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Wingtip vapour when pulling hard in a turn.
  if (Math.abs(f.bank) > 0.55 && f.state === "flying") {
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 3; ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      const tip = cam.project(
        f.x + Math.cos(f.heading) * side * 30, f.alt + 2,
        f.z - Math.sin(f.heading) * side * 30);
      if (!tip) continue;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo(tip.x - side * 26, tip.y + 30, tip.x - side * 14, tip.y + 74);
      ctx.stroke();
    }
  }
}

// Full frame: sky → isles → strip/rings/beacon → scenery → aircraft.
export function drawScene(ctx, w, h, f, scenery, cockpit, opts = {}) {
  const cam = makeCamera(w, h, f, cockpit);
  drawSky(ctx, w, h, cam, f);
  drawTerrain(ctx, w, h, cam, f);
  drawRunway(ctx, cam, f);
  drawBeacon(ctx, cam, f);
  drawRings(ctx, cam, f);
  const sorted = scenery
    .map((item) => ({ item, d: Math.hypot(item.x - f.x, item.z - f.z) }))
    .filter((e) => e.d < 5400)
    .sort((a, b) => b.d - a.d);
  for (const e of sorted) billboard(ctx, cam, e.item, f);
  drawCargoAndParticles(ctx, cam, f);
  if (cockpit) drawCockpit(ctx, w, h, f);
  else drawChasePlane(ctx, w / 2, h * (opts.planeY ?? 0.69), Math.min(w, h) / 800 * (opts.planeScale ?? 1), f);
  return cam;
}
