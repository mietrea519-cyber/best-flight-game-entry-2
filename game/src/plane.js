// The EW-3 Emberwing herself, drawn as layered vector shapes: chase view
// (fuselage, swept wings, tail, spinning prop, nav lights, cargo crate) and
// the cockpit view (coaming, lit instrument panel, nose and prop disc).

import { PALETTE } from "./config.js";

function wing(ctx, side, bank, flap, gear) {
  const rootX = side * 26, tipX = side * 235;
  const rootY = 26, tipY = 26 - side * bank * 120 - 34;
  const grad = ctx.createLinearGradient(0, rootY - 30, 0, rootY + 40);
  grad.addColorStop(0, "#f7e8c8"); grad.addColorStop(0.55, "#e8641e");
  grad.addColorStop(1, "#9c3d0e");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(rootX, rootY - 16);
  ctx.lineTo(tipX, tipY - 8);
  ctx.lineTo(tipX + side * 14, tipY + 10);
  ctx.lineTo(rootX + side * 30, rootY + 30 + (flap ? 12 : 0));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(70,30,5,0.55)"; ctx.lineWidth = 2; ctx.stroke();
  // Cream cheatline + aileron hinge so the wing reads as built, not blobbed.
  ctx.strokeStyle = "rgba(253,246,227,0.9)"; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(rootX + side * 18, rootY + 8);
  ctx.lineTo(tipX - side * 8, tipY + 4);
  ctx.stroke();
  ctx.strokeStyle = "rgba(70,30,5,0.4)"; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(side * 150, rootY - 4 - side * bank * 74);
  ctx.lineTo(side * 196, rootY + 16 - side * bank * 96);
  ctx.stroke();
  // Nav light: red port, green starboard, blinking in the dawn.
  const blink = (performance.now() / 700) % 1 < 0.72;
  ctx.fillStyle = side < 0 ? "#ff4444" : "#3dff7a";
  ctx.globalAlpha = blink ? 1 : 0.25;
  ctx.beginPath(); ctx.arc(tipX + side * 10, tipY + 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  if (gear) {
    ctx.strokeStyle = "#2b2f36"; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side * 92, rootY + 22 - side * bank * 40);
    ctx.lineTo(side * 98, rootY + 58 - side * bank * 40);
    ctx.stroke();
    ctx.fillStyle = "#171a1f";
    ctx.beginPath();
    ctx.ellipse(side * 98, rootY + 66 - side * bank * 40, 11, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c8ccd2";
    ctx.beginPath(); ctx.arc(side * 98, rootY + 66 - side * bank * 40, 4.5, 0, Math.PI * 2); ctx.fill();
  }
}

// Chase view: the whole aircraft in frame, banking and pitching with physics.
export function drawChasePlane(ctx, cx, cy, scale, f) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale * 0.8); // foreshortened rear view
  ctx.rotate(-f.bank * 0.82);
  const bob = Math.sin(f.time * 2.1) * 3 + f.gust * 1.4;
  ctx.translate(0, bob + f.pitch * -26);

  wing(ctx, -1, f.bank, f.flaps, f.gear);
  wing(ctx, 1, f.bank, f.flaps, f.gear);

  // Tailplane + fin with the ember sunburst.
  ctx.fillStyle = "#d9550f";
  ctx.beginPath();
  ctx.moveTo(-86, 66); ctx.lineTo(86, 66); ctx.lineTo(66, 88); ctx.lineTo(-66, 88);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(70,30,5,0.5)"; ctx.stroke();
  const fin = ctx.createLinearGradient(0, -66, 0, 74);
  fin.addColorStop(0, "#f07820"); fin.addColorStop(1, "#a83f0c");
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-7, 74); ctx.lineTo(-4, -52); ctx.quadraticCurveTo(0, -70, 9, -54);
  ctx.lineTo(13, 74); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath(); ctx.arc(3, -26, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath(); ctx.arc(3, -26, 5.5, 0, Math.PI * 2); ctx.fill();

  // Fuselage: tapered body, cream top deck, ember belly.
  const body = ctx.createLinearGradient(-44, 0, 44, 0);
  body.addColorStop(0, "#8f380b"); body.addColorStop(0.32, "#e8641e");
  body.addColorStop(0.5, "#f9e9c9"); body.addColorStop(0.68, "#e8641e");
  body.addColorStop(1, "#8f380b");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -128);
  ctx.bezierCurveTo(40, -118, 48, -52, 42, 6);
  ctx.bezierCurveTo(37, 58, 22, 92, 0, 96);
  ctx.bezierCurveTo(-22, 92, -37, 58, -42, 6);
  ctx.bezierCurveTo(-48, -52, -40, -118, 0, -128);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(70,30,5,0.55)"; ctx.lineWidth = 2; ctx.stroke();

  // Canopy glass with a dawn glint, and the pilot's helmet inside.
  const glass = ctx.createLinearGradient(-24, -92, 24, -30);
  glass.addColorStop(0, "#bfe6ff"); glass.addColorStop(0.5, "#3d7ea6");
  glass.addColorStop(1, "#173d57");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -58, 25, 40, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#5c2a08"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath(); ctx.arc(0, -52, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.ellipse(-9, -76, 6, 15, 0.4, 0, Math.PI * 2); ctx.fill();

  // Exhaust stacks and registration on the rear fuselage.
  ctx.fillStyle = "#33383f";
  ctx.fillRect(-46, -96, 8, 26); ctx.fillRect(38, -96, 8, 26);
  ctx.fillStyle = "rgba(253,246,227,0.92)";
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("EW-3", 0, 44);

  // Cargo crate slung under the belly on the Lantern Drop.
  if (f.cargo) {
    ctx.strokeStyle = "#4a3418"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-16, 66); ctx.lineTo(-20, 96);
    ctx.moveTo(16, 66); ctx.lineTo(20, 96); ctx.stroke();
    ctx.fillStyle = "#9a6a33"; ctx.fillRect(-26, 96, 52, 38);
    ctx.strokeStyle = "#5e3f1c"; ctx.lineWidth = 3; ctx.strokeRect(-26, 96, 52, 38);
    ctx.beginPath(); ctx.moveTo(-26, 96); ctx.lineTo(26, 134);
    ctx.moveTo(26, 96); ctx.lineTo(-26, 134); ctx.stroke();
    ctx.fillStyle = "#ffd76a";
    ctx.beginPath(); ctx.arc(0, 115, 7, 0, Math.PI * 2); ctx.fill();
  }

  // Propeller: translucent blur disc + two blades caught mid-spin.
  ctx.save();
  ctx.translate(0, -132);
  ctx.fillStyle = "rgba(220,230,240,0.16)";
  ctx.beginPath(); ctx.ellipse(0, 0, 86, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(240,248,255,0.4)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 86, 15, 0, 0, Math.PI * 2); ctx.stroke();
  const a = f.propSpin % Math.PI;
  ctx.strokeStyle = "rgba(40,32,24,0.75)"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(Math.cos(a) * -80, Math.sin(a) * -13);
  ctx.lineTo(Math.cos(a) * 80, Math.sin(a) * 13);
  ctx.stroke();
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath(); ctx.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// Cockpit view: coaming, glareshield, lit gauges, nose and prop ahead.
export function drawCockpit(ctx, w, h, f) {
  const horizonDip = f.pitch * 60;
  // Nose + prop disc centre-frame.
  ctx.save();
  ctx.translate(w / 2, h * 0.72 + horizonDip);
  ctx.fillStyle = "rgba(220,230,240,0.13)";
  ctx.beginPath(); ctx.arc(0, -34, 104, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(240,248,255,0.35)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -34, 104, 0, Math.PI * 2); ctx.stroke();
  const nose = ctx.createLinearGradient(-70, 0, 70, 0);
  nose.addColorStop(0, "#8f380b"); nose.addColorStop(0.5, "#f07820");
  nose.addColorStop(1, "#8f380b");
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(-60, 130); ctx.quadraticCurveTo(-46, -16, 0, -40);
  ctx.quadraticCurveTo(46, -16, 60, 130); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath(); ctx.arc(0, -34, 12, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Instrument panel across the bottom, gauges lit amber/green.
  const panelY = h - 148;
  const panel = ctx.createLinearGradient(0, panelY, 0, h);
  panel.addColorStop(0, "#2c3542"); panel.addColorStop(1, "#141a22");
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, panelY + 44);
  ctx.quadraticCurveTo(w / 2, panelY - 26, w, panelY + 44);
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#e8641e"; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, panelY + 44);
  ctx.quadraticCurveTo(w / 2, panelY - 26, w, panelY + 44);
  ctx.stroke();

  const gauges = [
    ["SPD", f.speed, 220, "kt"], ["ALT", f.alt, 1500, "ft"],
    ["RPM", f.throttle * 100, 100, "%"], ["FUEL", f.fuel, 100, "%"],
    ["V/S", f.vspeed * 10, 1000, "fpm"],
  ];
  gauges.forEach(([label, value, max, unit], i) => {
    const gx = w / 2 + (i - 2) * 148, gy = panelY + 74, r = 52;
    ctx.fillStyle = "#0b1017";
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#8fa3b8"; ctx.lineWidth = 3; ctx.stroke();
    for (let t = 0; t <= 10; t++) {
      const a = Math.PI * 0.75 + t * Math.PI * 1.5 / 10;
      ctx.strokeStyle = t > 8 ? PALETTE.hudRed : "#cfe3f5"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * (r - 9), gy + Math.sin(a) * (r - 9));
      ctx.lineTo(gx + Math.cos(a) * (r - 3), gy + Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    const frac = Math.max(0, Math.min(1, value / max));
    const na = Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.strokeStyle = PALETTE.hudAmber; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * (r - 13), gy + Math.sin(na) * (r - 13));
    ctx.stroke();
    ctx.fillStyle = "#e8f2fb"; ctx.textAlign = "center";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.fillText(label, gx, gy + 26);
    ctx.font = "bold 15px ui-monospace, monospace";
    ctx.fillStyle = PALETTE.hudGreen;
    ctx.fillText(`${Math.round(value)}`, gx, gy + 44);
    ctx.font = "10px system-ui, sans-serif"; ctx.fillStyle = "#8fa3b8";
    ctx.fillText(unit, gx, gy - 22);
  });
  // Gear / flap lamps.
  const lamp = (x, on, text, colour) => {
    ctx.fillStyle = on ? colour : "#232b35";
    ctx.beginPath(); ctx.arc(x, panelY + 40, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#cfe3f5"; ctx.font = "bold 11px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.fillText(text, x, panelY + 66);
  };
  lamp(w / 2 - 400, f.gear, "GEAR", "#3dff7a");
  lamp(w / 2 + 400, f.flaps, "FLAP", "#ffc857");
}
