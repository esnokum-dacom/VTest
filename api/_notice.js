import { assignFloors } from "../public/tree.js";

const ACCENT = 0x177a4c;

const clean = (name) =>
  String(name ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/([*_~`|\\])/g, "\\$1")
    .trim()
    .slice(0, 80) || "Someone";

export const memberTag = (user) => `${clean(user.name)}${user.seq ? `#${user.seq}` : ""}`;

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
