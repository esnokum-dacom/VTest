import { sql, init, avatarUrl } from "./_lib.js";

export default async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`)
    return res.status(401).json({ error: "unauthorized" });
  await init();
  const rows = await sql`SELECT id FROM discord_users`;
  let updated = 0;
  let failed = 0;
  for (const { id } of rows) {
    const r = await fetch(`https://discord.com/api/v10/users/${id}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    if (r.status === 429) { failed += rows.length - updated - failed; break; }
    if (!r.ok) { failed++; continue; }
    const u = await r.json();
    await sql`UPDATE discord_users SET name = ${u.global_name || u.username}, avatar = ${avatarUrl(u)} WHERE id = ${id}`;
    updated++;
  }
  res.json({ updated, failed });
};
