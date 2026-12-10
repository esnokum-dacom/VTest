import sharp from "sharp";

const SIZE = 512;
const BALL = 190;
const BALL_Y = 300;
const AVATAR = 320;
const BG = "#f2f5f7";
const GREEN = "#177a4c";
const LINE = "#dde5ea";
const SNOW = "#c7d4dd";

const frame = `
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  <rect width="${SIZE}" height="${SIZE}" fill="${BG}"/>
  <g fill="${SNOW}">
    <circle cx="44" cy="86" r="5"/><circle cx="470" cy="62" r="4"/>
    <circle cx="62" cy="300" r="3"/><circle cx="452" cy="330" r="4"/>
    <circle cx="104" cy="436" r="6"/><circle cx="408" cy="150" r="3"/>
    <circle cx="398" cy="438" r="5"/><circle cx="90" cy="180" r="3"/>
  </g>
  <path d="M0 ${SIZE} L0 428 Q84 398 132 472 L132 ${SIZE} Z" fill="${GREEN}" opacity=".16"/>
  <path d="M${SIZE} ${SIZE} L${SIZE} 448 Q430 420 380 486 L380 ${SIZE} Z" fill="${GREEN}" opacity=".11"/>
  <line x1="256" y1="0" x2="256" y2="72" stroke="${GREEN}" stroke-width="4"/>
  <circle cx="256" cy="82" r="12" fill="none" stroke="${GREEN}" stroke-width="6"/>
  <rect x="238" y="96" width="36" height="28" rx="7" fill="${GREEN}"/>
  <circle cx="256" cy="${BALL_Y}" r="${BALL}" fill="#fff" stroke="${LINE}" stroke-width="2"/>
  <circle cx="256" cy="${BALL_Y}" r="172" fill="none" stroke="${GREEN}" stroke-width="10"/>
</svg>`;

const circleMask = (size) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`
  );

const download = async (url) => {
  if (!url) return null;
  const res = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: "follow" });
  if (!res.ok) return null;
  const type = res.headers.get("content-type") || "";
  if (!type.startsWith("image/")) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  return buf.length && buf.length <= 8 * 1024 * 1024 ? buf : null;
};

const avatarImage = async (user) => {
  const fallback = `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(user.id) % 6n)}.png`;
  for (const url of [user.avatar, fallback]) {
    try {
      const raw = await download(url);
      if (!raw) continue;
      return await sharp(raw)
        .resize(AVATAR, AVATAR, { fit: "cover", position: "centre" })
        .composite([{ input: circleMask(AVATAR), blend: "dest-in" }])
        .png()
        .toBuffer();
    } catch {
      /* try the next source */
    }
  }
  return null;
};

/** Compose the 512x512 ornament-card PNG for a user row. */
export const renderOrnament = async (user) => {
  const layers = [];
  const avatar = await avatarImage(user);
  if (avatar) {
    layers.push({
      input: avatar,
      left: Math.round((SIZE - AVATAR) / 2),
      top: Math.round(BALL_Y - AVATAR / 2),
    });
  }
  return sharp(Buffer.from(frame)).composite(layers).png().toBuffer();
};
