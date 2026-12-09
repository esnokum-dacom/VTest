import { session } from "./_lib.js";

export default (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const username = session(req);
  if (!username) return res.status(401).json({ error: "not logged in" });
  res.json({ username });
};
