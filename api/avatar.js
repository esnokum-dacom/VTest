import { sql, session, avatarUrl } from "./_lib.js";

const load = (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(8000) });

const heal = async (id) => {
  const r = await load(`https://discord.com/api/v10/users/${id}`, {
    headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
  });
  if (!r.ok) return null;
  const u = await r.json();
  const avatar = avatarUrl(u);
  await sql`UPDATE discord_users SET name = ${u.global_name || u.username}, avatar = ${avatar} WHERE id = ${id}`;
  return avatar;
};

export default async (req, res) => {
  if (!(await session(req))) return res.status(401).end();
  const { id } = req.query;
  if (typeof id !== "string" || !/^\d{1,20}$/.test(id)) return res.status(400).end();
  const [row] = await sql`SELECT avatar FROM discord_users WHERE id = ${id}`;
  if (!row) return res.status(404).end();

  let img = await load(row.avatar);
  if (!img.ok) {
    const fresh = await heal(id);
    img = fresh ? await load(fresh) : img;
  }
  const type = img.headers.get("content-type") || "";
  if (!img.ok || !type.startsWith("image/")) return res.status(502).end();

  res.setHeader("Content-Type", type);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, max-age=3600");
  res.send(Buffer.from(await img.arrayBuffer()));
};
