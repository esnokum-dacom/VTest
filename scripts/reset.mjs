import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .map((l) => l.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].replace(/^["']|["']$/g, "")])
);

const secret = process.env.RESET_SECRET || env.RESET_SECRET;
if (!secret) {
  console.error("RESET_SECRET is missing from .env.local");
  process.exit(1);
}

const base = (process.env.APP_URL || env.APP_URL || "https://dbw-plum.vercel.app").replace(/\/+$/, "");
const dry = process.argv.includes("--dry");

const res = await fetch(`${base}/api/reset${dry ? "?dry=1" : ""}`, {
  method: "POST",
  headers: { Authorization: `Bearer ${secret}` },
});
const text = await res.text();
console.log(`HTTP ${res.status}`, text);
if (!res.ok) process.exit(1);
