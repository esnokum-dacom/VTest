import { sql, session } from "./_lib.js";

export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const id = await session(req);
  if (!id) return res.status(401).json({ error: "not logged in" });
  const [user] = await sql`SELECT id, name, avatar FROM discord_users WHERE id = ${id}`;
  res.json(user);
};
