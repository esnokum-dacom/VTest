import crypto from "node:crypto";
import { sql, init, hash, valid, post, cookie } from "./_lib.js";

export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!post(req, res)) return;
  const { username, password } = req.body ?? {};
  if (!valid(username, password)) return res.status(401).json({ error: "invalid credentials" });
  await init();
  const [row] = await sql`SELECT salt, hash FROM users WHERE username = ${username}`;
  const ok = row && crypto.timingSafeEqual(
    Buffer.from(hash(password, row.salt), "hex"),
    Buffer.from(row.hash, "hex")
  );
  if (!ok) return res.status(401).json({ error: "invalid credentials" });
  res.setHeader("Set-Cookie", cookie(username));
  res.json({ ok: true });
};
