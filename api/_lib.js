import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";

export const sql = neon(process.env.DATABASE_URL);

let ready;
export const init = () =>
  (ready ??= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS users(
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      salt TEXT NOT NULL,
      hash TEXT NOT NULL
    )`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name TEXT`;
  })().catch((e) => { ready = undefined; throw e; }));

export const hash = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString("hex");

export const valid = (u, p) =>
  typeof u === "string" && typeof p === "string" &&
  u.length >= 3 && u.length <= 32 && p.length >= 8 && p.length <= 128;

export const post = (req, res) =>
  req.method === "POST" || (res.status(405).json({ error: "method not allowed" }), false);

const sign = (v) =>
  crypto.createHmac("sha256", process.env.SESSION_SECRET).update(v).digest("hex");

const WEEK = 7 * 24 * 3600;

export const cookie = (username) => {
  const p = Buffer.from(JSON.stringify({ u: username, e: Date.now() + WEEK * 1000 })).toString("base64url");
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
