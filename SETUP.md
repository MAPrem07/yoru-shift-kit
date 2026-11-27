<div align="center">

<img src="assets/banner.png" alt="Yoru Shift" width="100%">

# 📖 Setting up your own Yoru Shift

**About 15 minutes · free · no coding**

[![Live demo](https://img.shields.io/badge/👀%20See%20it%20first-live%20demo-ff4f8b?style=for-the-badge&labelColor=1a1030)](https://maprem07.github.io/yoru-shift-kit/#demo=1)

</div>

> [!TIP]
> **Prefer clicking along?** Once your dashboard is live (step 1), its **📖 Guide** tab walks you through everything else with buttons, checkboxes and tips. This page is the same guide in text form.

**You need:** a Google account (the Gmail your emails will come from), a free GitHub account, and optionally Telegram.

---

## 1 · Get your own copy <sub>⏱ 3 min</sub>

<img src="chars/yuki_av.webp" width="56" align="left" alt="Yuki"> *"First, let's grab your very own copy of the office! ✨"*<br clear="left">

1. At the top of [the repo](https://github.com/MAPrem07/yoru-shift-kit), click **Use this template → Create a new repository**.
2. Give it any name, keep it **Public**, and click **Create repository**.
3. In your new repo, open **⚙️ Settings → Pages**. Under **Branch**, pick **`main`** and **`/ (root)`**, then **Save**.
4. About a minute later your dashboard is live at `https://YOUR-NAME.github.io/REPO-NAME/`. **Bookmark it!**

## 2 · Add the bot brain <sub>⏱ 3 min</sub>

<img src="chars/rin_av.webp" width="56" align="left" alt="Rin"> *"Now the brain of the office. It lives safely in your Google account."*<br clear="left">

1. Open [**Google Apps Script → New project**](https://script.google.com/home/projects/create). Sign in with the Gmail you'll send emails from.
2. Delete everything in `Code.gs` and paste in **all** of [`backend/Code.gs`](backend/Code.gs). The dashboard's Guide has a **📋 Copy the bot script** button.
3. Save (**Ctrl+S**).
4. Click **⚙️ Project Settings** on the left and set your **Time zone**. Emails only go out from 8 AM to 8 PM in that zone.

## 3 · Run setup <sub>⏱ 1 min</sub>

<img src="chars/hana_av.webp" width="56" align="left" alt="Hana"> *"Press one button and I'll set up the whole office~ ♪"*<br clear="left">

1. In the function dropdown at the top of the editor, choose **`setup`** and click **▶ Run**.
2. Click **Review permissions** and pick your account, then **Advanced → Go to Yoru Shift (unsafe) → Allow**.
3. Wait for **Execution completed** in the log.

> [!NOTE]
> "Unsafe" only means Google hasn't reviewed an app *you* made. It runs in your account only. Setup creates a Google Sheet called **Yoru Shift — data** in your Drive, which is where your leads live.

## 4 · Open the office doors <sub>⏱ 1 min</sub>

<img src="chars/mei_av.webp" width="56" align="left" alt="Mei"> *"\*yawn\* …next we let your dashboard talk to us."*<br clear="left">

1. Click **Deploy → New deployment**.
2. Click ⚙️ next to "Select type" and choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**, then click **Deploy** (and **Authorize** if it asks).

> [!IMPORTANT]
> "Anyone" only means the link can be *reached*. Every request still needs your secret key, and the dashboard only ever talks to `script.google.com`.

## 5 · Clock in 🎫 <sub>⏱ 30 sec</sub>

1. Back in the editor, choose **`clockIn`** and click **▶ Run**.
2. Copy the line it prints. It starts with `https://script.google.com/macros/s/` and ends with `#k=…`.
3. Open your dashboard, paste it into the **🎫 Clock in** box and press **Clock in**.

Your browser remembers you. On your **phone**, open the dashboard's ⚙️ desk tab, press **📋 Copy my link** and open that link on your phone.

> [!WARNING]
> Your clock-in code and device link work like a password. Don't post them anywhere public.

## 6 · Add your free keys <sub>⏱ 5 min</sub>

On the dashboard's **⚙️ desk** tab:

| Key | What it's for | How to get it (free) |
|---|---|---|
| 🧠 **Gemini** | Scores leads, writes emails, powers the chat | [AI Studio](https://aistudio.google.com/apikey) → **Create API key** |
| ▶️ **YouTube** | Lets Yuki search YouTube | [Google Cloud](https://console.cloud.google.com/apis/library/youtube.googleapis.com) → **Enable**, then **Credentials → Create credentials → API key** |
| ✈️ **Telegram** <sub>(optional)</sub> | Nightly report and reply alerts | In Telegram, message **@BotFather** and send `/newbot` |

Paste the keys and press **🔑 Save**. To connect Telegram:

1. Press **✈️ Connect**. The dashboard shows a one-time message like `/start AB12CD`.
2. Send exactly that message to **your new bot** in a private chat.
3. Press **✈️ Connect** again. Done!

Without a Gemini key the bots still work, using simple built-in email templates.

## 7 · Tell the girls about you <sub>⏱ 3 min</sub>

Still on the **⚙️ desk** tab:

- **Name, Title, Portfolio link** go in every email signature.
- **About you:** write only true facts. The AI may use these and *nothing else* about you.
- **Postal address** is required for cold email under US anti-spam law (CAN-SPAM).
- **Yuki's search:** keywords (who you want as clients), countries and subscriber range.

Press **💾 Save**.

## 8 · Check the leads, then wake Hana 💡

1. On Yuki's desk, press **⚡** to hunt right away, or wait up to 2 hours.
2. Look through the **🗂️ files** tab. Not quite right? Change the keywords.
3. Happy? Click **Hana's lamp** on the office floor. She starts slowly and sends more each day.

<div align="center">

### 🎉 Your night shift is running!

<img src="chars/yuki_av.webp" width="48"> <img src="chars/rin_av.webp" width="48"> <img src="chars/hana_av.webp" width="48"> <img src="chars/mei_av.webp" width="48">

</div>

---

## 🗺️ How the shift works

| Girl | Job | Runs |
|---|---|---|
| 🔍 **Yuki** | Finds active YouTube channels, podcasts with public contact emails, and remote job posts. Gemini scores each one from 1 to 10, and leads that don't fit are remembered so they're never checked twice. | every 2 h |
| ✉️ **Hana** | Emails the best-scored new lead from your Gmail, within the daily cap. A bad address is skipped and never blocks the queue. | every 10 min, 8 AM–8 PM |
| 💤 **Mei** | Reads replies, ignores out-of-office auto-replies, sorts the real ones (hot, call, price, files, not interested, stop) and sends up to 3 follow-ups. She re-checks the inbox right before each one. | every 30 min |
| 🗂️ **Rin** | Pauses mail if bounces spike, raises the target after clean days, reminds you about snoozed replies and sends the nightly report. | every 10 min |

**Safety rails**
- **Warm-up:** starts at `warmup_start` emails a day and adds 2 a day up to your target. Hard ceiling of **50 a day**.
- **Every email** ends with your name, your address, and "reply *stop* and I won't email you again".
- **Bounce guard:** if more than 8% of today's emails bounce, Rin pauses all mail.
- **AI budget:** Gemini is used at most `ai_daily_budget` times a day and at most 10 times per hunt, spaced out to stay inside the free tier.

**Your data** lives in the Google Sheet *Yoru Shift — data* (tabs: Leads, Approvals, Logs), and you can edit it by hand.

**Telegram commands:** `/report` · `/pause` · `/resume` · `/link` (your clock-in code) · `/newkey` (new key; the old one stops working)

## 🔄 Updating later

1. Paste the new `Code.gs` over the old one.
2. Go to **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**.

Your URL and key stay the same. Pull the new `index.html` into your repo as well.

## 🧯 Troubleshooting

<details>
<summary><b>"Key not valid" on the dashboard</b></summary>

Run `clockIn` in Apps Script for a fresh code, or send `/link` to your Telegram bot.
</details>

<details>
<summary><b>"Could not reach that Web app URL"</b></summary>

The deployment must be **Who has access: Anyone**, and the URL must end in `/exec`.
</details>

<details>
<summary><b><code>clockIn</code> says "Deploy first", even though I deployed</b></summary>

Paste the **Web app URL** from the deploy window and the **key** from the log into the clock-in box together. After you've clocked in once, `clockIn` and `/link` work on their own.
</details>

<details>
<summary><b>Nothing is happening</b></summary>

Check the **Logs** tab in your Sheet and the ⏰ **Triggers** page in Apps Script. Running `setup` again recreates the 10-minute timer. It never deletes your data.
</details>

<details>
<summary><b>"The office is busy. Try again in a minute."</b></summary>

A bot is mid-run (a hunt can take a minute or two). Wait a moment and press the button again.
</details>

<details>
<summary><b>Gmail sending limits</b></summary>

A normal Gmail account can send about 100 emails a day in total, so keep `max_daily` well under that. Google Workspace accounts allow more.
</details>

## 🤝 Be a good sender

Cold email is legal in most places when it's honest, relevant and easy to opt out of. Only target businesses or creators who'd plausibly want your service, never buy lists, and check your local rules (for example GDPR in the EU and UK).
