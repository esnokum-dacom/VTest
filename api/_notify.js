import { sql } from "./_lib.js";
import { buildJoinNotice } from "./_notice.js";

const TIMEOUT = 3000;

/**
 * Post a first-join announcement to Discord.
 * Returns the created message, or null when announcements are disabled.
 * Throws on Discord/network failure so callers can log it.
 */
export const announceJoin = async (user, { force = false } = {}) => {
  const channel = process.env.DISCORD_ANNOUNCE_CHANNEL_ID;
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!force && process.env.TREE_ANNOUNCE === "off") return null;
  if (!channel || !token) {
    console.warn("join announcement skipped: missing DISCORD_ANNOUNCE_CHANNEL_ID or DISCORD_BOT_TOKEN");
    return null;
  }

  const users = await sql`SELECT id, name, avatar, seq FROM discord_users ORDER BY seq NULLS LAST, id`;
  const payload = buildJoinNotice({
    user,
    users,
    pageUrl: process.env.APP_URL ?? "",
    roleId: process.env.TREE_PING_ROLE_ID ?? "",
  });

  const res = await fetch(`https://discord.com/api/v10/channels/${channel}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bot ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(TIMEOUT),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`discord ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json();
};
