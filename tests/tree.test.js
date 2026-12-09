import test from "node:test";
import assert from "node:assert/strict";
import {
  SOFT_CAP,
  HARD_CAP,
  TOP_RATIO,
  assignFloors,
  layoutFloor,
  random,
  seedFrom,
} from "../public/tree.js";

const crowd = (n) => Array.from({ length: n }, (_, i) => ({ id: String(1000 + i), name: `u${i}` }));

test("random is deterministic and within [0, 1)", () => {
  const a = random(seedFrom("abc"));
  const b = random(seedFrom("abc"));
  for (let i = 0; i < 100; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
});

test("empty tree has one empty floor", () => {
  assert.deepEqual(assignFloors([]), [[]]);
});

test("no floor ever exceeds the hard cap, users kept exactly once", () => {
  for (const n of [1, 5, 6, 7, 8, 9, 20, 50, 129, 300]) {
    const users = crowd(n);
    const floors = assignFloors(users);
    const flat = floors.flat();
    assert.equal(flat.length, n, `n=${n}`);
    assert.equal(new Set(flat.map((u) => u.id)).size, n, `n=${n} duplicates`);
    for (const floor of floors) assert.ok(floor.length <= HARD_CAP, `n=${n} overflow`);
  }
});

test("a floor at 6+ always has a newer floor below it", () => {
  for (let n = 0; n <= 120; n++) {
    const floors = assignFloors(crowd(n));
    floors.forEach((floor, i) => {
      if (floor.length >= SOFT_CAP) assert.ok(i < floors.length - 1, `n=${n} floor ${i}`);
    });
    assert.ok(floors[floors.length - 1].length < SOFT_CAP, `n=${n} newest floor`);
  }
});

test("up to 5 users share one floor; the 6th opens the next", () => {
  assert.equal(assignFloors(crowd(5)).length, 1);
  const floors = assignFloors(crowd(6));
  assert.equal(floors.length, 2);
  assert.equal(floors[0].length, 6);
  assert.deepEqual(floors[1], []);
});

test("assignment is deterministic and independent of input order", () => {
  const users = crowd(40);
  const shuffled = [...users].sort((a, b) => a.id.localeCompare(b.id));
  const ids = (floors) => floors.map((f) => f.map((u) => u.id));
  assert.deepEqual(ids(assignFloors(users)), ids(assignFloors([...users])));
  assert.deepEqual(ids(assignFloors(users)), ids(assignFloors(shuffled)));
});

test("ornaments never overlap, even at degenerate widths", () => {
  const radius = 26;
  for (const width of [40, 90, 160, 220, 320, 520]) {
    for (let n = 1; n <= HARD_CAP; n++) {
      const users = crowd(n);
      const { positions } = layoutFloor(users, { width, radius, seed: seedFrom(`${width}:${n}`) });
      assert.equal(positions.length, n);
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const d = Math.hypot(positions[i].x - positions[j].x, positions[i].y - positions[j].y);
          assert.ok(d >= 2 * radius - 1e-9, `width=${width} n=${n} overlap ${d}`);
        }
      }
    }
  }
});

test("ornaments stay inside their tier at normal widths", () => {
  const radius = 26;
  for (const width of [240, 320, 480]) {
    for (let n = 1; n <= HARD_CAP; n++) {
      const users = crowd(n);
      const { height, positions } = layoutFloor(users, { width, radius, seed: seedFrom(`in:${width}:${n}`) });
      const topHalf = (width * TOP_RATIO) / 2;
      const slope = (width / 2 - topHalf) / height;
      const inset = radius * Math.hypot(1, slope);
      for (const p of positions) {
        assert.ok(p.y >= radius && p.y <= height - radius, `y=${p.y} h=${height}`);
        const half = topHalf + slope * p.y;
        assert.ok(Math.abs(p.x - width / 2) <= half - inset + 1e-6, `width=${width} n=${n} escaped`);
      }
    }
  }
});

test("layout is deterministic for the same floor and seed", () => {
  const users = crowd(8);
  const a = layoutFloor(users, { width: 300, seed: 42 });
  const b = layoutFloor(users, { width: 300, seed: 42 });
  assert.deepEqual(a, b);
});
