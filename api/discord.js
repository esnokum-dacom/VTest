import crypto from "node:crypto";
import { redirectUri } from "./_lib.js";

export default (req, res) => {
  const state = crypto.randomBytes(16).toString("hex");
  const query = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: "identify",
    state,
  });
  res.setHeader("Set-Cookie", `oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=600`);
  res.redirect(302, `https://discord.com/oauth2/authorize?${query}`);
};
