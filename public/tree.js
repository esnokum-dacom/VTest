/**
 * Tree model and ornament layout.
 * Pure functions with no DOM access, so they run in the browser and in node:test.
 *
 * Floor rules:
 *  - A floor never holds more than HARD_CAP (8) people.
 *  - Each arrival joins a random floor that still has room.
 *  - As soon as the newest floor reaches SOFT_CAP (6), the next floor is
 *    opened below it, so the tree grows before a floor is completely full.
 *  - The trailing empty floor is kept: it is the "next floor" placeholder.
 *
 * Everything is seeded from the user ids, so the same crowd always produces
 * the same tree across reloads, and a floor only re-layouts when its own
 * membership or width changes.
 */

export const SOFT_CAP = 6;
export const HARD_CAP = 8;
export const TOP_RATIO = 0.45; // tier top width relative to its base

/** FNV-1a: stable string -> 32-bit seed. */
export const seedFrom = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** mulberry32: small, fast, deterministic PRNG. */
export const random = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Distribute users (expected pre-sorted by id) into floors. */
export const assignFloors = (users) => {
  const rand = random(seedFrom(users.map((u) => u.id).join("|")));
  const floors = [[]];
  for (const user of users) {
    const open = floors.filter((f) => f.length < HARD_CAP);
    const floor = open[Math.floor(rand() * open.length)];
    floor.push(user);
    if (floors[floors.length - 1].length >= SOFT_CAP) floors.push([]);
  }
  return floors;
};

/**
 * Try to fit `count` circles of `radius` inside one tier without overlap.
 * The tier is a trapezoid: base `width`, top `width * TOP_RATIO`, given height.
 * Returns center points, or null when the tier is too small.
 */
const place = (count, width, height, radius, gap, rand) => {
  const bottomHalf = width / 2;
  const topHalf = (width * TOP_RATIO) / 2;
  const slope = (bottomHalf - topHalf) / height;
  // Exact distance from a center to either slanted edge must be >= radius.
  const inset = radius * Math.hypot(1, slope);
  const yMin = radius + 4;
  const yMax = height - radius - 4;
  if (yMax <= yMin) return null;

  const placed = [];
  const fits = (x, y, minDist) =>
    placed.every((p) => Math.hypot(p.x - x, p.y - y) >= minDist);

  for (let i = 0; i < count; i++) {
    let spot = null;
    // Rejection sampling; the gap relaxes (never below touching) on retries.
    for (let attempt = 0; attempt < 250 && !spot; attempt++) {
      const minDist = 2 * radius + (attempt < 150 ? gap : gap / 2);
      const y = yMin + rand() * (yMax - yMin);
      const maxOffset = topHalf + slope * y - inset;
      if (maxOffset < 0) continue;
      const x = width / 2 + (rand() * 2 - 1) * maxOffset;
      if (fits(x, y, minDist)) spot = { x, y };
    }
    // Deterministic grid sweep as a backstop for crowded tiers.
    if (!spot) {
      const step = Math.max(4, radius / 2);
      for (let y = yMin; y <= yMax && !spot; y += step) {
        const maxOffset = topHalf + slope * y - inset;
        for (let x = width / 2 - maxOffset; x <= width / 2 + maxOffset && !spot; x += step) {
          if (maxOffset >= 0 && fits(x, y, 2 * radius + 1)) spot = { x, y };
        }
      }
    }
    if (!spot) return null;
    placed.push(spot);
  }
  return placed;
};

/**
 * Layout one floor. Grows the tier taller rather than ever overlapping.
 * Returns { height, positions: [{ id, x, y }] } in tier-local pixels.
 */
export const layoutFloor = (users, { width, height = 150, radius = 26, gap = 10, seed = 1 } = {}) => {
  if (!users.length) return { height, positions: [] };
  const rand = random(seed);
  let h = height;
  for (let attempt = 0; attempt < 8; attempt++) {
    const spots = place(users.length, width, h, radius, gap, rand);
    if (spots) {
      return { height: h, positions: users.map((u, i) => ({ id: u.id, ...spots[i] })) };
    }
    h = Math.round(h * 1.3);
  }
  // Degenerate sizes (tiny width): stack in a column. Still zero overlap.
  const step = 2 * radius + gap;
  return {
    height: users.length * step + 2 * radius,
    positions: users.map((u, i) => ({ id: u.id, x: width / 2, y: radius + step * (i + 1) })),
  };
};
