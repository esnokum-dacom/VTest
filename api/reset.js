import { sql, init } from "./_lib.js";

export default async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.RESET_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: "unauthorized" });
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "use POST" });
  }

  await init();
  const before = await sql`SELECT count(*)::int AS n FROM discord_users`;
  if (req.query.dry === "1") {
    return res.json({ dry: true, users: before[0].n });
  }

  await sql`TRUNCATE TABLE sessions, discord_users CASCADE`;
  await sql`ALTER SEQUENCE discord_users_seq RESTART WITH 1`;
  return res.json({ ok: true, removed: before[0].n, remaining: 0, next_seq: 1 });
};
