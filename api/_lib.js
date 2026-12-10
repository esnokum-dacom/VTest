import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";

export const sql = neon(process.env.DATABASE_URL);

let ready;
export const init = () =>
  (ready ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS discord_users(
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      avatar TEXT NOT NULL
    )`;
    await sql`ALTER TABLE discord_users ADD COLUMN IF NOT EXISTS seq BIGINT`;
    await sql`ALTER TABLE discord_users ADD COLUMN IF NOT EXISTS joined_at TIMESTAMPTZ NOT NULL DEFAULT now()`;
    await sql`CREATE SEQUENCE IF NOT EXISTS discord_users_seq`;
    await sql`ALTER TABLE discord_users ALTER COLUMN seq SET DEFAULT nextval('discord_users_seq')`;
    await sql`UPDATE discord_users SET seq = nextval('discord_users_seq') WHERE seq IS NULL`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS discord_users_seq_unique ON discord_users(seq)`;
    await sql`CREATE TABLE IF NOT EXISTS sessions(
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES discord_users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL
    )`;
    await sql`CREATE TABLE IF NOT EXISTS settings(
      k TEXT PRIMARY KEY,
      v TEXT NOT NULL
    )`;
  })().catch((e) => { ready = undefined; throw e; }));

export const redirectUri = `${process.env.APP_URL}/api/callback`;

export const avatarUrl = (u) =>
  u.avatar
    ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${u.avatar.startsWith("a_") ? "gif" : "png"}?size=128`
    : `https://cdn.discordapp.com/embed/avatars/${(BigInt(u.id) >> 22n) % 6n}.png`;

export const post = (req, res) =>
  req.method === "POST" || (res.status(405).json({ error: "method not allowed" }), false);

const WEEK = 7 * 24 * 3600;
const attrs = "HttpOnly; Secure; SameSite=Lax; Path=/";
const digest = (t) => crypto.createHash("sha256").update(t).digest("hex");
const token = (req) => (req.headers.cookie || "").match(/sid=([a-f0-9]{64})/)?.[1];

export const clearCookie = `sid=; ${attrs}; Max-Age=0`;

export const createSession = async (userId) => {
  const t = crypto.randomBytes(32).toString("hex");
  await sql`DELETE FROM sessions WHERE expires_at < now()`;
  await sql`INSERT INTO sessions(id, user_id, expires_at) VALUES(${digest(t)}, ${userId}, now() + interval '7 days')`;
  return `sid=${t}; ${attrs}; Max-Age=${WEEK}`;
};

export const session = async (req) => {
  const t = token(req);
  if (!t) return null;
  await init();
  const [row] = await sql`SELECT user_id FROM sessions WHERE id = ${digest(t)} AND expires_at > now()`;
  return row?.user_id ?? null;
};

export const destroySession = async (req) => {
  const t = token(req);
  if (!t) return;
  await init();
  await sql`DELETE FROM sessions WHERE id = ${digest(t)}`;
};
