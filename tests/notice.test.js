import test from "node:test";
import assert from "node:assert/strict";
import { assignFloors } from "../public/tree.js";
import { buildJoinNotice, memberTag } from "../api/_notice.js";

const crowd = (n) =>
  Array.from({ length: n }, (_, i) => ({
    id: String(1000 + i),
    name: `Member ${i + 1}`,
    avatar: `https://cdn.example/avatar/${i}.png`,
    seq: i + 1,
  }));

test("content and embed describe the new member", () => {
  const users = crowd(9);
  const user = users[8];
  const payload = buildJoinNotice({ user, users, pageUrl: "https://tree.example/" });
  const [embed] = payload.embeds;

  assert.equal(payload.content, "🎄 **Member 9#9** is in the tree!");
  assert.equal(embed.title, "Member 9#9 joined the tree");
  assert.equal(embed.url, "https://tree.example");
  assert.equal(embed.fields[0].value, "9");
  assert.ok(embed.image.url.startsWith("https://tree.example/api/ornament?id=1008&n=9"));
  assert.equal(payload.components[0].components[0].url, "https://tree.example");
  assert.equal(payload.component, undefined);
});

test("floor and ornament position match the tree assignment", () => {
  const users = crowd(30);
  const user = users[24];
  const floors = assignFloors(users);
  const floorIndex = floors.findIndex((f) => f.some((u) => u.id === user.id));
  const position = floors[floorIndex].findIndex((u) => u.id === user.id) + 1;
  const payload = buildJoinNotice({ user, users, pageUrl: "https://tree.example" });
  assert.equal(
    payload.embeds[0].description,
    `Floor **${floorIndex + 1}** · Ornament **${position}** of **${floors[floorIndex].length}**`
  );
  assert.equal(payload.embeds[0].fields[1].value, String(floors.filter((f) => f.length).length));
});

test("without a page URL there is no image or link button", () => {
  const users = crowd(3);
  const payload = buildJoinNotice({ user: users[0], users });
  assert.equal(payload.embeds[0].image, undefined);
  assert.equal(payload.embeds[0].url, undefined);
  assert.equal(payload.components, undefined);
});

test("only the configured role can be pinged", () => {
  const users = crowd(2);
  const payload = buildJoinNotice({ user: users[1], users, roleId: "123456789" });
  assert.equal(payload.content, "<@&123456789> 🎄 **Member 2#2** is in the tree!");
  assert.deepEqual(payload.allowed_mentions, { parse: [], roles: ["123456789"] });
});

test("display names are markdown-escaped and single-line", () => {
  const users = crowd(2);
  users[1].name = "@everyone **bad**\nname";
  const payload = buildJoinNotice({ user: users[1], users });
  assert.ok(payload.content.includes("@everyone \\*\\*bad\\*\\* name"));
  assert.ok(!payload.content.includes("\n"));
  assert.deepEqual(payload.allowed_mentions, { parse: [], roles: [] });
});

test("members without a join number still get a sensible tag", () => {
  const users = crowd(2).map(({ seq, ...u }) => u);
  assert.equal(memberTag(users[0]), "Member 1");
  const payload = buildJoinNotice({ user: users[0], users, pageUrl: "https://tree.example" });
  assert.equal(payload.embeds[0].image, undefined);
  assert.equal(payload.content, "🎄 **Member 1** is in the tree!");
});
