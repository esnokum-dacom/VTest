import crypto from "node:crypto";
import { sql, init } from "./_lib.js";

export const getSetting = async (key) => {
  await init();
  const [row] = await sql`SELECT v FROM settings WHERE k = ${key}`;
  return row?.v ?? null;
};

export const setSetting = async (key, value) => {
  await init();
  await sql`INSERT INTO settings(k, v) VALUES(${key}, ${value})
    ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v`;
};

const verify = (body, signature, timestamp) => {
  const key = process.env.DISCORD_PUBLIC_KEY;
  if (!key || !signature || !timestamp) return false;
  try {
    const pub = crypto.createPublicKey({
      key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(key, "hex")]),
      format: "der",
      type: "spki",
    });
    return crypto.verify(null, Buffer.from(timestamp + body), pub, Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c) => {
      data += c;
      if (data.length > 1024 * 64) reject(new Error("too large"));
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });

const reply = (res, payload) => {
  res.setHeader("Content-Type", "application/json");
  res.status(200).send(JSON.stringify(payload));
};

const MANAGE_GUILD = 1n << 5n;
const MANAGE_CHANNELS = 1n << 4n;
const ADMIN = 1n << 3n;

const isMod = (permissions) => {
  try {
    const p = BigInt(permissions || "0");
    return (p & ADMIN) !== 0n || (p & MANAGE_GUILD) !== 0n || (p & MANAGE_CHANNELS) !== 0n;
  } catch {
    return false;
  }
};

export const config = { api: { bodyParser: false } };

export default async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();

  let raw;
  try {
    raw = await readBody(req);
  } catch {
    return res.status(400).end();
  }

  const sig = req.headers["x-signature-ed25519"];
  const ts = req.headers["x-signature-timestamp"];
  if (!verify(raw, sig, ts)) return res.status(401).end();

  let interaction;
  try {
    interaction = JSON.parse(raw);
  } catch {
    return res.status(400).end();
  }

  if (interaction.type === 1) return reply(res, { type: 1 });

  if (interaction.type === 2 && interaction.data?.name === "setchannel") {
    if (!isMod(interaction.member?.permissions)) {
      return reply(res, {
        type: 4,
        data: { content: "You need Manage Server (or Manage Channels) permission to do that.", flags: 64 },
      });
    }

    const opt = (interaction.data.options || []).find((o) => o.name === "channel");
    const channel = opt?.value;
    if (!channel) {
      return reply(res, { type: 4, data: { content: "Pick a channel.", flags: 64 } });
    }

    await setSetting("announce_channel_id", channel);
    return reply(res, {
      type: 4,
      data: { content: `Join announcements will be posted in <#${channel}>.`, flags: 64 },
    });
  }

  return reply(res, { type: 4, data: { content: "Unknown command.", flags: 64 } });
};
