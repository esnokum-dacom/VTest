import crypto from "node:crypto";
import { sql, init, hash, valid, post } from "./_lib.js";

export default async (req, res) => {
  if (!post(req, res)) return;
  const { username, password, name } = req.body ?? {};
  const display = typeof name === "string" ? name.trim() : "";
  if (!valid(username, password) || display.length < 2 || display.length > 32)
    return res.status(400).json({ error: "email 3-32, password 8-128, username 2-32 chars" });
  await init();
  const salt = crypto.randomBytes(16).toString("hex");
  try {
    await sql`INSERT INTO users(username, display_name, salt, hash) VALUES(${username}, ${display}, ${salt}, ${hash(password, salt)})`;
  } catch (e) {
    if (e.code !== "23505") throw e;
    return res.status(409).json({ error: "username taken" });
  }
  res.status(201).json({ ok: true });
};
