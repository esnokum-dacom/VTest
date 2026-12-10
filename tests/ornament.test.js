import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { renderOrnament } from "../api/_ornament.js";

const redAvatar = async () => {
  const png = await sharp({
    create: { width: 16, height: 16, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } },
  })
    .png()
    .toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
};

test("renders a 512x512 PNG with the avatar inside the bauble", async () => {
  const png = await renderOrnament({ id: "123456789012345678", avatar: await redAvatar() });
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), 512);
  assert.equal(png.readUInt32BE(20), 512);

  // Centre of the bauble must be the avatar color, not the white ball.
  const { data, info } = await sharp(png)
    .extract({ left: 256, top: 300, width: 1, height: 1 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.channels, 4);
  const [r, g, b] = data;
  assert.ok(r > 200 && g < 70 && b < 70, `centre pixel was rgb(${r},${g},${b})`);
});
