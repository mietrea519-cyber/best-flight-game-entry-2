// Emberwing Courier — shared tuning: aircraft limits, mission table, palette.
// One place for every number the physics, renderer and HUD must agree on.

export const AIRCRAFT = {
  name: "EW-3 Emberwing",
  stallSpeed: 34,          // knots: below this the wing stops flying
  cruiseSpeed: 118,
  maxSpeed: 196,
  maxPitch: 0.62,          // radians of climb / dive authority
  maxBank: 1.05,           // radians of roll; bank is what turns the plane
  turnRate: 0.85,          // heading change per second at full bank
  fuelBurnCruise: 0.55,    // percent per second at cruise throttle
  gearDrag: 14,            // knots shaved off top speed with gear down
  flapLift: 9,              // knots of stall margin the flaps buy
};

export const PALETTE = {
  skyTop: "#2b6cb8", skyMid: "#7db8e8", skyHorizon: "#f6d9a8",
  sun: "#fff3c4", seaDeep: "#14507e", seaShallow: "#2e8fb8",
  sand: "#e8cf96", grass: "#5da24e", forest: "#2f6e3e",
  rock: "#8a7a68", snow: "#f4f7fa", ink: "#10233a",
  ember: "#e8641e", emberDark: "#b84a12", cream: "#fdf6e3",
  hudGreen: "#7dffb0", hudAmber: "#ffc857", hudRed: "#ff5a5a",
};

// The three sorties. Each starts airborne so a first flight is flying, not taxiing.
export const MISSIONS = [
  {
    id: "rings", key: "1", title: "1 · Dawn Ring Run",
    brief: "Thread all 5 sky-rings over the isles before the fuel runs dry.",
    goal: "rings", par: 150,
    start: { x: -1150, z: -1250, alt: 240, heading: 0.65, speed: 112, throttle: 0.62 },
  },
  {
    id: "cargo", key: "2", title: "2 · Lantern Drop",
    brief: "Carry the lantern crate east and drop it (B) inside the beacon circle.",
    goal: "cargo", par: 170,
    start: { x: -420, z: -420, alt: 300, heading: 1.25, speed: 116, throttle: 0.64 },
  },
  {
    id: "landing", key: "3", title: "3 · Ember Strip Landing",
    brief: "Gear down (G), flaps (F), and put her on Runway 36 under 95 kt.",
    goal: "landing", par: 160,
    start: { x: 60, z: -520, alt: 195, heading: 0.03, speed: 108, throttle: 0.5 },
  },
];

export const CONTROLS = [
  ["Mouse / ← →", "bank & turn"], ["Mouse / ↑ ↓", "pitch (climb / dive)"],
  ["W / S", "throttle up / down"], ["Shift", "boost (burns fuel fast)"],
  ["Space", "air brake"], ["G", "landing gear"], ["F", "flaps"],
  ["B", "drop cargo"], ["C", "chase / cockpit camera"],
  ["P", "pause"], ["R", "restart sortie"], ["M", "mute"],
];
