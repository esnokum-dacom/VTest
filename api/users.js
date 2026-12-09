import { sql, init, session } from "./_lib.js";

export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!session(req)) return res.status(401).json({ error: "not logged in" });
  await init();
  const rows = await sql`SELECT display_name AS name FROM users WHERE display_name IS NOT NULL ORDER BY id`;
  res.json({ users: rows.map((r) => r.name) });
};
