import { post, destroySession, clearCookie } from "./_lib.js";

export default async (req, res) => {
  if (!post(req, res)) return;
  await destroySession(req);
  res.setHeader("Set-Cookie", clearCookie);
  res.json({ ok: true });
};
