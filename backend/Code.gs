/**
 * YORU SHIFT 夜シフト — bot backend (Google Apps Script)
 * ------------------------------------------------------
 * Four bots that find clients and email them for you, from your own Gmail:
 *   Yuki (hunter)   – finds leads on YouTube, podcasts and job boards
 *   Hana (outreach) – writes and sends first emails, with a daily cap + warm-up
 *   Mei  (inbox)    – reads replies, sends follow-ups, flags hot leads
 *   Rin  (manager)  – watches bounces, auto-scales, Telegram summaries
 *
 * Setup: see SETUP.md in the repo. Short version:
 *   1. Paste this file into a new Apps Script project.
 *   2. Run  setup()  once and allow the permissions.
 *   3. Deploy > New deployment > Web app (Execute as: Me, Access: Anyone).
 *   4. Open the dashboard, paste the Web app URL and the key from the log.
 *
 * Everything lives in YOUR Google account. Nothing is sent anywhere else
 * except Google (Gmail, YouTube, Gemini), Telegram (if you connect it),
 * Apple's podcast search and RemoteOK's public job feed.
 */

/* ============================== config ============================== */

var BOTS = ['hunter', 'outreach', 'inbox', 'manager'];
var BOT_EVERY_MIN = { hunter: 120, outreach: 10, inbox: 30, manager: 10 };
var SEND_HOURS = [8, 19];            // only send emails between 8:00 and 19:59 (script time zone)
var ACTIVE = ['Contacted', 'Follow-up 1', 'Follow-up 2', 'Follow-up 3', 'No Reply', 'Replied', 'Hot', 'Nurture', 'Waiting on You', 'Call Pending', 'Client'];
var SEQ = ['Contacted', 'Follow-up 1', 'Follow-up 2', 'Follow-up 3'];

var DEFAULTS = {
  sender_name: '', sender_title: 'Video Editor', portfolio_url: '', about_me: '', sender_address: '',
  keywords: 'fitness coach, real estate agent, personal finance, travel vlog',
  countries: 'US, GB, CA, AU', min_subs: '2000', max_subs: '250000', min_uploads_30d: '2', min_ai_score: '6',
  job_boards: 'ON', podcasts: 'ON',
  daily_target: '10', max_daily: '30', auto_scale: 'ON', warmup_start: '5',
  followup_days: '3,5,10', summary_hour: '21', gemini_model: 'gemini-2.5-flash', ai_daily_budget: '200',
  paused_reason: ''
};

var LEAD_COLS = ['id', 'created', 'source', 'name', 'first_name', 'email', 'url', 'country', 'subs', 'score', 'reason', 'hook',
  'status', 'thread_id', 'msg_count', 'last_contact', 'next_action', 'notes', 'key'];
var APPR_COLS = ['id', 'created', 'leadId', 'lead', 'type', 'message', 'status', 'wake'];
var LOG_COLS = ['time', 'bot', 'level', 'msg'];

/* ============================== setup ============================== */

/** Run once from the editor. Creates the sheet, your access key and the timers. */
function setup() {
  var p = props();
  if (!p.getProperty('SHEET_ID')) {
    var ss = SpreadsheetApp.create('Yoru Shift — data');
    p.setProperty('SHEET_ID', ss.getId());
  }
  var ss2 = book();
  sheet_('Leads', LEAD_COLS); sheet_('Approvals', APPR_COLS); sheet_('Logs', LOG_COLS);
  var first = ss2.getSheetByName('Sheet1'); if (first && ss2.getSheets().length > 1) ss2.deleteSheet(first);

  var s = settings();
  if (!s.sender_name) {
    var me = Session.getEffectiveUser().getEmail();
    s.sender_name = me.split('@')[0];
    saveSettings_(s);
  }
  if (!p.getProperty('ACCESS_KEY')) p.setProperty('ACCESS_KEY', newKey_());
  if (!p.getProperty('BOTS')) p.setProperty('BOTS', JSON.stringify({ hunter: { on: true }, outreach: { on: false }, inbox: { on: true }, manager: { on: true } }));

  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(10).create();

  log_('manager', 'INFO', 'Office opened. Hana stays off until you switch her on.');
  var code = clockInCode_();
  Logger.log('\n\n✅ Setup done.\n\nYour data sheet: ' + ss2.getUrl() + '\n\n' + (code
    ? '🎫 Your clock-in code (paste it into the dashboard):\n\n' + code + '\n'
    : 'Next: Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone),\nthen run  clockIn  to get your clock-in code.\n'));
}

/**
 * ▶ Run this after deploying. It prints ONE code: copy it, paste it into the dashboard, done.
 * (Keep it private: it is your password to the dashboard.)
 */
function clockIn() {
  var code = clockInCode_();
  if (code) Logger.log('\n\n🎫 Your clock-in code — copy this whole line and paste it into the dashboard:\n\n' + code + '\n');
  else Logger.log('\n\n⚠️ Deploy first: Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).\n' +
    'Then run clockIn again.\n\nOr paste these two into the dashboard together:\n  1) the Web app URL from the deploy window\n  2) your key: ' + props().getProperty('ACCESS_KEY') + '\n');
}

/** Web app URL + key in one line, or '' if we don't know the /exec URL yet. */
function clockInCode_() {
  var url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (e) { }
  if (!WEBAPP_RE.test(url)) url = props().getProperty('WEBAPP_URL') || '';
  if (!WEBAPP_RE.test(url)) return '';
  return url + '#k=' + props().getProperty('ACCESS_KEY');
}

/** Prints your key again if you lost it. */
function showKey() { Logger.log('🔑 ' + props().getProperty('ACCESS_KEY')); }

/** Makes a fresh key (the old one stops working). */
function resetKey() { var k = newKey_(); props().setProperty('ACCESS_KEY', k); Logger.log('🔑 New key: ' + k); return k; }

/* ============================== web API ============================== */

function doGet() {
  return ContentService.createTextOutput('Yoru Shift backend is running. Open your dashboard to use it.');
}

var READ_ONLY = { getDashboard: 1, getConversation: 1 };
var WEBAPP_RE = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

function doPost(e) {
  var out, lock = null;
  try {
    var body = JSON.parse(e.postData.contents), p = props();
    var key = p.getProperty('ACCESS_KEY');
    if (!key || String(body.k || '') !== key) throw new Error('Unauthorized');
    var fn = API[body.fn];
    if (!fn) throw new Error('Unknown action');
    // Remember our own /exec URL (sent by the dashboard) so clockIn and /link always work.
    if (typeof body.u === 'string' && WEBAPP_RE.test(body.u) && p.getProperty('WEBAPP_URL') !== body.u) p.setProperty('WEBAPP_URL', body.u);
    // Anything that changes data waits its turn, so the timer and the dashboard never double-send.
    if (!READ_ONLY[body.fn]) { lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) throw new Error('The office is busy. Try again in a minute.'); }
    startClock_();
    out = { ok: true, data: fn.apply(null, body.args || []) };
  } catch (err) {
    out = { ok: false, error: String(err.message || err) };
  } finally { if (lock) try { lock.releaseLock(); } catch (x) { } }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

var API = {
  getDashboard: function () { return JSON.stringify(dashboard_()); },
  getConversation: function (id) { return JSON.stringify(conversation_(id)); },
  chat: function (who, text, history) { return JSON.stringify(chat_(who, text, history || [])); },
  addLead: function (o) { return addManualLead_(o || {}); },
  setLeadStatus: function (id, status) { updateLead_(id, { status: status }); return 'ok'; },
  resolveApproval: function (id, action) { return resolveApproval_(id, action); },
  resumeOutreach: function () { var s = settings(); s.paused_reason = ''; saveSettings_(s); log_('manager', 'INFO', 'Mail resumed by you.'); return 'ok'; },
  runNow: function (bot) { runBot_(bot, true); return 'ok'; },
  setBot: function (bot, on) { setBot_(bot, !!on); return 'ok'; },
  saveSettings: function (o) { var s = settings(); for (var k in o) if (k in DEFAULTS && k !== 'paused_reason') s[k] = String(o[k]).trim(); saveSettings_(s); return 'ok'; },
  saveSecrets: function (o) {
    var p = props();
    ['GEMINI_API_KEY', 'YT_API_KEY', 'TG_BOT_TOKEN'].forEach(function (k) { if (o[k] && String(o[k]).trim()) p.setProperty(k, String(o[k]).trim()); });
    return 'ok';
  },
  connectTelegram: function () { return connectTelegram_(); }
};

function dashboard_() {
  var leads = readTable_('Leads'), counts = {};
  leads.forEach(function (l) { counts[l.status] = (counts[l.status] || 0) + 1; });
  leads.sort(function (a, b) { return num(b.created) - num(a.created); });
  var live = leads.filter(function (l) { return l.status !== 'Skipped'; }), skipped = leads.filter(function (l) { return l.status === 'Skipped'; });
  var p = props(), bots = botState_();
  return {
    total: live.length,
    today: dayKey_(),
    leads: live.slice(0, 600).concat(skipped.slice(0, 100)).map(function (l) {
      return { id: l.id, name: l.name, email: l.email, url: l.url, reason: l.reason, score: num(l.score) || '', subs: num(l.subs) || '',
        status: l.status, thread_id: l.thread_id ? 1 : '', next_action: num(l.next_action) || '', notes: l.notes, source: l.source };
    }),
    counts: counts,
    approvals: readTable_('Approvals').filter(function (a) { return a.status === 'open'; })
      .map(function (a) { return { id: a.id, leadId: a.leadId, lead: a.lead, type: a.type, message: a.message, created: num(a.created) }; }),
    logs: readTable_('Logs').slice(-200).reverse().map(function (l) { return { time: num(l.time), bot: l.bot, level: l.level, msg: l.msg }; }),
    stats: statsList_(),
    bots: BOTS.map(function (b) { return { name: b, on: !!(bots[b] && bots[b].on), lastRun: (bots[b] && bots[b].lastRun) || 0 }; }),
    settings: settings(),
    cap: cap_(),
    sender: Session.getEffectiveUser().getEmail(),
    secrets: { gemini: !!p.getProperty('GEMINI_API_KEY'), youtube: !!p.getProperty('YT_API_KEY'), telegram: !!p.getProperty('TG_BOT_TOKEN'), telegramChat: !!p.getProperty('TG_CHAT_ID') }
  };
}

function conversation_(id) {
  var l = findLead_(id), out = [];
  if (!l) return out;
  threadsOf_(l).forEach(function (tid) {
    try {
      GmailApp.getThreadById(tid).getMessages().forEach(function (m) {
        out.push({ from: m.getFrom(), date: m.getDate().getTime(), body: cleanBody_(m.getPlainBody()).slice(0, 4000) });
      });
    } catch (e) { }
  });
  return out.sort(function (a, b) { return a.date - b.date; });
}

/* ============================== scheduler ============================== */

/** Runs every 10 minutes. Each bot decides whether it is due; stops early to stay inside Google's 6-minute limit. */
function tick() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    startClock_();
    var bots = botState_(), now = Date.now();
    for (var i = 0; i < BOTS.length; i++) {
      var b = BOTS[i], st = bots[b] || {};
      if (timeUp_()) break;
      if (st.on && now - (st.lastRun || 0) >= (BOT_EVERY_MIN[b] - 1) * 60000) runBot_(b, false);
    }
  } finally { lock.releaseLock(); }
}

function runBot_(bot, manual) {
  var fn = { hunter: hunt_, outreach: outreach_, inbox: inbox_, manager: manager_ }[bot];
  if (!fn) throw new Error('Unknown bot');
  // Mark the run first, so a run that times out isn't retried every 10 minutes.
  var s = botState_(); s[bot] = s[bot] || {}; s[bot].lastRun = Date.now(); props().setProperty('BOTS', JSON.stringify(s));
  try { fn(manual); } catch (e) { log_(bot, 'ERROR', String(e.message || e).slice(0, 300)); }
}

function setBot_(bot, on) {
  var s = botState_(); s[bot] = s[bot] || {}; s[bot].on = on; props().setProperty('BOTS', JSON.stringify(s));
  log_(bot, 'INFO', on ? 'Back on shift.' : 'Went off duty.');
}

/* ============================== Yuki: hunter ============================== */

function hunt_() {
  var s = settings(), found = 0, run = { judged: 0, skipped: 0, stop: false };
  var known = knownKeys_();
  var kws = list_(s.keywords);
  if (!kws.length) { log_('hunter', 'WARN', 'No keywords set.'); return; }
  var day = Math.floor(Date.now() / 864e5);
  var pick = [kws[day % kws.length], kws[(day * 7 + new Date().getHours()) % kws.length]].filter(uniq_);

  if (props().getProperty('YT_API_KEY')) pick.forEach(function (kw) { if (!run.stop) found += huntYouTube_(kw, s, known, run); });
  else log_('hunter', 'WARN', 'No YouTube key — skipping YouTube.');
  if (s.podcasts === 'ON' && !run.stop) found += huntPodcasts_(pick[0], s, known, run);
  if (s.job_boards === 'ON' && !timeUp_()) found += huntJobs_(s, known);

  bump_('found', found);
  log_('hunter', 'INFO', (found ? 'Found ' + found + ' new lead' + (found > 1 ? 's' : '') : 'Nothing new this round') + ' (' + pick.join(', ') + ')' +
    (run.skipped ? ' · ' + run.skipped + ' didn\'t fit' : '') + (run.stop ? ' · paused early, more next round' : '') + '.');
}

function huntYouTube_(kw, s, known, run) {
  var after = new Date(Date.now() - 30 * 864e5).toISOString();
  var res = yt_('search', { part: 'snippet', type: 'video', q: kw, maxResults: 25, publishedAfter: after, order: 'relevance' });
  var ids = (res.items || []).map(function (i) { return i.snippet.channelId; }).filter(uniq_)
    .filter(function (id) { return !known['yt:' + id]; });
  if (!ids.length) return 0;
  var ch = yt_('channels', { part: 'snippet,statistics,contentDetails', id: ids.join(',') }).items || [];
  var countries = list_(s.countries).map(function (c) { return c.toUpperCase(); });
  var n = 0;
  for (var i = 0; i < ch.length && !run.stop; i++) {
    if (timeUp_()) { run.stop = true; break; }
    var c = ch[i], subs = num(c.statistics.subscriberCount), country = (c.snippet.country || '').toUpperCase();
    if (subs < num(s.min_subs) || subs > num(s.max_subs)) continue;
    if (countries.length && country && countries.indexOf(country) < 0) continue;
    var lead = { source: 'YouTube', name: c.snippet.title, url: 'https://www.youtube.com/channel/' + c.id, country: country, subs: subs, key: 'yt:' + c.id };
    var uploads = recentUploads_(c.contentDetails.relatedPlaylists.uploads);
    if (uploads.count < num(s.min_uploads_30d)) { skipLead_(lead, 'Not posting often enough', known, run); continue; }
    var desc = c.snippet.description || '', email = findEmail_(desc);
    if (email && known['em:' + email]) continue;
    lead.email = email;
    var judged = judge_(lead, 'YouTube channel. Description: ' + desc.slice(0, 600) + '\nRecent videos: ' + uploads.titles.join(' | '), s, run);
    if (!judged) break;
    if (judged.score < num(s.min_ai_score)) { skipLead_(lead, 'Fit ' + judged.score + '/10: ' + judged.reason, known, run); continue; }
    saveNewLead_(lead, judged, known); n++;
  }
  return n;
}

function recentUploads_(playlist) {
  try {
    var r = yt_('playlistItems', { part: 'snippet', playlistId: playlist, maxResults: 10 });
    var cut = Date.now() - 30 * 864e5, items = (r.items || []).filter(function (i) { return new Date(i.snippet.publishedAt).getTime() > cut; });
    return { count: items.length, titles: items.slice(0, 5).map(function (i) { return i.snippet.title; }) };
  } catch (e) { return { count: 0, titles: [] }; }
}

function huntPodcasts_(kw, s, known, run) {
  var r = fetchJson_('https://itunes.apple.com/search?media=podcast&limit=15&term=' + encodeURIComponent(kw));
  var list = (r && r.results) || [], n = 0;
  for (var i = 0; i < list.length && n < 5 && !run.stop; i++) {
    if (timeUp_()) { run.stop = true; break; }
    var p = list[i]; if (!p.feedUrl) continue;
    var key = 'pod:' + p.collectionId; if (known[key]) continue;
    var lead = { source: 'Podcast', name: p.collectionName, url: p.collectionViewUrl, country: p.country || '', key: key };
    var xml = fetchText_(p.feedUrl); if (!xml) continue;
    var m = xml.match(/<itunes:email>\s*([^<\s]+)\s*<\/itunes:email>/i), email = m ? m[1].toLowerCase() : '';
    if (!validEmail_(email)) { skipLead_(lead, 'No public email', known, run); continue; }
    if (known['em:' + email]) continue;
    var owner = (xml.match(/<itunes:name>\s*([^<]+)<\/itunes:name>/i) || [])[1] || '';
    lead.email = email; lead.first_name = owner.split(/\s+/)[0] || '';
    var judged = judge_(lead, 'Podcast by ' + (p.artistName || owner) + '. Genre: ' + (p.primaryGenreName || '') + '. Episodes: ' + (p.trackCount || '?'), s, run);
    if (!judged) break;
    if (judged.score < num(s.min_ai_score)) { skipLead_(lead, 'Fit ' + judged.score + '/10: ' + judged.reason, known, run); continue; }
    saveNewLead_(lead, judged, known); n++;
  }
  return n;
}

function huntJobs_(s, known) {
  var r = fetchJson_('https://remoteok.com/api?tag=video');
  if (!r || !r.length) return 0;
  var title = (s.sender_title || 'video').toLowerCase().split(/\s+/)[0];
  var n = 0;
  r.slice(1, 40).forEach(function (j) {
    if (n >= 5 || !j.id) return;
    var key = 'job:remoteok:' + j.id; if (known[key]) return;
    var text = (j.position + ' ' + (j.tags || []).join(' ')).toLowerCase();
    if (text.indexOf(title) < 0 && text.indexOf('video') < 0) return;
    var lead = { source: 'Job board', name: j.company + ' — ' + j.position, url: j.url, country: j.location || '', email: '', key: key };
    var judged = { score: 6, reason: 'Job post on RemoteOK', hook: j.position, first_name: '' };
    saveNewLead_(lead, judged, known, 'Apply Manually'); n++;
  });
  return n;
}

/**
 * Asks Gemini whether a lead fits. Returns null when the AI can't be used right now
 * (per-run limit, daily budget or an error), so the hunt stops and tries again next round.
 * With no Gemini key at all, leads that pass your filters get a neutral score.
 */
function judge_(lead, context, s, run) {
  if (!props().getProperty('GEMINI_API_KEY')) return { score: Math.max(6, num(s.min_ai_score)), reason: 'Matched your filters (no AI)', hook: '', first_name: '' };
  if (run.judged >= HUNT_AI_MAX) { run.stop = true; return null; }
  run.judged++;
  var r = ai_('You help a freelancer find clients.\nFreelancer: ' + (s.sender_title || '') + '. About them: ' + (s.about_me || '(not given)') +
    '\nPossible client: ' + lead.name + ' (' + lead.source + ', ' + (lead.subs || '?') + ' subscribers, country ' + (lead.country || '?') + ')\n' + context +
    '\n\nReturn JSON: {"score": 1-10 how likely they need and can pay for this freelancer, "reason": "max 12 words", ' +
    '"hook": "one specific, true detail about their recent content to mention in an email, max 20 words", "first_name": "creator first name if obvious, else empty"}', true);
  if (!r) { run.stop = true; return null; }
  return { score: Math.max(1, Math.min(10, num(r.score) || 5)), reason: String(r.reason || ''), hook: String(r.hook || ''), first_name: String(r.first_name || '') };
}

/** Remembers a lead that didn't fit, so it's never fetched or judged again. */
function skipLead_(lead, why, known, run) {
  saveNewLead_(lead, { score: '', reason: why, hook: '', first_name: '' }, known, 'Skipped');
  run.skipped++;
}

function saveNewLead_(lead, judged, known, forceStatus) {
  lead.id = 'L' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  lead.created = Date.now();
  lead.score = judged.score; lead.reason = judged.reason; lead.hook = lead.hook || judged.hook;
  lead.first_name = lead.first_name || judged.first_name;
  lead.status = forceStatus || (lead.email ? 'New' : 'No Email');
  appendRow_('Leads', LEAD_COLS, lead);
  known[lead.key] = 1; if (lead.email) known['em:' + lead.email] = 1;
}

function addManualLead_(o) {
  if (!o.name && !o.email) return '⚠️ Add at least a name or an email.';
  var email = String(o.email || '').trim().toLowerCase(), known = knownKeys_();
  if (email && known['em:' + email]) return '⚠️ That email is already in your files.';
  saveNewLead_({ source: 'Manual', name: o.name || email, first_name: o.first_name || '', email: email, url: o.url || '', country: o.country || '', hook: o.hook || '', key: 'man:' + (email || o.url || o.name) },
    { score: 7, reason: 'Added by you', hook: o.hook || '', first_name: o.first_name || '' }, known);
  return '🗂️ Lead added' + (email ? ' — Hana will email them.' : ' (no email, so it waits in No Email).');
}

/* ============================== Hana: outreach ============================== */

function outreach_(manual) {
  var s = settings();
  if (s.paused_reason) { log_('outreach', 'INFO', 'Paused: ' + s.paused_reason); return; }
  var h = new Date().getHours();
  if (!manual && (h < SEND_HOURS[0] || h > SEND_HOURS[1])) return;
  var t = today_();
  if ((t.sent || 0) + (t.followups || 0) >= cap_()) { if (manual) log_('outreach', 'INFO', 'Daily cap reached (' + cap_() + ').'); return; }
  var lead = readTable_('Leads').filter(function (l) { return l.status === 'New' && l.email; })
    .sort(function (a, b) { return num(b.score) - num(a.score); })[0];
  if (!lead) { if (manual) log_('outreach', 'INFO', 'Queue is empty.'); return; }
  if (!validEmail_(lead.email)) { failLead_(lead, 'Not a valid email address'); return; }

  var mail = writeFirstEmail_(lead, s), draft = null, msg;
  var opts = {}; if (s.sender_name) opts.name = s.sender_name;
  try {
    draft = GmailApp.createDraft(lead.email, mail.subject, mail.body + footer_(s), opts);
    msg = draft.send();
  } catch (e) {
    try { if (draft) draft.deleteDraft(); } catch (x) { }
    failLead_(lead, 'Gmail refused to send: ' + String(e.message || e).slice(0, 120)); return;
  }
  var p = props(); if (!p.getProperty('FIRST_SEND')) p.setProperty('FIRST_SEND', String(Date.now()));
  updateLead_(lead.id, { status: 'Contacted', thread_id: msg.getThread().getId(), msg_count: 0, last_contact: Date.now(),
    next_action: Date.now() + gap_(s, 0) * 864e5 });
  bump_('sent', 1);
  log_('outreach', 'INFO', 'Emailed ' + lead.name + '.');
}

/** Moves a lead that can't be emailed out of the queue, so it never blocks the others. */
function failLead_(lead, why) {
  updateLead_(lead.id, { status: 'Skipped', next_action: '', notes: ((lead.notes ? lead.notes + '\n' : '') + '⚠️ ' + why).slice(-1500) });
  log_('outreach', 'WARN', 'Skipped ' + lead.name + ': ' + why);
}

function writeFirstEmail_(lead, s) {
  var r = ai_('Write a short cold email from a freelancer to a potential client.\n' +
    'Sender: ' + (s.sender_name || '') + ', ' + (s.sender_title || '') + '. Portfolio: ' + (s.portfolio_url || 'none') + '\n' +
    'Facts about the sender you may use (use NOTHING else about them): ' + (s.about_me || 'none') + '\n' +
    'Recipient: ' + lead.name + (lead.first_name ? ' (first name ' + lead.first_name + ')' : '') + ', found via ' + lead.source + '.\n' +
    'Specific detail about their content: ' + (lead.hook || 'none') + '\n' +
    'Rules: under 110 words, plain text, warm and human, no hype, no fake claims or numbers, one clear low-pressure question at the end, ' +
    'no signature (it is added later), no links except the portfolio once if given.\n' +
    'Return JSON: {"subject": "max 7 words, lowercase feel", "body": "the email"}', true);
  if (r && r.subject && r.body) return { subject: String(r.subject), body: String(r.body) };
  var hi = lead.first_name ? 'Hi ' + lead.first_name + ',' : 'Hi there,';
  return {
    subject: 'quick idea for ' + lead.name,
    body: hi + '\n\n' + (lead.hook ? 'I came across your content — ' + lead.hook + ' — and enjoyed it.' : 'I came across your content and enjoyed it.') +
      '\n\nI\'m a ' + (s.sender_title || 'freelancer').toLowerCase() + ' and I help creators like you save time and keep their content looking sharp.' +
      (s.portfolio_url ? ' Some of my work: ' + s.portfolio_url : '') +
      '\n\nWould it be useful if I sent over a free sample edit idea for one of your next pieces?'
  };
}

function footer_(s) {
  return '\n\n' + [s.sender_name, s.sender_title].filter(String).join(' · ') +
    (s.portfolio_url ? '\n' + s.portfolio_url : '') +
    (s.sender_address ? '\n' + s.sender_address : '') +
    '\n\nNot interested? Just reply "stop" and I won\'t email you again.';
}

/* ============================== Mei: inbox + follow-ups ============================== */

function inbox_() {
  var s = settings(), me = myEmail_(), stats = { replies: 0, bounces: 0 };
  var all = readTable_('Leads').filter(function (l) { return l.thread_id && ACTIVE.indexOf(l.status) >= 0; });
  // Everyone still in the email sequence is always checked; then the most recent of the rest.
  var seq = all.filter(function (l) { return SEQ.indexOf(l.status) >= 0; });
  var rest = all.filter(function (l) { return SEQ.indexOf(l.status) < 0; }).sort(function (a, b) { return num(b.last_contact) - num(a.last_contact); }).slice(0, 60);
  var list = seq.concat(rest), checked = 0;
  for (var i = 0; i < list.length && !timeUp_(); i++) { checkThreads_(list[i], me, s, stats); checked++; }

  stats.bounces += catchStrayBounces_();
  var fu = timeUp_() ? 0 : followUps_(s, me, stats);
  if (stats.replies) bump_('replies', stats.replies);
  if (stats.bounces) bump_('bounces', stats.bounces);
  log_('inbox', 'INFO', 'Checked ' + checked + ' lead' + (checked === 1 ? '' : 's') + ' · ' + stats.replies + ' repl' + (stats.replies === 1 ? 'y' : 'ies') + ' · ' + fu + ' follow-up' + (fu === 1 ? '' : 's') + '.');
}

/**
 * Looks for NEW messages from the lead (never our own) across all of the lead's threads.
 * msg_count = how many of THEIR messages we've already handled. Returns 'reply', 'bounce' or 'none'.
 */
function checkThreads_(l, me, s, stats) {
  var theirs = [];
  threadsOf_(l).forEach(function (tid) {
    try { GmailApp.getThreadById(tid).getMessages().forEach(function (m) { if (m.getFrom().toLowerCase().indexOf(me) < 0) theirs.push(m); }); } catch (e) { }
  });
  var seen = num(l.msg_count);
  if (theirs.length <= seen) return 'none';
  theirs.sort(function (a, b) { return a.getDate().getTime() - b.getDate().getTime(); });
  var fresh = theirs.slice(seen);
  if (fresh.some(function (m) { return /mailer-daemon|postmaster|mail delivery/i.test(m.getFrom()); })) {
    updateLead_(l.id, { status: 'Bounced', msg_count: theirs.length, next_action: '' });
    log_('inbox', 'WARN', 'Bounced: ' + l.name); stats.bounces++; return 'bounce';
  }
  var real = fresh.filter(function (m) { return !isAutoReply_(m); });
  if (!real.length) { updateLead_(l.id, { msg_count: theirs.length }); log_('inbox', 'INFO', 'Auto-reply from ' + l.name + ' (ignored).'); return 'none'; }
  stats.replies++;
  handleReply_(l, cleanBody_(real[real.length - 1].getPlainBody()), theirs.length, s);
  return 'reply';
}

function isAutoReply_(m) {
  var subj = ''; try { subj = m.getSubject() || ''; } catch (e) { }
  if (/out of (the )?office|automatic reply|auto(-| )?reply|autoreply|away from (my|the) (desk|office)|on (vacation|holiday|leave)/i.test(subj)) return true;
  try { var h = m.getHeader('Auto-Submitted'); if (h && !/^\s*no\s*$/i.test(h)) return true; } catch (e) { }
  return false;
}

function handleReply_(l, body, count, s) {
  var r = ai_('A potential client replied to a freelancer\'s cold email. Classify it.\nReply:\n"""' + body.slice(0, 2500) + '"""\n' +
    'Return JSON: {"category": one of "hot" (interested, wants more), "call" (wants a call/meeting), "price" (asks about rates), ' +
    '"footage" (sending files/brief), "question" (other question), "nurture" (maybe later), "not_interested", "opt_out" (stop/unsubscribe), ' +
    '"summary": "max 18 words, what they said and what they want"}', true);
  var cat = r ? String(r.category) : guessCategory_(body), sum = r ? String(r.summary || '') : body.slice(0, 140);
  var map = { hot: 'Hot', call: 'Call Pending', price: 'Waiting on You', footage: 'Waiting on You', question: 'Waiting on You', nurture: 'Nurture', not_interested: 'Not Interested', opt_out: 'Opted Out' };
  var status = map[cat] || 'Replied';
  updateLead_(l.id, { status: status, msg_count: count, next_action: '', notes: ((l.notes ? l.notes + '\n' : '') + '↩️ ' + sum).slice(-1500) });
  log_('inbox', 'INFO', l.name + ' replied → ' + status + '.');
  if (['hot', 'call', 'price', 'footage', 'question'].indexOf(cat) >= 0) {
    var type = { call: 'call', price: 'price', footage: 'footage' }[cat] || 'reply';
    appendRow_('Approvals', APPR_COLS, { id: 'A' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), created: Date.now(), leadId: l.id, lead: l.name, type: type, message: sum, status: 'open' });
    tg_('✋ ' + l.name + ' replied (' + cat + '):\n' + sum);
  }
}

function guessCategory_(b) {
  b = b.toLowerCase();
  if (/\b(stop|unsubscribe|remove me)\b/.test(b)) return 'opt_out';
  if (/not interested|no thanks|no thank you/.test(b)) return 'not_interested';
  if (/\b(call|zoom|meet|chat)\b/.test(b)) return 'call';
  if (/\b(price|rate|rates|cost|how much|budget)\b/.test(b)) return 'price';
  return 'question';  // unsure → it lands in "Needs you" for a human to read
}

function catchStrayBounces_() {
  var n = 0;
  try {
    var bounced = {};
    GmailApp.search('from:(mailer-daemon OR postmaster) newer_than:2d', 0, 20).forEach(function (th) {
      th.getMessages().forEach(function (m) { (m.getPlainBody().match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig) || []).forEach(function (e) { bounced[e.toLowerCase()] = 1; }); });
    });
    readTable_('Leads').forEach(function (l) {
      if (l.email && SEQ.indexOf(l.status) >= 0 && bounced[String(l.email).toLowerCase()]) {
        updateLead_(l.id, { status: 'Bounced', next_action: '' }); log_('inbox', 'WARN', 'Bounced: ' + l.name); n++;
      }
    });
  } catch (e) { }
  return n;
}

function followUps_(s, me, stats) {
  if (s.paused_reason) return 0;
  var h = new Date().getHours(); if (h < SEND_HOURS[0] || h > SEND_HOURS[1]) return 0;
  var now = Date.now(), n = 0;
  var due = readTable_('Leads').filter(function (l) { return SEQ.indexOf(l.status) >= 0 && num(l.next_action) && num(l.next_action) <= now; });
  for (var i = 0; i < due.length && !timeUp_(); i++) {
    var t = today_(); if ((t.sent || 0) + (t.followups || 0) >= cap_()) break;
    var l = due[i], step = SEQ.indexOf(l.status);  // 0 = first email sent
    // Last look before writing: never follow up on someone who just replied (or bounced).
    if (checkThreads_(l, me, s, stats) !== 'none') continue;
    if (step >= 3) { updateLead_(l.id, { status: 'No Reply', next_action: '' }); continue; }
    var ids = threadsOf_(l), th = null; try { th = GmailApp.getThreadById(ids[0]); } catch (e) { }
    var subj = (th && th.getFirstMessageSubject()) || ('quick idea for ' + l.name);
    var opts = {}; if (s.sender_name) opts.name = s.sender_name;
    try {
      // Sent straight TO the lead (GmailThread.reply would answer our own last message, i.e. us).
      GmailApp.sendEmail(l.email, /^re:/i.test(subj) ? subj : 'Re: ' + subj, writeFollowUp_(l, step + 1, s) + footer_(s), opts);
    } catch (e) { failLead_(l, 'Follow-up failed: ' + String(e.message || e).slice(0, 120)); continue; }
    var tid = findSentThread_(l.email, subj);
    if (tid && ids.indexOf(tid) < 0) ids.push(tid);
    updateLead_(l.id, { status: SEQ[step + 1], thread_id: ids.join(','), last_contact: now, next_action: now + gap_(s, step + 1) * 864e5 });
    bump_('followups', 1); n++;
  }
  return n;
}

/** Finds the thread Gmail put our follow-up in (usually the original one). */
function findSentThread_(email, subj) {
  try {
    var q = 'in:sent to:' + email + ' newer_than:1d subject:"' + String(subj).replace(/^re:\s*/i, '').replace(/"/g, '') + '"';
    var th = GmailApp.search(q, 0, 1)[0];
    return th ? th.getId() : '';
  } catch (e) { return ''; }
}

function writeFollowUp_(l, n, s) {
  var r = ai_('Write follow-up #' + n + ' (of 3) to a cold email that got no reply. Recipient: ' + l.name + (l.first_name ? ' (' + l.first_name + ')' : '') +
    '. Sender is a ' + (s.sender_title || 'freelancer') + '. Facts about sender (use nothing else): ' + (s.about_me || 'none') +
    '. Under 60 words, friendly, no guilt-tripping, no signature' + (n === 3 ? ', say this is the last email' : '') + '. Return JSON {"body": "..."}', true);
  if (r && r.body) return String(r.body);
  var hi = l.first_name ? 'Hi ' + l.first_name + ',' : 'Hi again,';
  return [hi + '\n\nJust bumping this up in case it got buried. Happy to send a quick sample if that helps.',
    hi + '\n\nI know inboxes get busy. If editing help isn\'t a priority right now, no worries at all.',
    hi + '\n\nLast note from me — if you ever need a hand with your content, my door is open. Wishing you a great run!'][n - 1];
}

/* ============================== Rin: manager ============================== */

function manager_(manual) {
  var s = settings(), stats = statsList_(), t = today_();
  telegramPoll_();

  // Pause mail if bounces spike.
  var mailed = (t.sent || 0) + (t.followups || 0);
  if (!s.paused_reason && (t.bounces || 0) >= 3 && (t.bounces || 0) / Math.max(1, mailed) > 0.08) {
    s.paused_reason = 'Bounce rate is high today (' + t.bounces + ' bounces). Check your lead list, then resume.';
    saveSettings_(s); log_('manager', 'WARN', s.paused_reason); tg_('🛑 ' + s.paused_reason);
  }

  // Auto-scale once a day: raise the target when the last 3 days went cleanly.
  var p = props(), d = dayKey_();
  if (s.auto_scale === 'ON' && p.getProperty('LAST_SCALE') !== d && new Date().getHours() >= 20) {
    var last3 = stats.filter(function (x) { return x.date !== d; }).slice(-3);
    var sent = last3.reduce(function (a, x) { return a + (x.sent || 0) + (x.followups || 0); }, 0), bnc = last3.reduce(function (a, x) { return a + (x.bounces || 0); }, 0);
    if (last3.length === 3 && sent >= num(s.daily_target) * 2.5 && bnc / Math.max(1, sent) < 0.03 && num(s.daily_target) < Math.min(50, num(s.max_daily))) {
      s.daily_target = String(Math.min(Math.min(50, num(s.max_daily)), num(s.daily_target) + 2)); saveSettings_(s);
      log_('manager', 'INFO', 'Clean run — raised daily target to ' + s.daily_target + '.');
    }
    p.setProperty('LAST_SCALE', d);
  }

  // Wake up approvals you snoozed with "next week".
  readTable_('Approvals').forEach(function (a) {
    if (a.status === 'snoozed' && num(a.wake) && num(a.wake) <= Date.now()) {
      updateRow_('Approvals', APPR_COLS, a.id, { status: 'open', created: Date.now() });
      tg_('⏰ Reminder: ' + a.lead + ' — ' + a.message);
    }
  });

  // Nightly summary.
  if (new Date().getHours() === num(s.summary_hour) && p.getProperty('LAST_SUMMARY') !== d) {
    if (tg_(report_())) p.setProperty('LAST_SUMMARY', d);
  }
  trimLogs_();
}

function report_() {
  var t = today_(), c = {}, s = settings();
  readTable_('Leads').forEach(function (l) { c[l.status] = (c[l.status] || 0) + 1; });
  var open = readTable_('Approvals').filter(function (a) { return a.status === 'open'; }).length;
  return '🌙 Yoru Shift — ' + dayKey_() + '\n' +
    '🔍 Found ' + (t.found || 0) + ' · ✉️ Sent ' + (t.sent || 0) + '/' + cap_() + ' · 🔁 Follow-ups ' + (t.followups || 0) + '\n' +
    '💬 Replies ' + (t.replies || 0) + ' · 🔥 Hot ' + (c['Hot'] || 0) + ' · 🤝 Clients ' + (c['Client'] || 0) + ' · ↩️ Bounces ' + (t.bounces || 0) + '\n' +
    '✋ Waiting on you: ' + open + (s.paused_reason ? '\n🛑 ' + s.paused_reason : '');
}

/* ============================== Telegram ============================== */

function tg_(text, chat) {
  var p = props(), tok = p.getProperty('TG_BOT_TOKEN'), id = chat || p.getProperty('TG_CHAT_ID');
  if (!tok || !id) return false;
  var r = UrlFetchApp.fetch('https://api.telegram.org/bot' + tok + '/sendMessage', { method: 'post', contentType: 'application/json',
    payload: JSON.stringify({ chat_id: id, text: text }), muteHttpExceptions: true });
  return r.getResponseCode() === 200;
}

/**
 * Pairs Telegram with a one-time code, so only YOU can connect:
 * first press → we show a code; you send "/start CODE" to your bot in a private chat; press Connect again.
 */
function connectTelegram_() {
  var p = props(), tok = p.getProperty('TG_BOT_TOKEN');
  if (!tok) return '⚠️ Save your Telegram bot token first.';
  var r = fetchJson_('https://api.telegram.org/bot' + tok + '/getUpdates');
  if (!r || !r.ok) return '⚠️ Telegram said no — check the token.';
  var code = p.getProperty('TG_PAIR');
  if (code) {
    var hit = r.result.filter(function (u) {
      return u.message && u.message.chat && u.message.chat.type === 'private' && String(u.message.text || '').trim() === '/start ' + code;
    }).pop();
    if (hit) {
      p.setProperty('TG_CHAT_ID', String(hit.message.chat.id));
      p.deleteProperty('TG_PAIR');
      if (r.result.length) p.setProperty('TG_OFFSET', String(r.result[r.result.length - 1].update_id + 1));
      tg_('✈️ Yoru Shift connected! Commands: /report /pause /resume /link /newkey');
      return '✈️ Connected to Telegram!';
    }
  } else {
    code = Math.random().toString(36).slice(2, 8).toUpperCase();
    p.setProperty('TG_PAIR', code);
  }
  return '✈️ In Telegram, open your bot and send:  /start ' + code + '  — then press Connect again.';
}

/** Reads new Telegram messages from YOUR private chat only. */
function telegramPoll_() {
  var p = props(), tok = p.getProperty('TG_BOT_TOKEN'), chat = p.getProperty('TG_CHAT_ID');
  if (!tok || !chat) return;
  var r = fetchJson_('https://api.telegram.org/bot' + tok + '/getUpdates?timeout=0&offset=' + (p.getProperty('TG_OFFSET') || 0));
  if (!r || !r.ok || !r.result.length) return;
  r.result.forEach(function (u) {
    var m = u.message; if (!m || !m.chat || m.chat.type !== 'private' || String(m.chat.id) !== chat || !m.text) return;
    var cmd = m.text.trim().split(/\s+/)[0].toLowerCase();
    if (cmd === '/report') tg_(report_());
    else if (cmd === '/pause') { BOTS.forEach(function (b) { if (b !== 'manager') setBot_(b, false); }); tg_('⏸️ Everyone is off duty. Rin keeps watch.'); }
    else if (cmd === '/resume') { BOTS.forEach(function (b) { setBot_(b, true); }); var s = settings(); s.paused_reason = ''; saveSettings_(s); tg_('▶️ Everyone is back on shift.'); }
    else if (cmd === '/newkey') { resetKey(); var c2 = clockInCode_(); tg_('🔑 New key made — the old one stops working now.\n\n🎫 Clock-in code:\n' + (c2 || props().getProperty('ACCESS_KEY'))); }
    else if (cmd === '/link') { var c = clockInCode_(); tg_(c ? '🎫 Your clock-in code (paste it into the dashboard):\n' + c : '⚠️ Run clockIn in Apps Script once, then try /link again.'); }
    else tg_('Commands: /report /pause /resume /link /newkey');
  });
  p.setProperty('TG_OFFSET', String(r.result[r.result.length - 1].update_id + 1));
}

/* ============================== chat with the girls ============================== */

var PERSONA = {
  yuki: { bot: 'hunter', who: 'Yuki, the shy, sharp lead researcher. Adjusts her glasses, gets excited about clues.' },
  rin: { bot: 'manager', who: 'Rin, the cool, dry office manager. Short sentences, a little smug, very competent.' },
  hana: { bot: 'outreach', who: 'Hana, the cheerful mail-desk girl. Bubbly, uses ~ and ♪ sometimes.' },
  mei: { bot: 'inbox', who: 'Mei, the sleepy follow-up desk girl. Yawns, relaxed, but never misses a reply.' }
};
var OLD_KEYS = { barnaby: 'yuki', mortimer: 'rin', penelope: 'hana', gus: 'mei' };

function chat_(who, text, history) {
  who = OLD_KEYS[who] || who; var P = PERSONA[who]; if (!P) throw new Error('Unknown teammate');
  var t = String(text || '').toLowerCase(), action = 'none', result = '', m;
  var s = settings(), leads = null; function L() { return leads || (leads = readTable_('Leads')); }
  function Q(re) { return re.test(t); }

  // Questions first (they never change anything)…
  if (Q(/\b(best|top)\b/)) { action = 'status'; result = L().filter(function (l) { return l.status !== 'Skipped' && num(l.created) > Date.now() - 3 * 864e5; }).sort(function (a, b) { return num(b.score) - num(a.score); }).slice(0, 5).map(function (l) { return '⭐' + l.score + ' ' + l.name + ' — ' + l.reason; }).join('\n') || 'No new leads in the last 3 days.'; }
  else if (Q(/\bqueue\b/)) { var q = L().filter(function (l) { return l.status === 'New' && l.email; }); action = 'status'; result = '📦 ' + q.length + ' ready' + (q.length ? '. Next: ' + q.slice(0, 5).map(function (l) { return l.name; }).join(', ') : ' — the queue is empty.'); }
  else if (Q(/\brecent(ly)?\b|who did you (write|email)/)) { action = 'status'; result = L().filter(function (l) { return num(l.last_contact); }).sort(function (a, b) { return num(b.last_contact) - num(a.last_contact); }).slice(0, 6).map(function (l) { return '✉️ ' + l.name + ' (' + l.status + ')'; }).join('\n') || 'Nobody yet.'; }
  else if (Q(/\bhot\b/)) { action = 'status'; result = L().filter(function (l) { return l.status === 'Hot'; }).slice(0, 10).map(function (l) { return '🔥 ' + l.name; }).join('\n') || 'No hot leads yet.'; }
  else if (Q(/waiting on me|\bneeds? me\b|\bapprovals?\b/)) { action = 'status'; result = readTable_('Approvals').filter(function (a) { return a.status === 'open'; }).map(function (a) { return '✋ ' + a.lead + ': ' + a.message; }).join('\n') || 'Nothing waiting on you.'; }
  else if (Q(/how many repl|\breplies today\b/)) { action = 'status'; result = '💬 ' + (today_().replies || 0) + ' replies today.'; }
  // …then actions, matched on whole words only.
  else if ((m = text.match(/add keyword[:\s]+(.+)/i))) { var kw = m[1].trim(), k = list_(s.keywords); if (k.indexOf(kw) < 0) k.push(kw); s.keywords = k.join(', '); saveSettings_(s); action = 'add_keyword'; result = '🔑 Keywords: ' + s.keywords; }
  else if (Q(/\bkeywords?\b/)) { action = 'status'; result = '🔑 ' + (s.keywords || '(none)'); }
  else if ((m = t.match(/\btarget to (\d+)\b/))) { var n = Math.max(1, Math.min(50, num(m[1]))); s.daily_target = String(n); saveSettings_(s); action = 'set_target'; result = '🎯 Daily target: ' + n + ' (today\'s cap ' + cap_() + ')'; }
  else if (Q(/\btelegram\b|\bsummary\b/)) { action = 'status'; result = tg_(report_()) ? '✈️ Sent to Telegram.' : '⚠️ Telegram isn\'t connected yet.'; }
  else if (Q(/\b(report|problems?|status)\b|how('s| is) it going/)) { action = 'status'; result = report_(); }
  else if (Q(/\b(pause|stop) (everyone|all)\b|\beveryone\b.*\b(break|stop|pause|rest)\b/)) { BOTS.forEach(function (b) { if (b !== 'manager') setBot_(b, false); }); action = 'pause_all'; result = '⏸️ Yuki, Hana and Mei are off duty.'; }
  else if (Q(/\b(everyone|all) back\b|\bresume all\b|\beveryone\b.*\bwork\b/)) { BOTS.forEach(function (b) { setBot_(b, true); }); s.paused_reason = ''; saveSettings_(s); action = 'resume_all'; result = '▶️ Everyone is on shift.'; }
  else if (Q(/\b(take a break|go home|go to sleep|sleep|rest|off duty)\b/)) { setBot_(P.bot, false); action = 'sleep'; result = '🌙 ' + cap1_(who) + ' is off duty.'; }
  else if (Q(/\b(back to work|wake up|start working|on shift)\b/)) { setBot_(P.bot, true); action = 'wake'; result = '☕ ' + cap1_(who) + ' is on shift.'; }
  else if (Q(/\b(go hunt|hunt now|hunt|search now|send the next|send one now|check the inbox|check inbox|run now)\b/)) { runBot_(P.bot, true); action = 'run'; result = '⚡ Done — check the log.'; }

  var ctx = 'Facts right now: ' + report_().replace(/\n/g, ' | ');
  var hist = (history || []).slice(-6).map(function (h) { return (h.me ? 'Boss: ' : cap1_(who) + ': ') + String(h.text || '').slice(0, 300); }).join('\n');
  var r = ai_('You are ' + P.who + ' You work in "Yoru Shift", a cozy night office of 4 anime girls who find clients for your boss (' + (s.sender_name || 'the boss') +
    '), a ' + (s.sender_title || 'freelancer') + '. Stay in character, 1-2 short sentences, a little Japanese flavour is fine. Never invent numbers; use only these.\n' +
    ctx + '\n' + (result ? 'You just did this, the result is shown separately: ' + result + '\n' : '') + hist + '\nBoss: ' + String(text).slice(0, 500) + '\n' + cap1_(who) + ':', false);
  var reply = r ? String(r).trim() : (result ? 'Hai! ✨' : 'Hmm… try one of the quick buttons below~');
  return { reply: reply, action: action, result: result };
}

/* ============================== approvals ============================== */

function resolveApproval_(id, action) {
  var a = readTable_('Approvals').filter(function (x) { return x.id === id; })[0];
  if (!a) return '⚠️ Not found.';
  if (action === 'delay') { updateRow_('Approvals', APPR_COLS, id, { status: 'snoozed', wake: Date.now() + 7 * 864e5 }); return '⏳ I\'ll remind you about this next week.'; }
  updateRow_('Approvals', APPR_COLS, id, { status: action });
  if (action === 'schedule') { updateLead_(a.leadId, { status: 'Call Pending' }); return '📞 Marked as a call — reply to them with a time.'; }
  updateLead_(a.leadId, { status: 'Waiting on You' }); return '✋ It\'s yours — reply from Gmail.';
}

/* ============================== storage helpers ============================== */

function props() { return PropertiesService.getScriptProperties(); }
function book() { var id = props().getProperty('SHEET_ID'); if (!id) throw new Error('Run setup() first'); return SpreadsheetApp.openById(id); }

function sheet_(name, cols) {
  var ss = book(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(cols); sh.setFrozenRows(1); sh.getRange(1, 1, 1, cols.length).setFontWeight('bold'); }
  else {
    // Older sheets: add any new columns to the header row.
    var head = sh.getRange(1, 1, 1, cols.length).getValues()[0];
    if (head.some(function (h, j) { return h !== cols[j]; })) sh.getRange(1, 1, 1, cols.length).setValues([cols]);
  }
  return sh;
}

function readTable_(name) {
  var sh = book().getSheetByName(name); if (!sh) return [];
  var v = sh.getDataRange().getValues(), h = v.shift();
  return v.map(function (r, i) { var o = { _row: i + 2 }; h.forEach(function (k, j) { o[k] = r[j] === '' ? '' : (typeof r[j] === 'number' ? r[j] : String(r[j])); }); return o; });
}

/** Stops Sheets from turning text into formulas, numbers or dates (e.g. a Gmail thread id like "1234e5"). */
function safe_(v) { if (typeof v === 'string' && (/^[=+\-@]/.test(v) || /^[\d\s.,:\/eE+-]+$/.test(v))) return "'" + v; return v == null ? '' : v; }
function appendRow_(name, cols, o) { sheet_(name, cols).appendRow(cols.map(function (c) { return safe_(o[c]); })); }

function updateRow_(name, cols, id, patch) {
  var sh = sheet_(name, cols), ids = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) {
    var row = sh.getRange(i + 2, 1, 1, cols.length), vals = row.getValues()[0];
    cols.forEach(function (c, j) { if (c in patch) vals[j] = patch[c]; });
    // Re-protect EVERY cell: getValues() drops the leading ' that keeps text from becoming a formula or a number.
    row.setValues([vals.map(safe_)]); return true;
  }
  return false;
}
function updateLead_(id, patch) { return updateRow_('Leads', LEAD_COLS, id, patch); }
function findLead_(id) { return readTable_('Leads').filter(function (l) { return l.id === id; })[0]; }

function knownKeys_() {
  var k = {};
  readTable_('Leads').forEach(function (l) { if (l.key) k[l.key] = 1; if (l.email) k['em:' + String(l.email).toLowerCase()] = 1; });
  return k;
}

function log_(bot, level, msg) {
  try { appendRow_('Logs', LOG_COLS, { time: Date.now(), bot: bot, level: level, msg: msg }); } catch (e) { }
}
function trimLogs_() {
  var sh = book().getSheetByName('Logs'); if (!sh) return;
  var extra = sh.getLastRow() - 1 - 1000; if (extra > 0) sh.deleteRows(2, extra);
}

function settings() {
  var s = JSON.parse(props().getProperty('SETTINGS') || '{}'), o = {};
  for (var k in DEFAULTS) o[k] = k in s ? s[k] : DEFAULTS[k];
  return o;
}
function saveSettings_(s) { props().setProperty('SETTINGS', JSON.stringify(s)); }
function botState_() { return JSON.parse(props().getProperty('BOTS') || '{}'); }

/* stats: one small object per day, last 30 days, kept in script properties */
function dayKey_(d) { return Utilities.formatDate(d || new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function statsMap_() { return JSON.parse(props().getProperty('STATS') || '{}'); }
function statsList_() { var m = statsMap_(); return Object.keys(m).sort().map(function (k) { var o = m[k]; o.date = k; return o; }); }
function today_() { return statsMap_()[dayKey_()] || {}; }
function bump_(field, n) {
  var m = statsMap_(), d = dayKey_(); m[d] = m[d] || {}; m[d][field] = (m[d][field] || 0) + n;
  var keys = Object.keys(m).sort(); while (keys.length > 30) delete m[keys.shift()];
  props().setProperty('STATS', JSON.stringify(m));
}

/** Today's email cap: warm-up grows +2/day from warmup_start, never above target or the 50 ceiling. */
function cap_() {
  var s = settings(), first = num(props().getProperty('FIRST_SEND'));
  var days = first ? Math.floor((Date.now() - first) / 864e5) : 0;
  return Math.max(1, Math.min(num(s.daily_target), Math.min(50, num(s.max_daily)), num(s.warmup_start) + days * 2));
}
function gap_(s, step) { var d = list_(s.followup_days).map(num); return d[Math.min(step, d.length - 1)] || 4; }

/* ============================== net helpers ============================== */

function ai_(prompt, json) {
  var p = props(), key = p.getProperty('GEMINI_API_KEY'), s = settings();
  if (!key) return null;
  if ((today_().ai_calls || 0) >= num(s.ai_daily_budget)) return null;
  // Gemini's free tier allows ~10 requests a minute: keep a polite gap between calls.
  var wait = LAST_AI + 6500 - Date.now(); if (wait > 0) Utilities.sleep(wait);
  LAST_AI = Date.now();
  bump_('ai_calls', 1);
  try {
    var r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(s.gemini_model || 'gemini-2.5-flash') + ':generateContent',
      { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, muteHttpExceptions: true,
        payload: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: json ? { responseMimeType: 'application/json', temperature: 0.7 } : { temperature: 0.9 } }) });
    if (r.getResponseCode() !== 200) { log_('manager', 'WARN', 'Gemini error ' + r.getResponseCode()); return null; }
    var txt = JSON.parse(r.getContentText()).candidates[0].content.parts[0].text;
    if (!json) return txt;
    var o = JSON.parse(String(txt).replace(/^```(json)?\s*|\s*```$/g, ''));
    return o && typeof o === 'object' ? o : null;
  } catch (e) { return null; }
}

function yt_(path, params) {
  params.key = props().getProperty('YT_API_KEY');
  var q = Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
  var r = UrlFetchApp.fetch('https://www.googleapis.com/youtube/v3/' + path + '?' + q, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('YouTube ' + path + ' error ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}

function fetchText_(url) {
  try { var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'YoruShift/1.0' } }); return r.getResponseCode() === 200 ? r.getContentText() : ''; }
  catch (e) { return ''; }
}
function fetchJson_(url) { var t = fetchText_(url); try { return t ? JSON.parse(t) : null; } catch (e) { return null; } }

/* ============================== tiny utils ============================== */

function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function list_(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(String); }
function uniq_(v, i, a) { return v && a.indexOf(v) === i; }
function cap1_(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function newKey_() { return Utilities.getUuid().replace(/-/g, ''); }
function findEmail_(t) {
  var m = String(t).match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig) || [];
  m = m.map(function (e) { return e.toLowerCase(); }).filter(function (e) { return validEmail_(e) && !/\.(png|jpe?g|gif|webp)$/.test(e) && !/example\.(com|org)$/.test(e); });
  return m.length ? m[0] : '';
}

function validEmail_(e) { return /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(String(e || '')) && !/\.\.|^\.|\.@/.test(String(e)); }
function myEmail_() { return Session.getEffectiveUser().getEmail().toLowerCase(); }
function threadsOf_(l) { return String(l.thread_id || '').split(',').map(function (x) { return x.trim(); }).filter(String); }
var DEADLINE = 0, LAST_AI = 0, HUNT_AI_MAX = 10;
/** Google stops a run after 6 minutes; we wrap up after 4.5. */
function startClock_() { DEADLINE = Date.now() + 270000; }
function timeUp_() { return DEADLINE > 0 && Date.now() > DEADLINE; }
function cleanBody_(b) {
  return String(b).split(/\r?\n/).filter(function (l) { return !/^>/.test(l); }).join('\n')
    .split(/\nOn .{5,80}wrote:\s*\n/)[0].trim();
}
