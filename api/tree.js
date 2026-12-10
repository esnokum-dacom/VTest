import { sql, session } from "./_lib.js";

// One round trip for everything the page needs: a single session check,
// then the profile and the user list fetched in parallel.
export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const id = await session(req);
  if (!id) return res.status(401).json({ error: "not logged in" });
  const [[me], users] = await Promise.all([
    sql`SELECT id, name, avatar, seq FROM discord_users WHERE id = ${id}`,
    sql`SELECT id, name, avatar, seq FROM discord_users ORDER BY seq NULLS LAST, id`,
  ]);
  res.json({ me, users });
};
