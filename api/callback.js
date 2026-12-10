import { sql, init, createSession, redirectUri, avatarUrl } from "./_lib.js";
import { announceJoin } from "./_notify.js";

const clearState = "oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=0";

const get = async (url, options) => {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${new URL(url).pathname} ${r.status}`);
  return r.json();
};

const fail = (res) => {
  res.setHeader("Set-Cookie", clearState);
  res.redirect(302, "/?error=login");
};

export default async (req, res) => {
  const { code, state, error } = req.query;
  if (error) return res.redirect(302, "/");
  const saved = (req.headers.cookie || "").match(/oauth_state=([a-f0-9]+)/)?.[1];
  if (typeof code !== "string" || !state || state !== saved) return fail(res);

  try {
    const { access_token } = await get("https://discord.com/api/oauth2/token", {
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
    const u = await get("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${access_token}` },
    });

    await init();
    const name = u.global_name || u.username;
    const avatar = avatarUrl(u);
    const [created] = await sql`INSERT INTO discord_users(id, name, avatar)
      VALUES(${u.id}, ${name}, ${avatar})
      ON CONFLICT (id) DO NOTHING
      RETURNING id`;

    if (created) {
      const [user] = await sql`SELECT id, name, avatar, seq FROM discord_users WHERE id = ${u.id}`;
      try {
        await announceJoin(user);
      } catch (e) {
        // Never fail a login because the announcement failed.
        console.error("join announcement failed:", e.message);
      }
    } else {
      await sql`UPDATE discord_users SET name = ${name}, avatar = ${avatar} WHERE id = ${u.id}`;
    }

    res.setHeader("Set-Cookie", [await createSession(u.id), clearState]);
    res.redirect(302, "/");
  } catch (e) {
    console.error("login failed:", e);
    fail(res);
  }
};
