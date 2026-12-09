import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";

export const sql = neon(process.env.DATABASE_URL);

let ready;
export const init = () =>
  (ready ??= sql`CREATE TABLE IF NOT EXISTS discord_users(
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    avatar TEXT NOT NULL
  )`.catch((e) => { ready = undefined; throw e; }));

export const redirectUri = `${process.env.APP_URL}/api/callback`;

export const avatarUrl = (u) =>
  u.avatar
    ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${u.avatar.startsWith("a_") ? "gif" : "png"}?size=128`
    : `https://cdn.discordapp.com/embed/avatars/${(BigInt(u.id) >> 22n) % 6n}.png`;

export const post = (req, res) =>
  req.method === "POST" || (res.status(405).json({ error: "method not allowed" }), false);

const sign = (v) =>
  crypto.createHmac("sha256", process.env.SESSION_SECRET).update(v).digest("hex");

const WEEK = 7 * 24 * 3600;

export const cookie = (id) => {
  const p = Buffer.from(JSON.stringify({ u: id, e: Date.now() + WEEK * 1000 })).toString("base64url");
  return `sid=${p}.${sign(p)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${WEEK}`;
};

export const clearCookie = "sid=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0";

export const session = (req) => {
  const t = (req.headers.cookie || "").match(/sid=([\w.-]+)/)?.[1];
  const [p, s] = (t || "").split(".");
  if (!p || !s) return null;
  const a = Buffer.from(s);
  const b = Buffer.from(sign(p));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const d = JSON.parse(Buffer.from(p, "base64url").toString());
  return d.e > Date.now() ? d.u : null;
};
