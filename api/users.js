import { sql, session } from "./_lib.js";

export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!(await session(req))) return res.status(401).json({ error: "not logged in" });
  const users = await sql`SELECT id, name, avatar FROM discord_users ORDER BY name`;
  res.json({ users });
};
