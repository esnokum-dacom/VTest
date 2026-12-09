import { sql, init, session } from "./_lib.js";

export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!session(req)) return res.status(401).json({ error: "not logged in" });
  await init();
  const rows = await sql`SELECT COALESCE(display_name, split_part(username, '@', 1)) AS name FROM users ORDER BY id`;
  res.json({ users: rows.map((r) => r.name) });
};
