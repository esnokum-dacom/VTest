// Pure builders for the "someone joined the tree" Discord message.
// Kept free of DB/env access so it can be unit-tested.

import { assignFloors } from "../public/tree.js";

const ACCENT = 0x177a4c;

const clean = (name) =>
  String(name ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/([*_~`|\\])/g, "\\$1")
    .trim()
    .slice(0, 80) || "Someone";

/** "Onu#7" once the user has a join number. */
export const memberTag = (user) => `${clean(user.name)}${user.seq ? `#${user.seq}` : ""}`;

/**
 * Build the message payload for a first-time join.
 * `users` must be ordered by join number (seq), as /api/tree returns them.
 */
export const buildJoinNotice = ({ user, users, pageUrl = "", roleId = "" } = {}) => {
  const floors = assignFloors(users);
  const index = floors.findIndex((floor) => floor.some((u) => u.id === user.id));
  const floor = index >= 0 ? floors[index] : [user];
  const position = Math.max(1, floor.findIndex((u) => u.id === user.id) + 1);
  const occupied = floors.filter((f) => f.length).length;
  const who = memberTag(user);
  const page = String(pageUrl).replace(/\/+$/, "");

  const embed = {
    color: ACCENT,
    author: { name: "Orphans Christmas Tree" },
    title: `${who} joined the tree`,
    description: `Floor **${index + 1}** · Ornament **${position}** of **${floor.length}**`,
    fields: [
      { name: "People", value: String(users.length), inline: true },
      { name: "Floors", value: String(occupied), inline: true },
    ],
    thumbnail: { url: user.avatar },
    footer: { text: "Orphans Purgatory" },
    timestamp: new Date().toISOString(),
  };

  if (page) {
    embed.url = page;
    if (user.seq) {
      embed.image = {
        url: `${page}/api/ornament?id=${encodeURIComponent(user.id)}&n=${user.seq}`,
      };
    }
  }

  const payload = {
    content: `${roleId ? `<@&${roleId}> ` : ""}🎄 **${who}** is in the tree!`,
    embeds: [embed],
    // Only the configured role may be pinged, never @everyone from a display name.
    allowed_mentions: { parse: [], roles: roleId ? [roleId] : [] },
  };

  if (page) {
    payload.components = [
      {
        type: 1,
        components: [{ type: 2, style: 5, label: "View the tree", url: page }],
      },
    ];
  }
  return payload;
};
