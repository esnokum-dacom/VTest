import { sql } from "./_lib.js";
import { announceJoin } from "./_notify.js";

// Protected preview: sends a real announcement for an existing member.
// Usage: GET /api/announce-test  (Authorization: Bearer $CRON_SECRET)
export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: "unauthorized" });
  }

  const id = typeof req.query.id === "string" ? req.query.id : "";
  const [user] = id
    ? await sql`SELECT id, name, avatar, seq FROM discord_users WHERE id = ${id}`
    : await sql`SELECT id, name, avatar, seq FROM discord_users ORDER BY seq NULLS LAST, id LIMIT 1`;
  if (!user) return res.status(404).json({ error: "no users to announce" });

  try {
    const message = await announceJoin(user, { force: true });
    res.json({
      ok: Boolean(message),
      user: { name: user.name, seq: user.seq },
      message_id: message?.id ?? null,
    });
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
};
