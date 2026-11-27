<div align="center">

<img src="assets/banner.png" alt="Yoru Shift — four anime girls find clients for you while you sleep" width="100%">

<br>

[![Live demo](https://img.shields.io/badge/▶%20LIVE%20DEMO-try%20it%20now-ff4f8b?style=for-the-badge&labelColor=1a1030)](https://maprem07.github.io/yoru-shift-kit/#demo=1)
[![Use this template](https://img.shields.io/badge/🧬%20USE%20THIS-TEMPLATE-8a4dff?style=for-the-badge&labelColor=1a1030)](https://github.com/MAPrem07/yoru-shift-kit/generate)
[![Setup guide](https://img.shields.io/badge/📖%20SETUP-15%20MIN-1aa7ff?style=for-the-badge&labelColor=1a1030)](SETUP.md)

![Cost](https://img.shields.io/badge/cost-%240%20forever-2fd9a0?style=flat-square)
![Runs on](https://img.shields.io/badge/runs%20on-Google%20Apps%20Script-4285F4?style=flat-square&logo=google&logoColor=white)
![Hosting](https://img.shields.io/badge/dashboard-GitHub%20Pages-181717?style=flat-square&logo=github)
![AI](https://img.shields.io/badge/AI-Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-ffd36b?style=flat-square)

**A cozy night-shift office of four anime girls who find clients for you.**<br>
They hunt for leads, write personal emails from your own Gmail, follow up politely, and ping you on Telegram when someone's interested.<br>
You sleep. They work. You wake up to warm replies. 🌙

</div>

<br>

<img src="assets/office.png" alt="The Yoru Shift office: Yuki, Rin, Hana and Mei at their desks" width="100%">

<br>

## ✨ Why you'll like it

<table>
<tr>
<td width="33%" valign="top">

### 🆓 Free, forever
Runs on GitHub Pages and Google Apps Script, using the free tiers of Gemini and YouTube. No servers, no subscriptions.

</td>
<td width="33%" valign="top">

### 🔐 100% yours
Everything lives in **your** Google account: your Gmail, your Sheet, your keys. Nobody else ever sees your leads.

</td>
<td width="33%" valign="top">

### 🛡️ Polite by design
Warm-up, a hard daily cap, an automatic pause when bounces spike, and "reply *stop*" honoured instantly.

</td>
</tr>
<tr>
<td valign="top">

### ✍️ Personal emails
Gemini writes every email around something real from the lead's own content, using **only** facts you gave it.

</td>
<td valign="top">

### 💬 Chat with the team
Ask Yuki for her best leads, tell Hana to set a target, or ask Rin for a report. Each girl answers in character.

</td>
<td valign="top">

### 📱 Telegram alerts
Nightly summary plus an alert the moment someone replies. Control everything with `/report`, `/pause` and `/resume`.

</td>
</tr>
</table>

## 🌙 Meet the night shift

<table>
<tr>
<td align="center" width="25%"><img src="chars/yuki_av.webp" width="110" alt="Yuki"><br><b>Yuki</b> · ユキ<br><sub>Lead researcher</sub></td>
<td align="center" width="25%"><img src="chars/hana_av.webp" width="110" alt="Hana"><br><b>Hana</b> · ハナ<br><sub>Mail desk</sub></td>
<td align="center" width="25%"><img src="chars/mei_av.webp" width="110" alt="Mei"><br><b>Mei</b> · メイ<br><sub>Follow-up desk</sub></td>
<td align="center" width="25%"><img src="chars/rin_av.webp" width="110" alt="Rin"><br><b>Rin</b> · リン<br><sub>Office manager</sub></td>
</tr>
<tr>
<td valign="top"><sub>Finds active YouTube channels, podcasts and remote job posts that match your niche. Gemini scores each one from 1 to 10.<br><br>⏰ every 2 hours</sub></td>
<td valign="top"><sub>Emails the best-scored new lead from your Gmail with a short, personal note and your signature.<br><br>⏰ every 10 min, 8 AM–8 PM</sub></td>
<td valign="top"><sub>Reads replies, sorts them (hot, call, price, stop), ignores out-of-office auto-replies and sends up to 3 polite follow-ups.<br><br>⏰ every 30 min</sub></td>
<td valign="top"><sub>Pauses mail if bounces spike, raises the target after clean days and sends your nightly Telegram report.<br><br>⏰ every 10 min</sub></td>
</tr>
</table>

## 🔁 How it works

```mermaid
flowchart LR
    Y["🔍 Yuki<br/>finds & scores leads"] --> H["✉️ Hana<br/>sends a personal email"]
    H --> M{"💤 Mei<br/>watches the inbox"}
    M -- "no reply" --> F["🔁 up to 3 follow-ups"] --> M
    M -- "interested · call · price" --> YOU["✋ You<br/>📥 + Telegram alert"]
    M -- "stop / not interested" --> END["🙅 never emailed again"]
    YOU --> C["🤝 Client!"]
    R["🗂️ Rin<br/>caps · bounce guard · reports"] -.-> H
    R -.-> M
```

## 📸 A look inside

<table>
<tr>
<td width="50%"><img src="assets/files.png" alt="Leads file"><br><sub><b>🗂️ Files:</b> every lead with fit score, stage and next follow-up</sub></td>
<td width="50%"><img src="assets/intray.png" alt="Needs you"><br><sub><b>📥 Needs you:</b> warm replies sorted and summarised for you</sub></td>
</tr>
<tr>
<td><img src="assets/setup.png" alt="Setup tutorial"><br><sub><b>🚀 Built-in setup tutorial:</b> one step at a time, with a girl guiding each step</sub></td>
<td><img src="assets/overview.png" alt="How it works"><br><sub><b>🗺️ How it works:</b> the whole operation on one page, with live numbers</sub></td>
</tr>
</table>

## 🚀 Get your own in 15 minutes

> [!TIP]
> The dashboard has a **📖 Guide** tab that walks you through every step with buttons and checkboxes. Open your copy and follow along, or read [**SETUP.md**](SETUP.md).

| # | Step | Time |
|:-:|---|:-:|
| 1 | Click [**Use this template**](https://github.com/MAPrem07/yoru-shift-kit/generate), then turn on **Settings → Pages** | 3 min |
| 2 | Paste [`backend/Code.gs`](backend/Code.gs) into a new [Google Apps Script](https://script.google.com/home/projects/create) project and run **`setup`** | 3 min |
| 3 | **Deploy → Web app** (Execute as: Me · Access: Anyone) | 1 min |
| 4 | Run **`clockIn`**, then paste the 🎫 code into your dashboard | 30 sec |
| 5 | Add your free [Gemini](https://aistudio.google.com/apikey) and [YouTube](https://console.cloud.google.com/apis/library/youtube.googleapis.com) keys, plus Telegram if you like | 5 min |
| 6 | Tell the girls about you, check the leads, then switch Hana on 💡 | 3 min |

## 🛡️ Safety rails

| | |
|---|---|
| 🌱 **Warm-up** | Starts with a few emails a day and adds 2 a day, up to your target. **Never more than 50 a day.** |
| 🛑 **Bounce guard** | If over 8% of today's emails bounce, Rin pauses all mail and tells you. |
| 🙅 **Opt-out** | Every email ends with "reply *stop*". Mei sees it and never emails that person again. |
| 🔁 **No double follow-ups** | Mei re-checks the inbox right before every follow-up, so nobody who replied gets nagged. |
| 🔑 **Locked down** | The dashboard only talks to `script.google.com` with your secret key. Telegram pairs with a one-time code. |
| 🧾 **Honest** | The AI may only use the facts you give it about yourself. Your postal address goes in every footer (CAN-SPAM). |

<details>
<summary><b>❓ FAQ</b></summary>

<br>

**Is it really free?**<br>
Yes. GitHub Pages, Apps Script and Gmail are free, and Gemini and YouTube have free tiers that cover normal use. A regular Gmail account can send about 100 emails a day, so keep your cap below that.

**Do I need to code?**<br>
No. You copy, paste and click. The built-in tutorial shows every button.

**Can I use it for something other than video editing?**<br>
Yes. Change your title, your "About you" and Yuki's keywords to fit your own service.

**Is cold email allowed?**<br>
In most places, when it's honest, relevant and easy to opt out of. Yoru Shift is built that way. Only target people who'd plausibly want your service, and check your local rules (for example GDPR in the EU and UK).

**Where is my data?**<br>
In a Google Sheet called *Yoru Shift — data* in your Drive. You can open it, edit it or export it any time.

</details>

## 🗂️ What's inside

```
index.html        the dashboard: office, leads, inbox, settings, guide, chat
backend/Code.gs   the four bots (paste into Google Apps Script)
chars/            character art for Yuki, Rin, Hana and Mei
assets/           README images and the live-demo sample data
SETUP.md          step-by-step setup with troubleshooting
```

<div align="center">

<br>

<img src="chars/yuki_av.webp" width="44"> <img src="chars/rin_av.webp" width="44"> <img src="chars/hana_av.webp" width="44"> <img src="chars/mei_av.webp" width="44">

Made with 🌙 by **Mahim Azad Prem**, characters and all. MIT licensed ([LICENSE](LICENSE)).<br>
If Yoru Shift lands you a client, a ⭐ on the repo makes the girls very happy.

</div>
