import { sql } from "./_lib.js";
import { renderOrnament } from "./_ornament.js";

export default async (req, res) => {
  const { id } = req.query;
  if (typeof id !== "string" || !/^\d{1,20}$/.test(id)) return res.status(400).end();

  const [user] = await sql`SELECT id, avatar FROM discord_users WHERE id = ${id}`;
  if (!user) return res.status(404).end();

  try {
    const png = await renderOrnament(user);
    res.setHeader("Content-Type", "image/png");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=604800, stale-while-revalidate=86400");
    res.send(png);
  } catch (e) {
    console.error("ornament render failed:", e);
    res.status(502).end();
  }
};
