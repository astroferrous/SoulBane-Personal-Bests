# SoulBane Personal Bests

Raid personal bests and clan records for the SoulBane OSRS clan. Players submit a time with `/pb` in Discord, a mod checks the screenshot, and approved times show up on the website.

| Page | What it shows |
|---|---|
| **Hall of Fame** | The clan's fastest time in each of the four raids, then the record for every mode and team size |
| **Raids** | Every approved time, ranked by raid, mode and team size |
| **How to submit** | The steps for players, and what counts |

## How it works

- **Players** type `/pb`, pick the raid, and fill in the team size, the time and a screenshot. The first time they also fill in their RSN; the bot remembers it. A time that isn't faster than their current PB is refused straight away.
- **Mods** see the screenshot in a private review channel, with the RSN, time, team size, the player's current PB and the clan record. **Approve** puts the time on the sheet, and the website shows it within a couple of minutes. **Reject** asks for a reason.
- **The result** is added to the player's receipt and posted as a reply that pings them, with the reason if it was rejected.

| Piece | Where it runs | File |
|---|---|---|
| The website | GitHub Pages | `index.html`, `js/`, `css/`, `assets/` |
| The bot | A free Cloudflare Worker | `bot/worker.js` |
| The PB sheet's script | A Google Sheet's Apps Script | `bot/pb-sheet.gs` |
| The `/pb` command | Registered from your PC | `bot/register-commands.ps1` |

## Setting it up

You need admin rights in the SoulBane Discord server, a Google account and a free Cloudflare account.

### 1. Create the bot in Discord

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) → **New Application** and name it, for example "SoulBane PBs". `bot/bot-icon.png` can be its icon.
2. On **General Information**, copy the **Application ID** and **Public Key**.
3. On **Bot**, click **Reset Token** and copy the token. Keep it private: anyone with it can act as the bot. Leave every Privileged Gateway Intent off.
4. On **Installation**, untick User Install. Under Guild Install add the scopes `bot` and `applications.commands`, and the permissions **View Channels**, **Send Messages**, **Attach Files**, **Embed Links**, **Add Reactions** and **Read Message History**. Open the Install Link and add the bot to the server.

### 2. Set up the server

Turn on Developer Mode (User Settings → Advanced) so you can copy IDs.

1. Pick the role that reviews PBs, right-click it → **Copy Role ID**. Server admins can always review too.
2. Make a private review channel that only mods and the bot can see. Right-click it → **Copy Channel ID**.
3. Right-click the server icon → **Copy Server ID**.

### 3. Make the PB sheet

1. Make a new Google Sheet, for example "SoulBane PBs". Open **Extensions → Apps Script**, delete what's there, and paste in all of `bot/pb-sheet.gs`.
2. **Project Settings** (the gear) → **Script properties** → add `BOT_SECRET` with a long random phrase of your own. Keep it private.
3. **Deploy → New deployment** → type **Web app**, Execute as **Me**, Who has access **Anyone** → **Deploy**. Allow access when Google asks, then copy the **Web app URL** (it ends in `/exec`).

The sheet gets two tabs the first time the bot uses it. **PBs** is what the website shows. **Submissions** keeps every `/pb` with its reviewer and reason; it holds Discord IDs, and the website never sees it. Never publish the sheet to the web.

### 4. Create the Worker on Cloudflare

1. In the [Cloudflare dashboard](https://dash.cloudflare.com/) go to **Workers & Pages → Create → Create Worker**, name it (for example `soulbane-pbs`) and deploy the starter.
2. Click **Edit code**, delete everything, paste in all of `bot/worker.js`, and **Deploy**.
3. Under **Settings → Variables and Secrets**, add:

   | Name | Type | Value |
   |---|---|---|
   | `DISCORD_APPLICATION_ID` | Text | Application ID from step 1 |
   | `DISCORD_PUBLIC_KEY` | Text | Public Key from step 1 |
   | `REVIEW_CHANNEL_ID` | Text | the review channel's ID |
   | `MOD_ROLE_ID` | Text | the reviewing role's ID |
   | `SHEET_URL` | Text | the Web app URL from step 3 |
   | `SITE_URL` | Text | optional: the website's address, linked when a PB is approved |
   | `DISCORD_BOT_TOKEN` | **Secret** | the bot token from step 1 |
   | `SHEET_SECRET` | **Secret** | the same phrase as `BOT_SECRET` |

4. Copy the Worker's address and open it with `/check` on the end. Every setting should start with `OK`.

### 5. Connect Discord to the Worker

1. In the Developer Portal → **General Information**, paste the Worker's address into **Interactions Endpoint URL** and **Save**. If Discord refuses it, recheck `DISCORD_PUBLIC_KEY`.
2. On your PC, in this repo's `bot` folder, run:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\register-commands.ps1 -ApplicationId <Application ID> -ServerId <Server ID>
   ```

   It asks for the bot token and registers `/pb`, which shows up straight away.

### 6. Connect the website

1. Paste the Web app URL from step 3 into `sheetUrl` in `js/config.js`. Until it's set, the site shows sample times by made-up players.
2. Turn on GitHub Pages: **Settings → Pages → Deploy from a branch → main**.

### 7. Try it

`/pb` a time, reject it with the reason `test`, and check you get pinged. Then `/pb` again, approve it, and look for it on the website. If the time was made up, delete its row from the **PBs** tab afterwards.

## Fixing times by hand

Edit the **PBs** tab in the sheet: one row per player for each raid, mode and team size. Delete a row to remove a PB, or change the RSN after a name change. Raid and mode names have to match `js/config.js`. The site says how many rows it couldn't read, if any.

## Adding more sections

The raids, modes, team sizes and colors are in `js/config.js`, and the pages are in `js/app.js`. Anything added there also needs adding to `RAIDS` in `bot/worker.js` and to the choices in `bot/register-commands.ps1`.

## Testing

`bot/test/pb.html` runs the real bot and sheet script against a pretend Discord server and a pretend sheet. Serve this folder (for example `python -m http.server 8772`) and open `http://localhost:8772/bot/test/pb.html`. Every line should show ✔.
