import { assignFloors, layoutFloor, seedFrom, TOP_RATIO } from "./tree.js";

const $ = (id) => document.getElementById(id);

const RADIUS = 26; // ornament outer radius in px (44px avatar + ring)
const GAP = 10;
const BASE_HEIGHT = 150;

const ACCENTS = [
  ["Evergreen", "#177a4c"],
  ["Cranberry", "#c62f3b"],
  ["Gold", "#a87b1f"],
  ["Ice blue", "#2f6f8f"],
  ["Plum", "#6d4c90"],
];

// Floors are keyed by their membership, so a re-render or resize never
// recreates an <img> (no refetch, no flicker) — only transforms change.
const state = { users: [], floors: [], rendered: new Map() };

/* ---------- accent color ---------- */

const setAccent = (value) => {
  document.documentElement.style.setProperty("--accent", value);
  localStorage.setItem("accent", value);
  for (const btn of $("accents").children) {
    btn.setAttribute("aria-pressed", String(btn.dataset.value === value));
  }
};

const initAccents = () => {
  const buttons = ACCENTS.map(([name, value]) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "swatch";
    btn.dataset.value = value;
    btn.style.setProperty("--swatch", value);
    btn.setAttribute("aria-label", `${name} accent`);
    btn.title = name;
    btn.onclick = () => setAccent(value);
    return btn;
  });
  $("accents").replaceChildren(...buttons);
  const saved = localStorage.getItem("accent");
  setAccent(ACCENTS.some(([, v]) => v === saved) ? saved : ACCENTS[0][1]);
};

/* ---------- theme (black / white) ---------- */

const applyTheme = (theme, persist = true) => {
  const dark = theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  if (persist) {
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      /* storage may be unavailable */
    }
  }
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  const btn = $("theme");
  btn.setAttribute("aria-label", label);
  btn.title = label;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? "#0d1012" : "#f2f5f7";
};

const initTheme = () => {
  const dark = document.documentElement.dataset.theme === "dark";
  applyTheme(dark ? "dark" : "light", false);
  $("theme").onclick = () => {
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  };
};

/* ---------- snow (CSS-only animation, JS only sprinkles the flakes) ---------- */

const buildSnow = () => {
  const flakes = Array.from({ length: 34 }, () => {
    const flake = document.createElement("i");
    flake.style.setProperty("--x", `${Math.random() * 100}%`);
    flake.style.setProperty("--size", `${3 + Math.random() * 4}px`);
    flake.style.setProperty("--duration", `${9 + Math.random() * 11}s`);
    flake.style.setProperty("--delay", `${-Math.random() * 20}s`);
    flake.style.setProperty("--drift", `${(Math.random() * 2 - 1) * 46}px`);
    return flake;
  });
  $("snow").replaceChildren(...flakes);
};

/* ---------- avatars ---------- */

const setAvatar = (img, user) => {
  img.onerror = () => {
    if (img.dataset.fallback) {
      img.remove(); // the initial letter underneath stays visible
      return;
    }
    img.dataset.fallback = "1";
    img.src = `/api/avatar?id=${encodeURIComponent(user.id)}`;
  };
  img.src = user.avatar;
};

const avatarImg = (user, size) => {
  const img = document.createElement("img");
  img.alt = "";
  img.width = size;
  img.height = size;
  img.decoding = "async";
  img.loading = "lazy";
  setAvatar(img, user);
  return img;
};

/* ---------- tree DOM ---------- */

const createOrnament = (user, index) => {
  const node = document.createElement("button");
  node.type = "button";
  node.className = "ornament";
  node.setAttribute("aria-label", user.name);
  node.style.animationDelay = `${index * 70}ms`;

  const initial = document.createElement("span");
  initial.className = "initial";
  initial.textContent = (user.name || "?").trim().charAt(0).toUpperCase();

  const tip = document.createElement("span");
  tip.className = "tip";
  tip.textContent = user.seq ? `${user.name} · #${user.seq}` : user.name;

  node.append(initial, avatarImg(user, 44), tip);
  return node;
};

const createFloor = (users, key) => {
  const root = document.createElement("div");
  root.className = "floor";

  const tier = document.createElement("div");
  tier.className = "tier";
  const top = TOP_RATIO * 50;
  tier.style.clipPath = `polygon(${50 - top}% 0, ${50 + top}% 0, 100% 100%, 0 100%)`;

  const lights = document.createElement("div");
  lights.className = "lights";
  lights.setAttribute("aria-hidden", "true");

  const ornaments = new Map();
  users.forEach((user, i) => {
    const node = createOrnament(user, i);
    ornaments.set(user.id, node);
    root.append(node);
  });

  root.append(tier, lights);
  return { root, lights, ornaments, users, key, index: 0, lightCount: -1 };
};

const renderTree = () => {
  state.floors = assignFloors(state.users);
  const occupied = state.floors.filter((f) => f.length).length;
  const people = state.users.length;
  $("summary").textContent = people
    ? `${people} ${people === 1 ? "person" : "people"} · ${occupied} ${occupied === 1 ? "floor" : "floors"}`
    : "No one has joined yet — be the first ornament.";
  $("empty").hidden = people > 0;

  const container = $("floors");
  const seen = new Set();

  state.floors.forEach((users, index) => {
    const key = users.map((u) => u.id).join(",") || "next-floor";
    seen.add(key);
    let entry = state.rendered.get(key);
    if (!entry) {
      entry = createFloor(users, key);
      state.rendered.set(key, entry);
    }
    entry.index = index;
    entry.root.classList.toggle("floor--empty", users.length === 0);
    container.append(entry.root); // reorders existing nodes without rebuilding them
  });

  for (const [key, entry] of state.rendered) {
    if (!seen.has(key)) {
      entry.root.remove();
      state.rendered.delete(key);
    }
  }
  layout();
};

const layout = () => {
  const stageWidth = $("tree").clientWidth;
  if (!stageWidth) return;

  for (const entry of state.rendered.values()) {
    const { root, users, ornaments, lights } = entry;
    const width = Math.max(200, Math.min(stageWidth, 236 + entry.index * 58));
    root.style.width = `${width}px`;

    if (!users.length) {
      root.style.height = "72px";
      lights.replaceChildren();
      entry.lightCount = 0;
      continue;
    }

    const { height, positions } = layoutFloor(users, {
      width,
      height: BASE_HEIGHT,
      radius: RADIUS,
      gap: GAP,
      seed: seedFrom(entry.key),
    });
    root.style.height = `${height}px`;

    for (const p of positions) {
      const node = ornaments.get(p.id);
      if (node) node.style.transform = `translate(${p.x - RADIUS}px, ${p.y - RADIUS}px)`;
    }

    const count = Math.max(3, Math.round(width / 54));
    if (entry.lightCount !== count) {
      const dots = Array.from({ length: count }, (_, i) => {
        const dot = document.createElement("i");
        dot.style.left = `${((i + 0.5) / count) * 100}%`;
        dot.style.animationDelay = `${(i % 5) * 0.45}s`;
        return dot;
      });
      lights.replaceChildren(...dots);
      entry.lightCount = count;
    }
  }
};

let queued = false;
const scheduleLayout = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    layout();
  });
};

/* ---------- session / data ---------- */

const show = (member) => {
  $("guest").hidden = member;
  $("member").hidden = !member;
  $("member-chip").hidden = !member;
};

const refresh = async () => {
  try {
    const res = await fetch("/api/tree", { headers: { Accept: "application/json" } });
    if (res.status === 401) {
      state.users = [];
      show(false);
      return;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { me, users } = await res.json();
    state.users = users;
    show(true);
    setAvatar($("avatar"), me);
    $("who").textContent = me.name;
    renderTree();
  } catch {
    $("msg").textContent = "Could not load the tree. Check your connection and reload.";
  } finally {
    $("loading").hidden = true;
  }
};

/* ---------- boot ---------- */

$("logout").onclick = async () => {
  await fetch("/api/logout", { method: "POST" });
  state.rendered.forEach((entry) => entry.root.remove());
  state.rendered.clear();
  $("floors").replaceChildren();
  refresh();
};

if (new URLSearchParams(location.search).has("error")) {
  $("msg").textContent = "Login failed, please try again.";
  history.replaceState(null, "", "/");
}

// Pause all animation work while the tab is hidden.
document.addEventListener("visibilitychange", () => {
  document.body.classList.toggle("paused", document.hidden);
});

new ResizeObserver(scheduleLayout).observe($("tree"));

initTheme();
initAccents();
buildSnow();
refresh();
