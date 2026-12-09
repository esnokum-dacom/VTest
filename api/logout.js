import { post, clearCookie } from "./_lib.js";

export default (req, res) => {
  if (!post(req, res)) return;
  res.setHeader("Set-Cookie", clearCookie);
  res.json({ ok: true });
};
