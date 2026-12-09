import { sql, init, session } from "./_lib.js";

export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!session(req)) return res.status(401).json({ error: "not logged in" });
  await init();
  const users = await sql`SELECT name, avatar FROM discord_users ORDER BY name`;
  res.json({ users });
};
