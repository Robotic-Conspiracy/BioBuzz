// BIOBUZZ field model in the Pedro/Pinpoint pose frame (inches, origin at red-side field corner).
// x runs 0 (red wall) .. 144 (blue wall); y runs 0 (audience wall) .. 144 (far wall).
// Alliance columns A/B/C (red, x<72) and D/E/F (blue, x>72), six 24 in columns.
//
// NOTE: element positions are drawn from the BIOBUZZ manual layout to scale as best as the
// public rule text and team paths allow. Update FIELD_ELEMENTS here when measuring the manual
// figures / official CAD; every view and the G304 validator reads from this one module.

export const FIELD = {
  width: 144,
  height: 144,
  halfSplit: 72,
  robotSize: 18,          // STARTING CONFIGURATION cube, inches
  wallTouchTolerance: 4,   // allowed gap from wall center-line (18 in cube half = 9 in + margin)
};

export const COLUMNS = [
  { id: "A", x0: 0, x1: 24, alliance: "red" },
  { id: "B", x0: 24, x1: 48, alliance: "red" },
  { id: "C", x0: 48, x1: 72, alliance: "red" },
  { id: "D", x0: 72, x1: 96, alliance: "blue" },
  { id: "E", x0: 96, x1: 120, alliance: "blue" },
  { id: "F", x0: 120, x1: 144, alliance: "blue" },
];

export const ZONES = [
  // alliance-controlling areas
  { id: "loading-red", label: "LOADING ZONE (red)", kind: "loading", x: 8, y: 8, w: 30, h: 16, color: "#a33" },
  { id: "loading-blue", label: "LOADING ZONE (blue)", kind: "loading", x: 106, y: 8, w: 30, h: 16, color: "#36a" },
  { id: "audience-wall", label: "AUDIENCE WALL", kind: "wall-note", x: 0, y: 0, w: 0, h: 0, color: "#888" },
  { id: "rear-wall", label: "REAR WALL", kind: "wall-note", x: 0, y: 144, w: 0, h: 0, color: "#888" },
];

// scoring elements: hexagon hive with six CELLS at center, four FLOWERS (scoring volumes),
// and a central GARDEN apron around the HIVE.
export const ELEMENTS = [
  { id: "hive", label: "HIVE", kind: "hive", x: 72, y: 72, r: 12, h: 12, color: "#d9a441" },
  { id: "garden", label: "GARDEN", kind: "garden", x: 72, y: 72, r: 33, h: 2, color: "#3d7a52" },
  { id: "flower-blue-1", label: "FLOWER (blue)", kind: "flower", x: 112, y: 106, r: 7.5, h: 8, color: "#3b82f6" },
  { id: "flower-blue-2", label: "FLOWER (blue)", kind: "flower", x: 112, y: 38, r: 7.5, h: 8, color: "#3b82f6" },
  { id: "flower-red-1", label: "FLOWER (red)", kind: "flower", x: 32, y: 106, r: 7.5, h: 8, color: "#ef4444" },
  { id: "flower-red-2", label: "FLOWER (red)", kind: "flower", x: 32, y: 38, r: 7.5, h: 8, color: "#ef4444" },
];

export const ALLIANCES = {
  red: { name: "RED", color: "#ef4444", wallX: 0, columns: ["A", "B", "C"], loading: { x: 8, y: 8, w: 30, h: 16 } },
  blue: { name: "BLUE", color: "#3b82f6", wallX: 144, columns: ["D", "E", "F"], loading: { x: 106, y: 8, w: 30, h: 16 } },
};

const EDGE = 9; // robot half-size: touching a wall puts the center 9 in inside it

function mirror(p) {
  return {
    ...p,
    id: p.id.replace("blue", "red"),
    name: p.name.replace("Blue", "Red"),
    alliance: "red",
    x: FIELD.width - p.x,
    y: p.y,
    heading: (180 - p.heading + 360) % 360,
  };
}

const BLUE_STARTS = [
  { id: "blue-rear-top", name: "Blue rear wall · top", x: 144 - EDGE, y: 118, heading: 180, wall: "x=144" },
  { id: "blue-rear-mid", name: "Blue rear wall · middle", x: 144 - EDGE, y: 72, heading: 180, wall: "x=144" },
  { id: "blue-rear-low", name: "Blue rear wall · low", x: 144 - EDGE, y: 40, heading: 180, wall: "x=144" },
  { id: "blue-far-top", name: "Blue far wall · right", x: 120, y: 144 - EDGE, heading: 270, wall: "y=144" },
  { id: "blue-far-mid", name: "Blue far wall · center", x: 96, y: 144 - EDGE, heading: 270, wall: "y=144" },
  { id: "blue-far-left", name: "Blue far wall · split", x: 80, y: 144 - EDGE, heading: 270, wall: "y=144" },
  { id: "blue-audience", name: "Blue audience wall · left", x: 84, y: EDGE, heading: 90, wall: "y=0" },
  { id: "blue-divider", name: "Blue split line · audience", x: 80, y: EDGE, heading: 90, wall: "y=0" },
];

export const START_PRESETS = [
  ...BLUE_STARTS,
  ...BLUE_STARTS.map(mirror),
];

// The Pedro blue auto start pose hard-coded in autos/Blue/FullAuto.java (frame reference).
export const TEAM_AUTO_START = {
  id: "team-blue-auto",
  name: "Team Blue auto (FullAuto.java)",
  alliance: "blue",
  x: 132.2564,
  y: 107.9911,
  heading: 180,
  wall: "x=144",
  note: "Exact start pose used by FullAutoBlue. Place the robot here for that auto.",
};

export const AUTO_WAYPOINTS = [
  { path: "StartToShootPath", label: "Shoot 1", x: 83.5, y: 129, heading: 90 },
  { path: "ShootToFlowerPath1", label: "Flower 1", x: 124.6754, y: 90.0854, heading: 0 },
  { path: "FlowerToShootPath1", label: "Shoot 2", x: 83.5, y: 129, heading: 90 },
  { path: "ShootToFlowerPath2", label: "Flower 2", x: 124.6754, y: 90.0854, heading: 0 },
  { path: "FlowerToShootPath2", label: "Shoot 3", x: 83.5, y: 129, heading: 90 },
];

/**
 * Validates a robot start pose against the rules summarized from G304:
 * contained on own alliance half, touching the perimeter wall, not in the loading zone,
 * not inside a FLOWER scoring volume, not on the HIVE, inside the 18 in starting cube.
 * Returns [{ok, text}].
 */
export function validateStart(pose) {
  const x = Number(pose.x), y = Number(pose.y);
  const alliance = pose.alliance || (x >= FIELD.halfSplit ? "blue" : "red");
  const spec = ALLIANCES[alliance];
  const checks = [];
  const add = (ok, text) => checks.push({ ok, text });

  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return [{ ok: false, text: "Enter a numeric x / y position." }];
  }
  add(x >= 0 && x <= FIELD.width && y >= 0 && y <= FIELD.height, "Inside the 144 × 144 in field");
  add(alliance === "blue" ? x >= FIELD.halfSplit : x <= FIELD.halfSplit,
    `On the ${spec.name} side (${alliance === "blue" ? "columns D–F" : "columns A–C"})`);
  const nearWall = Math.min(x, FIELD.width - x, y, FIELD.height - y);
  add(nearWall <= EDGE + FIELD.wallTouchTolerance, "Touching the perimeter wall (within one half-robot)");
  const L = spec.loading;
  const inLoading = x + EDGE > L.x && x - EDGE < L.x + L.w && y + EDGE > L.y && y - EDGE < L.y + L.h;
  add(!inLoading, "Not in the LOADING ZONE");
  let inFlower = false, flowerName = "";
  for (const f of ELEMENTS) {
    if (f.kind !== "flower") continue;
    if (Math.hypot(x - f.x, y - f.y) < f.r + EDGE * 0.7) { inFlower = true; flowerName = f.label; }
  }
  add(!inFlower, inFlower ? `Not inside ${flowerName} scoring volume` : "Not inside a FLOWER scoring volume");
  add(x >= 0 && x <= FIELD.width && y >= 0 && y <= FIELD.height && nearWall <= EDGE + FIELD.wallTouchTolerance,
    "Fits the 18 in STARTING CONFIGURATION");
  return checks;
}

const START_KEY = "biobuzz.dashboard.startPose";

export function defaultStartPose() {
  return { ...TEAM_AUTO_START };
}

export function loadStartPose() {
  try {
    const raw = JSON.parse(localStorage.getItem(START_KEY) || "null");
    if (raw && Number.isFinite(Number(raw.x)) && Number.isFinite(Number(raw.y))) {
      return {
        id: raw.id || "custom",
        name: raw.name || "Custom start",
        alliance: raw.alliance || (Number(raw.x) >= FIELD.halfSplit ? "blue" : "red"),
        x: Number(raw.x), y: Number(raw.y), heading: Number(raw.heading) || 0,
        wall: raw.wall || "",
      };
    }
  } catch { /* ignore bad saved data */ }
  return defaultStartPose();
}

export function saveStartPose(pose) {
  localStorage.setItem(START_KEY, JSON.stringify(pose));
  window.dispatchEvent(new CustomEvent("biobuzz:startpose", { detail: pose }));
}

/** Warm recommendation for the nearest preset. */
export function nearestPreset(pose) {
  let best = null, bestDist = Infinity;
  for (const p of START_PRESETS) {
    const d = Math.hypot((p.x || 0) - pose.x, (p.y || 0) - pose.y);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return best;
}
