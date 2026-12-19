// Flight model: throttle/turn discipline, stall, fuel, damage, mission goals.
// Deliberately forgiving arcade physics with honest consequences: bank turns
// you, pitch trades speed for height, and the ground always collects its debt.

import { AIRCRAFT } from "./config.js";
import { RINGS, BEACON, RUNWAY, terrainHeight, isOverRunway } from "./world.js";

export function newFlight(mission) {
  const s = mission.start;
  return {
    mission, x: s.x, z: s.z, alt: s.alt, heading: s.heading,
    speed: s.speed, throttle: s.throttle, pitch: 0, bank: 0,
    vspeed: 0, fuel: 100, hull: 100, gear: false, flaps: false,
    cargo: mission.goal === "cargo", cargoDropped: null,
    ring: 0, score: 0, time: 0, state: "flying", // flying | won | crashed
    message: "", messageT: 0, stall: false, gust: 0, propSpin: 0,
    landed: false, grade: "", particles: [],
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// One physics step. `ctl` is the pilot's intent from input.js.
export function stepFlight(f, ctl, dt) {
  if (f.state !== "flying") return;
  f.time += dt;
  f.messageT = Math.max(0, f.messageT - dt);

  // --- Controls: stick commands pitch and bank, bank turns the nose. ---
  const pitchTarget = ctl.pitch * AIRCRAFT.maxPitch;
  const bankTarget = ctl.bank * AIRCRAFT.maxBank;
  const authority = clamp(f.speed / 90, 0.35, 1); // sluggish when slow
  f.pitch += (pitchTarget - f.pitch) * Math.min(1, dt * 2.6 * authority);
  f.bank += (bankTarget - f.bank) * Math.min(1, dt * 3.2 * authority);
  f.heading += Math.sin(f.bank) * AIRCRAFT.turnRate * dt * authority;

  // --- Throttle, boost, brake, drag: speed is a budget you manage. ---
  if (ctl.throttleUp) f.throttle = clamp(f.throttle + dt * 0.55, 0, 1);
  if (ctl.throttleDown) f.throttle = clamp(f.throttle - dt * 0.65, 0, 1);
  const boost = ctl.boost && f.fuel > 0 ? 34 : 0;
  let target = 26 + f.throttle * (AIRCRAFT.maxSpeed - 26) + boost;
  if (f.gear) target -= AIRCRAFT.gearDrag;
  if (f.flaps) target -= 10;
  if (ctl.brake) target = Math.min(target, 52);
  target -= Math.sin(f.pitch) * 62;               // climbing costs speed
  f.speed = Math.max(0, f.speed + (target - f.speed) * Math.min(1, dt * 0.55));

  // --- Fuel: cruise is cheap, boost is a decision. ---
  const burn = f.fuel > 0
    ? AIRCRAFT.fuelBurnCruise * (0.25 + f.throttle * 1.5) * (ctl.boost ? 3.2 : 1)
    : 0;
  f.fuel = Math.max(0, f.fuel - burn * dt);
  if (f.fuel <= 0) { f.throttle = 0; say(f, "TANKS DRY — GLIDE HER HOME"); }

  // --- Lift and stall: slow + nose-up = the wing gives up. ---
  const stallAt = AIRCRAFT.stallSpeed - (f.flaps ? AIRCRAFT.flapLift : 0);
  f.stall = f.speed < stallAt;
  f.gust = Math.sin(f.time * 0.7 + f.x * 0.001) * 2.2; // dawn thermals
  let climb = Math.sin(f.pitch) * f.speed * 0.95 + f.gust;
  if (f.stall) climb -= (stallAt - f.speed) * 1.5;
  if (f.flaps && f.speed < 95) climb += 4;
  f.vspeed += (climb - f.vspeed) * Math.min(1, dt * 2.2);
  f.alt += f.vspeed * dt;
  if (f.alt > 1500) { f.alt = 1500; f.vspeed = Math.min(f.vspeed, 0); }

  // --- Move over the isles (speed in knots ≈ world units per second). ---
  const ground = f.speed * 1.55;
  f.x += Math.sin(f.heading) * ground * dt;
  f.z += Math.cos(f.heading) * ground * dt;
  f.propSpin += dt * (6 + f.throttle * 46);

  updateCargo(f, dt);
  checkGoals(f);
  checkGround(f, dt);
}

function say(f, text) { if (f.message !== text) { f.message = text; f.messageT = 3.2; } }

// The dropped crate falls with a parachute and drifts with the dawn breeze.
function updateCargo(f, dt) {
  const c = f.cargoDropped;
  if (!c || c.landed) return;
  c.alt -= 46 * dt;
  c.x += (Math.sin(f.heading) * f.speed * 0.32 + 7) * dt;
  c.z += Math.cos(f.heading) * f.speed * 0.32 * dt;
  const ground = Math.max(0, terrainHeight(c.x, c.z));
  if (c.alt <= ground + 4) {
    c.alt = ground + 4; c.landed = true;
    const d = Math.hypot(c.x - BEACON.x, c.z - BEACON.z);
    if (d <= BEACON.r) {
      const bonus = Math.round(600 * (1 - d / BEACON.r)) + 400;
      f.score += bonus;
      win(f, `Lantern delivered ${Math.round(d)} m from the beacon heart.`);
    } else {
      f.hull = Math.max(0, f.hull - 0);
      crash(f, `The crate splashed down ${Math.round(d)} m wide of the beacon.`);
    }
  }
}

export function dropCargo(f) {
  if (!f.cargo || f.state !== "flying") return false;
  f.cargo = false;
  f.cargoDropped = { x: f.x, z: f.z, alt: f.alt - 8, landed: false };
  say(f, "CARGO AWAY!");
  return true;
}

function checkGoals(f) {
  if (f.mission.goal === "rings" && f.ring < RINGS.length) {
    const r = RINGS[f.ring];
    const d = Math.hypot(f.x - r.x, f.z - r.z);
    if (d < r.r && Math.abs(f.alt - r.alt) < r.r * 0.95) {
      f.ring += 1;
      f.score += 300 + Math.round(Math.max(0, 120 - Math.abs(f.alt - r.alt)));
      say(f, f.ring >= RINGS.length ? "ALL RINGS!" : `RING ${f.ring} OF ${RINGS.length} — NEXT HOOP MARKED`);
      if (f.ring >= RINGS.length)
        win(f, "Every hoop threaded over the Shattered Isles.");
    }
  }
}

// Touchdown judgement: runway + gear + gentle + slow = a landing. Else, news.
function checkGround(f, dt) {
  const ground = terrainHeight(f.x, f.z);
  const floor = Math.max(ground, 0); // sea surface
  if (f.alt > floor + 11) return;
  const onStrip = isOverRunway(f.x, f.z, 4);
  const sink = -f.vspeed;
  if (onStrip && f.gear && f.speed <= 98 && sink < 26 && Math.abs(f.bank) < 0.45) {
    f.alt = RUNWAY.elevation + 7;
    f.landed = true;
    f.speed = Math.max(0, f.speed - dt * 46);
    f.vspeed = 0; f.pitch *= 0.9; f.bank *= 0.9;
    if (f.mission.goal === "landing") {
      const softness = Math.round(500 * (1 - sink / 26));
      f.score += 500 + softness + Math.round(f.fuel * 3);
      win(f, sink < 9 ? "A greaser — the tower applauds."
        : sink < 17 ? "Firm, honest, on the centreline."
        : "Heavy arrival, but she rolls out whole.");
    } else if (f.speed < 6) {
      win(f, "Down safe on the Ember Strip.");
    }
    return;
  }
  if (f.alt <= floor + 11) {
    if (ground <= 0) crash(f, "Ditched in the dawn sea. The gulls are unimpressed.");
    else if (onStrip && !f.gear) crash(f, "Belly-flopped on Runway 36 — gear, pilot, gear!");
    else if (onStrip && f.speed > 98) crash(f, `Touched down at ${Math.round(f.speed)} kt and ran out of strip.`);
    else if (onStrip) crash(f, "Slammed onto the strip hard enough to bend her.");
    else crash(f, "Flew into the island. The island won.");
  }
}

function win(f, grade) {
  if (f.state !== "flying") return;
  f.state = "won"; f.grade = grade;
  const timeBonus = Math.max(0, Math.round((f.mission.par - f.time) * 4));
  f.score += timeBonus + Math.round(f.fuel * 2) + Math.round(f.hull);
}

function crash(f, grade) {
  if (f.state !== "flying") return;
  f.state = "crashed"; f.grade = grade; f.hull = 0;
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2, v = 20 + Math.random() * 90;
    f.particles.push({
      x: f.x, z: f.z, alt: f.alt + Math.random() * 10,
      vx: Math.cos(a) * v, vz: Math.sin(a) * v, va: 30 + Math.random() * 70,
      life: 1.6 + Math.random() * 1.8, ember: Math.random() < 0.55,
    });
  }
}

export function stepParticles(f, dt) {
  for (const p of f.particles) {
    p.x += p.vx * dt; p.z += p.vz * dt; p.alt += p.va * dt;
    p.va -= 95 * dt; p.life -= dt;
  }
  f.particles = f.particles.filter((p) => p.life > 0);
}

// Where the pilot should look next: ring, beacon, or runway threshold.
export function currentTarget(f) {
  if (f.mission.goal === "rings" && f.ring < RINGS.length) {
    const r = RINGS[f.ring];
    return { x: r.x, z: r.z, alt: r.alt, label: `RING ${f.ring + 1}` };
  }
  if (f.mission.goal === "cargo")
    return { x: BEACON.x, z: BEACON.z, alt: terrainHeight(BEACON.x, BEACON.z) + 30, label: "BEACON" };
  return { x: RUNWAY.x, z: RUNWAY.zNear + 90, alt: RUNWAY.elevation, label: "RWY 36" };
}

export function headingDeg(f) {
  return ((f.heading * 180 / Math.PI) % 360 + 360) % 360;
}
