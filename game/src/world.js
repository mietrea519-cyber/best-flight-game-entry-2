// The Shattered Isles: a heightfield archipelago, the Ember Strip runway,
// sky-rings, the lantern beacon, towers and trees. Pure data + terrain maths,
// no drawing — render.js projects whatever this module describes.

// Island blobs: centre, radius, peak height. Overlapping blobs make ridges.
export const ISLANDS = [
  { x: 0,     z: 950,  r: 780, h: 120, name: "Ember Isle" },     // home field
  { x: -1250, z: 350,  r: 620, h: 165, name: "Gullspire" },
  { x: 1350,  z: 250,  r: 700, h: 150, name: "Lantern Cay" },
  { x: -650,  z: 1750, r: 560, h: 205, name: "The Anvil" },
  { x: 900,   z: 1850, r: 640, h: 180, name: "Widow's Peak" },
  { x: -1900, z: -650, r: 520, h: 110, name: "Saltmarsh" },
  { x: 2050,  z: -750, r: 580, h: 130, name: "Tern Rock" },
  { x: 150,   z: -1550, r: 660, h: 95, name: "Low Shoal" },
  { x: -150,  z: 2850, r: 900, h: 240, name: "Far Crown" },
];

// Runway 36 on Ember Isle, pointing north (+z). Landing strip, not a road.
export const RUNWAY = {
  x: 0, zNear: 560, zFar: 1180, halfWidth: 26, elevation: 14,
  heading: 0, label: "36",
};

// Five rings strung over the isles: fly through the glowing hoop, in order.
export const RINGS = [
  { x: -520, z: -420, alt: 255, r: 58 },
  { x: -1080, z: 180, alt: 320, r: 54 },
  { x: -420, z: 980, alt: 380, r: 52 },
  { x: 520, z: 1420, alt: 330, r: 54 },
  { x: 1180, z: 760, alt: 270, r: 58 },
];

// Cargo beacon on Lantern Cay: drop the crate inside this circle.
export const BEACON = { x: 1350, z: 250, r: 130 };

// Deterministic pseudo-random from a seed, so the isles never shuffle.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Terrain height in feet-ish units at a world point. Sea floor is negative.
export function terrainHeight(x, z) {
  let h = -26;
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dz = z - isle.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isle.r;
    if (d < 1.6) {
      const dome = Math.max(0, 1 - d * d);
      h = Math.max(h, -26 + isle.h * dome * dome * (3 - 2 * dome));
    }
  }
  if (h > 0) {
    // Craggy detail, but keep beaches smooth.
    const detail = Math.sin(x * 0.011 + z * 0.007) * 9
      + Math.sin(x * 0.023 - z * 0.017) * 5
      + Math.sin((x + z) * 0.041) * 2.5;
    h += detail * Math.min(1, h / 60);
  }
  // Flatten the Ember Strip bench so the runway sits on honest ground.
  const rx = Math.abs(x - RUNWAY.x);
  const rz = z < RUNWAY.zNear - 160 ? RUNWAY.zNear - 160 - z
    : z > RUNWAY.zFar + 160 ? z - RUNWAY.zFar - 160 : 0;
  const rd = Math.max(rx - 90, rz);
  if (rd < 260) {
    const t = Math.max(0, rd / 260);
    h = RUNWAY.elevation * (1 - t) + h * t;
  }
  return h;
}

export function isOverRunway(x, z, margin = 0) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth + margin
    && z >= RUNWAY.zNear - margin && z <= RUNWAY.zFar + margin;
}

// Scattered set dressing, generated once: pines, a lighthouse, radio masts,
// harbour houses. render.js billboards these; physics only fears the masts.
export function buildScenery() {
  const rand = seeded(20261219);
  const items = [];
  for (const isle of ISLANDS) {
    const trees = Math.floor(isle.r / 9);
    for (let i = 0; i < trees; i++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * isle.r * 0.92;
      const x = isle.x + Math.cos(a) * d, z = isle.z + Math.sin(a) * d;
      const h = terrainHeight(x, z);
      if (h > 16 && h < 150 && !isOverRunway(x, z, 70))
        items.push({ kind: "pine", x, z, base: h, size: 13 + rand() * 15, tone: rand() });
    }
  }
  // Harbour village beside the strip: cream houses, ember roofs.
  for (let i = 0; i < 26; i++) {
    const x = 130 + rand() * 260, z = 620 + rand() * 430;
    const h = terrainHeight(x, z);
    if (h > 4) items.push({ kind: "house", x, z, base: h, size: 15 + rand() * 12, tone: rand() });
  }
  items.push({ kind: "lighthouse", x: 1350, z: 560, base: terrainHeight(1350, 560), size: 120, tone: 0.5 });
  items.push({ kind: "mast", x: -1250, z: 350, base: terrainHeight(-1250, 350), size: 150, tone: 0.2 });
  items.push({ kind: "mast", x: 900, z: 1850, base: terrainHeight(900, 1850), size: 140, tone: 0.8 });
  items.push({ kind: "tower", x: -95, z: 820, base: terrainHeight(-95, 820), size: 62, tone: 0.4 });
  // Drifting dawn clouds, high and harmless.
  for (let i = 0; i < 46; i++) {
    items.push({
      kind: "cloud", x: (rand() - 0.5) * 6400, z: (rand() - 0.5) * 6400,
      base: 520 + rand() * 340, size: 190 + rand() * 260, tone: rand(),
    });
  }
  return items;
}
