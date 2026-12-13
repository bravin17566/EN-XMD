# EN. XMD

Enock Xtreme Multi-Device is a Node.js WhatsApp bot built with Baileys.

## Run locally

Requires Node.js 20 or newer.

```powershell
Copy-Item .env.example .env
# Edit .env and set OWNER_NUMBER before using owner commands.
npm.cmd install
npm.cmd start
```

The existing WhatsApp authentication state is stored in `session/`. Keep it private; `.gitignore` excludes it. A QR is printed only when pairing is needed and `ENABLE_TERMINAL_QR=true` is set in the local terminal. Never paste or publish the QR code.

Run tests with `npm.cmd test`.

## Commands

### General

`!menu`, `!help [command]`, `!info`, `!ping`, `!owner`, `!runtime`

### Group

`!kick`, `!add`, `!promote`, `!demote`, `!tagall`, `!hidetag`, `!groupinfo`, `!setname`, `!setdesc`

Group management commands require the sender to be an admin; actions that change membership or settings also require EN. XMD to be an admin. `!tagall` and `!hidetag` are capped at 100 members. `!ban` removes someone from the current group; it does not block their WhatsApp account or prevent a later rejoin.

### Utility

`!calculator`, `!weather`, `!translate`, `!sticker`, `!toimage`, `!reverse`, `!geturl`

Weather uses an OpenWeather-compatible JSON API. Set `WEATHER_API_KEY`; `WEATHER_API_URL` defaults to OpenWeather's current-weather endpoint. `WEATHER_UNITS` accepts `metric` or `imperial`.

Translation uses a LibreTranslate-compatible API. Set `TRANSLATE_API_URL` and, if required by the provider, `TRANSLATE_API_KEY`. Both service URLs must use HTTPS. The bot applies a 10-second request timeout.

`!sticker` accepts an image with the command in its caption or a reply to an image. `!toimage` converts a replied-to sticker to PNG.

### Moderation

`!warn`, `!mute`, `!unmute`, `!ban`, `!antibadword <on|off|add|remove|list> [word]`, `!antilink <on|off>`

Moderation settings and warning records are stored in `data/moderation.json` by default. The word and link filters are opt-in per group. Filtered messages are removed only when the bot is an admin; group admins are exempt. Warnings are recorded but do not trigger automatic kicks.

### Owner

`!restart`, `!shutdown`, `!broadcast CONFIRM <message>`, `!setprefix <prefix>`, `!mode <public|private>`

Set `OWNER_NUMBER` to the owner's international phone number using digits only. Owner-only commands remain unavailable until this is valid. Broadcast requires the literal `CONFIRM` and is limited to 20 participating groups per run. Restart depends on the hosting process manager restarting an exited process.

## Railway deployment

Run the service with `npm start` and attach a persistent Volume mounted at `/data`. Configure these Railway variables:

```text
SESSION_DIR=/data/session
OWNER_NUMBER=<owner number, international digits only>
PAIRING_NUMBER=<WhatsApp number with country code, digits only>
ENABLE_TERMINAL_QR=false
```

`PAIRING_NUMBER` must be the full international number with country code, using 8-15 digits only (no `+`, spaces, or punctuation). When the saved WhatsApp account is unregistered, the app requests one pairing code after Baileys establishes the connection. Read it from Railway's access-restricted deployment logs, then in WhatsApp open **Linked devices** → **Link a device** → **Link with phone number instead** and enter the code. The pairing code is a temporary authentication secret: restrict Railway project/log access and do not share or publish those logs. The app does not log the phone number or session contents. An already registered session does not request another code.

Keep the Volume mounted at `/data` and `SESSION_DIR=/data/session` across deploys. A request is attempted at most once per running process, including reconnects; restart the service to retry after a failed request. Run only one bot instance using a given session.

## Render deployment

Run the bot as a **Background Worker** with start command `npm start`. Attach a persistent disk and set:

```text
SESSION_DIR=/var/data/session
MODERATION_DATA_PATH=/var/data/moderation.json
OWNER_NUMBER=<owner number, international digits only>
```

Add weather and translation provider variables only if those commands will be used. Do not add WhatsApp session files, QR codes, or real API credentials to the repository or public logs.

Render's ordinary filesystem is ephemeral; without an attached persistent disk, WhatsApp authentication and moderation data may be lost when the service is replaced. A persistent disk is tied to one service instance and does not provide shared storage for multiple replicas. Run a single bot instance for a given WhatsApp session; do not scale it horizontally with the same credentials.
