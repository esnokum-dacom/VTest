export const SOFT_CAP = 6;
export const HARD_CAP = 8;
export const TOP_RATIO = 0.45;

export const seedFrom = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

export const random = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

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

const place = (count, width, height, radius, gap, rand) => {
  const bottomHalf = width / 2;
  const topHalf = (width * TOP_RATIO) / 2;
  const slope = (bottomHalf - topHalf) / height;
  const inset = radius * Math.hypot(1, slope);
  const yMin = radius + 4;
  const yMax = height - radius - 4;
  if (yMax <= yMin) return null;

  const placed = [];
  const fits = (x, y, minDist) =>
    placed.every((p) => Math.hypot(p.x - x, p.y - y) >= minDist);

  for (let i = 0; i < count; i++) {
    let spot = null;
    for (let attempt = 0; attempt < 250 && !spot; attempt++) {
      const minDist = 2 * radius + (attempt < 150 ? gap : gap / 2);
      const y = yMin + rand() * (yMax - yMin);
      const maxOffset = topHalf + slope * y - inset;
      if (maxOffset < 0) continue;
      const x = width / 2 + (rand() * 2 - 1) * maxOffset;
      if (fits(x, y, minDist)) spot = { x, y };
    }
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
  const step = 2 * radius + gap;
  return {
    height: users.length * step + 2 * radius,
    positions: users.map((u, i) => ({ id: u.id, x: width / 2, y: radius + step * (i + 1) })),
  };
};
