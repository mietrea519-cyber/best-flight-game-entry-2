// Emberwing Courier — entrypoint: game states (title / flying / paused /
// debrief), the frame loop, mission select, camera toggle and screenshot
// poses (?shot=cover|menu|landing|debrief) used for the entry screenshots.

import { MISSIONS } from "./config.js";
import { buildScenery } from "./world.js";
import { newFlight, stepFlight, stepParticles, dropCargo } from "./physics.js";
import { drawScene } from "./render.js";
import { drawHud, drawMenu, drawDebrief, drawPaused } from "./hud.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const scenery = buildScenery();
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let view = { w: innerWidth, h: innerHeight };
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 1.6);
  view = { w: innerWidth, h: innerHeight };
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", resize);
resize();

let screen = "menu";           // menu | flying | paused
let selected = 0;
let cockpit = false;
let flight = newFlight(MISSIONS[0]);
let prevRing = 0, prevState = "flying", stallBeep = 0;

function startMission(index) {
  selected = index;
  flight = newFlight(MISSIONS[index]);
  prevRing = 0; prevState = "flying";
  screen = "flying";
  status.textContent = `${MISSIONS[index].title}. ${MISSIONS[index].brief}`;
  audio.unlock();
}

const input = createInput(canvas, {
  onKey(k) {
    audio.unlock();
    if (k === "m") { status.textContent = audio.toggleMute() ? "Muted" : "Sound on"; return; }
    if (screen === "menu") {
      if (k === "1" || k === "2" || k === "3") startMission(Number(k) - 1);
      else if (k === "arrowleft") selected = (selected + 2) % 3;
      else if (k === "arrowright") selected = (selected + 1) % 3;
      else if (k === "enter" || k === " ") startMission(selected);
      return;
    }
    if (k === "escape") { screen = "menu"; return; }
    if (k === "1" || k === "2" || k === "3") { startMission(Number(k) - 1); return; }
    if (k === "r") { startMission(selected); return; }
    if (k === "p") { screen = screen === "paused" ? "flying" : "paused"; return; }
    if (screen !== "flying" || flight.state !== "flying") return;
    if (k === "c") cockpit = !cockpit;
    else if (k === "g") { flight.gear = !flight.gear; audio.gear(); }
    else if (k === "f") { flight.flaps = !flight.flaps; audio.gear(); }
    else if (k === "b") { if (dropCargo(flight)) audio.drop(); }
  },
  onClick(e) {
    audio.unlock();
    if (screen !== "menu") return;
    const cardW = Math.min(330, view.w * 0.29), cardH = 148, gap = 22;
    const totalW = cardW * 3 + gap * 2;
    for (let i = 0; i < 3; i++) {
      const x = view.w / 2 - totalW / 2 + i * (cardW + gap), y = view.h * 0.42;
      if (e.clientX >= x && e.clientX <= x + cardW && e.clientY >= y && e.clientY <= y + cardH) {
        startMission(i);
        return;
      }
    }
  },
});

// Deterministic poses for the entry screenshots: real game states, frozen
// mid-sortie so each frame shows a different face of the game.
function poseForShot(name) {
  if (name === "menu") {
    flight = newFlight(MISSIONS[0]);
    Object.assign(flight, { x: 260, z: -980, alt: 330, heading: 0.42, bank: 0.2, pitch: 0.04, time: 24 });
    screen = "menu"; selected = 0;
  } else if (name === "landing") {
    flight = newFlight(MISSIONS[2]);
    Object.assign(flight, {
      x: -78, z: -40, alt: 205, heading: 0.02, speed: 89, throttle: 0.36,
      pitch: -0.07, bank: 0.05, gear: true, flaps: true, fuel: 64, time: 96, score: 250,
    });
    screen = "flying"; cockpit = true; selected = 2;
  } else if (name === "debrief") {
    flight = newFlight(MISSIONS[2]);
    Object.assign(flight, {
      x: 0, z: 905, alt: 21, heading: 0, speed: 0, throttle: 0, pitch: 0, bank: 0,
      gear: true, flaps: true, fuel: 58, time: 121, score: 1742,
      state: "won", grade: "A greaser — the tower applauds. Down on Runway 36 with fuel to spare.",
    });
    screen = "flying"; selected = 2;
  } else { // cover: chasing the first ring over the dawn isles
    flight = newFlight(MISSIONS[0]);
    Object.assign(flight, {
      x: -905, z: -745, alt: 248, heading: 0.66, speed: 119, throttle: 0.68,
      pitch: 0.05, bank: -0.17, fuel: 82, time: 47, score: 640,
    });
    screen = "flying"; selected = 0;
  }
}
if (shot) poseForShot(shot);

// Gentle autopilot behind the title screen: a lazy banked circle at dawn.
function menuFlight(dt) {
  flight.time += dt;
  flight.heading += dt * 0.11;
  flight.bank += (0.24 - flight.bank) * dt;
  flight.pitch = Math.sin(flight.time * 0.4) * 0.05;
  flight.x += Math.sin(flight.heading) * 150 * dt;
  flight.z += Math.cos(flight.heading) * 150 * dt;
  flight.propSpin += dt * 34;
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const { w, h } = view;

  if (!shot) {
    if (screen === "menu") menuFlight(dt);
    else if (screen === "flying") {
      stepFlight(flight, input.poll(), dt);
      stepParticles(flight, dt);
      if (flight.ring > prevRing) { audio.ring(); prevRing = flight.ring; }
      if (flight.state !== prevState) {
        if (flight.state === "won") audio.win();
        if (flight.state === "crashed") audio.crash();
        prevState = flight.state;
        status.textContent = flight.grade;
      }
      stallBeep -= dt;
      if (flight.stall && stallBeep <= 0) { audio.stall(); stallBeep = 0.55; }
    }
  }
  audio.update(flight);

  const cam = drawScene(ctx, w, h, flight, scenery, cockpit && screen !== "menu",
    screen === "menu" ? { planeY: 0.88, planeScale: 0.72 } : {});
  if (screen === "menu") drawMenu(ctx, w, h, MISSIONS, selected);
  else {
    drawHud(ctx, w, h, flight, cam, cockpit);
    if (flight.state !== "flying") drawDebrief(ctx, w, h, flight);
    if (screen === "paused") drawPaused(ctx, w, h);
  }
}
requestAnimationFrame(frame);
