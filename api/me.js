import { sql, init, session } from "./_lib.js";

export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const id = session(req);
  if (!id) return res.status(401).json({ error: "not logged in" });
  await init();
  const [user] = await sql`SELECT name, avatar FROM discord_users WHERE id = ${id}`;
  if (!user) return res.status(401).json({ error: "not logged in" });
  res.json(user);
};
