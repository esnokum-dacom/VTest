import crypto from "node:crypto";
import { sql, init, hash, valid, post } from "./_lib.js";

export default async (req, res) => {
  if (!post(req, res)) return;
  const { username, password } = req.body ?? {};
  if (!valid(username, password))
    return res.status(400).json({ error: "username 3-32 chars, password 8-128 chars" });
  await init();
  const salt = crypto.randomBytes(16).toString("hex");
  try {
    await sql`INSERT INTO users(username, salt, hash) VALUES(${username}, ${salt}, ${hash(password, salt)})`;
  } catch (e) {
    if (e.code !== "23505") throw e;
    return res.status(409).json({ error: "username taken" });
  }
  res.status(201).json({ ok: true });
};
