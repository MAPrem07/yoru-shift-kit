# Setting up your own Yoru Shift 夜シフト

About 15 minutes. Everything is free and runs in **your own** Google account. You need:

- A Google account (the Gmail address your emails will be sent from)
- A GitHub account (to host the dashboard page)
- Optional: a Telegram account (for nightly summaries and alerts)

---

## 1. Put the dashboard on GitHub (3 min)

1. Click **Use this template → Create a new repository** at the top of this repo (or **Fork**).
2. In your new repo: **Settings → Pages → Branch: `main` / root → Save**.
3. After a minute your dashboard is live at `https://YOUR-NAME.github.io/REPO-NAME/`.

## 2. Create the bot backend (5 min)

1. Go to **https://script.google.com** → **New project**. Name it `Yoru Shift`.
2. Delete what's in `Code.gs`, then paste in everything from [`backend/Code.gs`](backend/Code.gs).
3. **Project Settings** (⚙️ on the left) → set **Time zone** to yours. The bots only send emails between 8 AM and 8 PM in this time zone.
4. Back in the editor, pick **`setup`** in the function dropdown and press **Run**.
   Google will ask for permissions (Gmail, Sheets, external requests). Click **Advanced → Go to Yoru Shift (unsafe) → Allow**.
   It says "unsafe" only because you wrote the app yourself and Google hasn't reviewed it.

## 3. Deploy it as a web app (2 min)

1. **Deploy → New deployment** → ⚙️ **Web app**.
2. **Execute as: Me** · **Who has access: Anyone** → **Deploy**.

> "Anyone" only means the URL can be reached. Every request still needs your secret key.

## 4. Clock in (30 sec) 🎫

1. In the editor, pick **`clockIn`** in the function dropdown and press **Run**.
2. The log prints your **clock-in code**, a single line. Copy it.
3. Open your dashboard, paste it into the box and press **Clock in**. Done!

Your browser remembers you, so you only do this once per device.

- **Phone or another computer?** On the dashboard's ⚙️ desk tab, press **📋 Copy my link** and open that link on the other device. It clocks you in instantly. Keep it private, because it works like a password.
- **Already connected Telegram?** Send `/link` to your bot to get the clock-in code there.
- **clockIn says "Deploy first"** even after deploying? Paste the **Web app URL** from the deploy window and the **key** from the log into the box together. The dashboard picks both out.

## 5. Add your free API keys (5 min)

Go to the 🗄️ **desk** tab in the dashboard:

| Key | What it's for | Where to get it (free) |
|---|---|---|
| **Gemini** | Scores leads, writes emails, the girls' chat | https://aistudio.google.com/apikey |
| **YouTube** | Yuki's YouTube search | Google Cloud Console → enable *YouTube Data API v3* → Credentials → API key |
| **Telegram bot token** | Nightly report and alerts | Message **@BotFather** in Telegram → `/newbot` |

For Telegram: after saving the token, open your new bot in Telegram, send `/start`, then press **✈️ Connect** in the dashboard.

Without a Gemini key the bots still work, using simple built-in email templates.

## 6. Fill in who you are, then switch Hana on

On the same desk tab:

- **Name, Title, Portfolio link.**
- **About you:** only true facts. The AI may use these in emails and **nothing else**.
- **Postal address:** required by US anti-spam law (CAN-SPAM) for cold email.
- **Keywords / countries / subscriber range:** who Yuki should look for.

Press 💾 **Save**. Hana (the email sender) starts **off** so nothing goes out before you're ready.
Look at the 🗂️ files tab first, and when the leads look right, click Hana's lamp to put her on shift.

---

## How it works

| Girl | Job | Runs |
|---|---|---|
| 🔍 **Yuki** | Finds active YouTube channels, podcasts (with public contact emails) and remote job posts. Gemini scores each one 1–10. | every 2 h |
| ✉️ **Hana** | Emails the best-scored new lead, one at a time, from your Gmail, within the daily cap. | every 10 min, 8 AM–8 PM |
| 💤 **Mei** | Reads replies, sorts them (hot / call / price / not interested / stop), sends up to 3 polite follow-ups. | every 30 min |
| 🗂️ **Rin** | Pauses mail if bounces spike, slowly raises the daily target when things are clean, sends the nightly report. | every 10 min |

**Safety rails**
- Warm-up: starts at `warmup_start` emails/day and grows by 2 per day, up to your target. There's a hard ceiling of **50/day**.
- Every email ends with your name, your address and "reply *stop* and I won't email you again". Mei honours it automatically.
- If more than 8% of today's emails bounce, Rin pauses mail and tells you.

**Your data** is in a Google Sheet called *Yoru Shift — data* in your Drive (tabs: Leads, Approvals, Logs). You can edit it by hand.

**Telegram commands:** `/report` `/pause` `/resume` `/link` (clock-in code) `/newkey` (new key, old one stops working)

## Updating the backend later

Paste the new `Code.gs` → **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**.
The URL stays the same.

## Troubleshooting

- **"Key not valid"**: run `clockIn` in Apps Script for a fresh code, or send `/link` to your Telegram bot.
- **"Could not reach that Web app URL"**: the deployment must be *Who has access: Anyone*, and the URL must end in `/exec`.
- **Nothing happening**: check the **Logs** tab in the sheet, and *Triggers* (⏰) in Apps Script. Run `setup` again to recreate the 10-minute timer.
- **Gmail limits**: a normal Gmail account can send about 100 emails a day in total, so keep `max_daily` well under that.

## Be a good sender

Cold email is legal in most places when it's honest, relevant and easy to opt out of. Only target businesses or creators who'd plausibly want your service, never buy lists, and check your local rules (for example GDPR in the EU/UK).
