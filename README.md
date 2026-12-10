# Orphans Christmas Tree

A small Vercel + Neon app where members sign in with Discord and appear as ornaments on a shared Christmas tree. When someone joins for the first time, a Discord bot posts an announcement in a channel.

## Features

- Discord OAuth2 login (`identify` scope).
- Shared tree page with deterministic floor/ornament layout (up to 8 per floor, a new floor opens once a floor reaches 6).
- Light/dark theme toggle and a selectable accent color.
- Join announcement bot (serverless, no 24/7 process): posts `Name#N is in the tree` with floor/position, counts, and a bauble image.
- `/setchannel` slash command (mods only) to pick the announcement channel from Discord.
- Daily avatar refresh cron (keeps names/avatars in sync).

## Stack

- [Vercel](https://vercel.com) serverless functions (`api/*.js`)
- [Neon](https://neon.tech) Postgres via `@neondatabase/serverless`
- `sharp` for the ornament image
- Plain static frontend in `public/` (no build step)

## Project layout

```text
api/
  discord.js          start Discord OAuth
  callback.js         OAuth callback, upserts the user, announces first-time joins
  tree.js             returns the logged-in user and the member list
  me.js | users.js    session + user endpoints
  logout.js           clear session
  avatar.js           proxied/healed avatar fetch
  ornament.js         512x512 bauble PNG for a member
  announce-test.js    protected endpoint to post a test announcement
  interactions.js     Discord slash-command endpoint (/setchannel)
  reset.js            protected endpoint to wipe users and reset numbering
  refresh.js          cron: refresh Discord names/avatars
  _lib.js             DB, sessions, schema init
  _notice.js          announcement message/embed builder
  _notify.js          posts the announcement to Discord
  _ornament.js        ornament image renderer
  vercel.json         cron config
public/
  index.html          page + styles
  app.js              UI/rendering
  tree.js             floor/layout logic (shared by frontend and bot)
scripts/
  reset.mjs           CLI wrapper for the reset endpoint
tests/
  tree.test.js
  notice.test.js
  ornament.test.js
```

## Environment variables

Set these in Vercel (Project → Settings → Environment Variables). For local `vercel dev`, put them in `.env.local` (gitignored).

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Neon Postgres connection string |
| `APP_URL` | yes | Public site URL, e.g. `https://your-app.vercel.app` |
| `DISCORD_CLIENT_ID` | yes | Discord application client id |
| `DISCORD_CLIENT_SECRET` | yes | Discord OAuth2 client secret |
| `DISCORD_BOT_TOKEN` | yes | Bot token (also used for avatar refresh) |
| `DISCORD_PUBLIC_KEY` | yes | Application public key (verifies slash commands) |
| `DISCORD_ANNOUNCE_CHANNEL_ID` | no | Fallback announcement channel id (overridden by `/setchannel`) |
| `TREE_PING_ROLE_ID` | no | Role to ping on each join announcement |
| `TREE_ANNOUNCE` | no | Set to `off` to disable announcements |
| `CRON_SECRET` | yes | Protects `/api/refresh` and `/api/announce-test` |
| `RESET_SECRET` | for reset | Protects `/api/reset` and the `npm run reset` command |
| `SESSION_SECRET` | optional | Present in the project env; sessions are random IDs stored in the DB |

> Keep secrets out of the browser and out of git. If a bot token is reset in the Developer Portal, update it in both Vercel and `.env.local`.

## Discord setup

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications).
2. **OAuth2**: add redirect `https://<your-app>/api/callback`. Scopes used: `identify`.
3. **Bot**: create/copy the bot token. No privileged gateway intents are required.
4. **General Information**: copy the Public Key (for `/api/interactions`).
5. Invite the bot to your server:
   ```
   https://discord.com/oauth2/authorize?client_id=<APP_ID>&scope=bot+applications.commands&permissions=19456
   ```
   Permissions: View Channel, Send Messages, Embed Links (`19456`). The `applications.commands` scope is required for `/setchannel`.
6. In Discord, enable Developer Mode and copy the target channel ID (or set it later with `/setchannel`).
7. Redeploy after changing Vercel env vars.

### Slash command

```
/setchannel channel:#your-channel
```

- Requires Administrator, Manage Server, or Manage Channels.
- Saves the channel in the database (overrides `DISCORD_ANNOUNCE_CHANNEL_ID`).
- Global commands can take a short while to appear in Discord clients.

## Development

```bash
npm install
vercel dev
```

Run tests:

```bash
npm test
```

## Useful commands

Preview a real announcement for an existing member (no login needed):

```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  https://your-app.vercel.app/api/announce-test
# optional: ?id=<discord_user_id>
```

Wipe all members and reset numbering to `#1`:

```bash
npm run reset -- --dry   # show count only
npm run reset            # delete all users + sessions
```

## Notes

- Announcements are sent only on a **first-time** join (a new row inserted for the Discord user). Returning logins update name/avatar but do not announce.
- `api/reset.js` and `api/announce-test.js` are protected by secrets; do not expose those secrets.
- The bot is serverless (REST). It does not need a gateway connection or a 24/7 host.
