import { sql, init, cookie, redirectUri } from "./_lib.js";

const clearState = "oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=0";

const avatarUrl = (u) =>
  u.avatar
    ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${u.avatar.startsWith("a_") ? "gif" : "png"}?size=128`
    : `https://cdn.discordapp.com/embed/avatars/${(BigInt(u.id) >> 22n) % 6n}.png`;

export default async (req, res) => {
  const { code, state, error } = req.query;
  if (error) return res.redirect(302, "/");
  const saved = (req.headers.cookie || "").match(/oauth_state=([a-f0-9]+)/)?.[1];
  if (typeof code !== "string" || !state || state !== saved)
    return res.status(400).send("invalid state");

  const token = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      client_secret: process.env.DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  });
  if (!token.ok) return res.status(502).send("discord token exchange failed");
  const { access_token } = await token.json();

  const me = await fetch("https://discord.com/api/users/@me", {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  if (!me.ok) return res.status(502).send("discord profile fetch failed");
  const u = await me.json();

  await init();
  await sql`INSERT INTO discord_users(id, name, avatar)
    VALUES(${u.id}, ${u.global_name || u.username}, ${avatarUrl(u)})
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, avatar = EXCLUDED.avatar`;

  res.setHeader("Set-Cookie", [cookie(u.id), clearState]);
  res.redirect(302, "/");
};
