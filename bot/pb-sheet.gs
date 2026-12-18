/**
 * SoulBane PB bot: the PB sheet's side.
 *
 * Make a new Google Sheet, open Extensions > Apps Script, and paste this in as the only file. In Project Settings >
 * Script properties, add BOT_SECRET with the same phrase as the Worker's SHEET_SECRET. Then deploy it as a
 * Web app: Execute as Me, Who has access Anyone. See README.md.
 *
 * It makes two tabs the first time the bot calls it:
 *   PBs          one row per player for each raid or boss, mode and team size (1 for solo). The website shows exactly this tab,
 *                so mods can fix or delete a row by hand.
 *   Submissions  every /pb, with who reviewed it and why. It holds Discord IDs and never goes to the website.
 *
 * The Web app URL answers the bot (with the secret) and gives the website the PBs tab (no secret needed).
 */

const PB_TABS = { pbs: 'PBs', submissions: 'Submissions' };
const PB_HEADINGS = ['RSN', 'Raid or boss', 'Mode', 'Team size', 'Time', 'Date'];
const SUB_HEADINGS = ['ID', 'Submitted', 'Discord name', 'Discord ID', 'RSN', 'Raid or boss', 'Mode', 'Team size', 'Time', 'Note',
  'Status', 'Reviewer', 'Reviewed', 'Reason', 'Review message', 'Receipt'];
const SUB = Object.fromEntries(SUB_HEADINGS.map((name, k) => [name, k]));   // column positions, counted from 0

// The website: everything on the PBs tab, and nothing else.
function doGet() {
  try {
    const tab = SpreadsheetApp.getActive().getSheetByName(PB_TABS.pbs);
    const pbs = (tab ? pbRows(tab) : [])
      .map(p => ({ rsn: p.rsn, raid: p.raid, mode: p.mode, players: p.players, time: p.time, date: p.date }));
    return pbJson({ ok: true, pbs });
  } catch (err) {
    return pbJson({ ok: false, error: 'The PB sheet couldn\'t be read: ' + (err && err.message || err) });
  }
}

function doPost(e) {
  try {
    return pbJson(pbRequest(SpreadsheetApp.getActive(), JSON.parse(e.postData.contents)));
  } catch (err) {
    return pbJson({ ok: false, error: 'The PB sheet script failed: ' + (err && err.message || err) });
  }
}

function pbRequest(book, request) {
  const secret = PropertiesService.getScriptProperties().getProperty('BOT_SECRET');
  if (!secret || String(request.secret) !== secret) {
    Utilities.sleep(1500);
    return { ok: false, error: 'The bot isn\'t allowed to use the PB sheet. Check BOT_SECRET and SHEET_SECRET match.' };
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'The PB sheet is busy. Try again in a moment.' };
  try {
    const pbs = pbTab(book, PB_TABS.pbs, PB_HEADINGS);
    const subs = pbTab(book, PB_TABS.submissions, SUB_HEADINGS);
    if (request.action === 'ping') return { ok: true, count: pbRows(pbs).length };
    if (request.action === 'submit') return pbSubmit(pbs, subs, request);
    if (request.action === 'links') return pbLinks(subs, request);
    if (request.action === 'approve') return pbReview(pbs, subs, request, 'Approved');
    if (request.action === 'reject') return pbReview(pbs, subs, request, 'Rejected');
    return { ok: false, error: 'Unknown PB action.' };
  } finally {
    lock.releaseLock();
  }
}

// Checks the result beats the player's current PB, then records the submission as Pending.
function pbSubmit(pbs, subs, request) {
  if (pbFindSub(subs, request.id)) return { ok: false, error: 'That submission was already recorded.' };
  const rows = pbRows(pbs);
  const asked = String(request.rsn || '').trim() || pbLastRsn(subs, request.playerId);
  if (!asked) return { ok: false, error: 'The bot doesn\'t know your RSN yet. Use /pb again and fill in the rsn option. You only need to do it once.' };
  const known = rows.find(p => pbSame(p.rsn, asked));
  const entry = { rsn: known ? known.rsn : asked, raid: String(request.raid), mode: String(request.mode),
    players: String(request.players), time: String(request.time) };
  if (!pbScore(entry.time)) return { ok: false, error: '"' + entry.time + '" isn\'t a time.' };
  const standing = pbStanding(rows, entry);
  if (standing.mine && pbScore(standing.mine.time) <= pbScore(entry.time)) {
    return { ok: false, error: entry.rsn + ' already has ' + pbShown(standing.mine.time) + ' on that leaderboard, so ' + pbShown(entry.time) + ' isn\'t a new PB.' };
  }
  const row = new Array(SUB_HEADINGS.length).fill('');
  row[SUB.ID] = String(request.id);
  row[SUB['Discord name']] = pbText(request.player);
  row[SUB['Discord ID']] = String(request.playerId);
  row[SUB.RSN] = pbText(entry.rsn);
  row[SUB['Raid or boss']] = entry.raid;
  row[SUB.Mode] = entry.mode;
  row[SUB['Team size']] = entry.players;
  row[SUB.Time] = entry.time;
  row[SUB.Note] = pbText(request.note);
  row[SUB.Status] = 'Pending';
  const r = subs.getLastRow() + 1;
  subs.getRange(r, 1, 1, row.length).setNumberFormat('@').setValues([row]);
  subs.getRange(r, SUB.Submitted + 1).setNumberFormat('yyyy-mm-dd hh:mm').setValue(new Date());
  return pbAnswer(entry, standing, { playerId: String(request.playerId) });
}

// Approve or reject a Pending submission. Approving adds the time to the PBs tab, or replaces the player's old one.
function pbReview(pbs, subs, request, status) {
  const r = pbFindSub(subs, request.id);
  if (!r) return { ok: false, error: 'That submission isn\'t on the Submissions tab any more.' };
  const v = subs.getRange(r, 1, 1, SUB_HEADINGS.length).getDisplayValues()[0];
  if (v[SUB.Status] !== 'Pending') return { ok: false, error: 'This PB was already ' + v[SUB.Status].toLowerCase() + ' by ' + (v[SUB.Reviewer] || 'a mod') + '.' };
  const entry = { rsn: v[SUB.RSN], raid: v[SUB['Raid or boss']], mode: v[SUB.Mode], players: v[SUB['Team size']], time: v[SUB.Time] };
  const standing = pbStanding(pbRows(pbs), entry);
  if (status === 'Approved') {
    if (standing.mine && pbScore(standing.mine.time) <= pbScore(entry.time)) {
      return { ok: false, error: entry.rsn + ' now has ' + pbShown(standing.mine.time) + ' approved, which is as good or better. Reject this one instead.' };
    }
    const submitted = subs.getRange(r, SUB.Submitted + 1).getValue();
    const day = Utilities.formatDate(submitted instanceof Date ? submitted : new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    const row = standing.mine ? standing.mine.row : pbs.getLastRow() + 1;
    // Plain text, so Sheets doesn't turn 14:28.8 into a time of day or 11-15 into a date.
    pbs.getRange(row, 1, 1, PB_HEADINGS.length).setNumberFormat('@')
      .setValues([[pbText(entry.rsn), entry.raid, entry.mode, entry.players, entry.time, day]]);
  }
  subs.getRange(r, SUB.Status + 1).setValue(status);
  subs.getRange(r, SUB.Reviewer + 1).setValue(pbText(request.reviewer));
  subs.getRange(r, SUB.Reviewed + 1).setNumberFormat('yyyy-mm-dd hh:mm').setValue(new Date());
  if (status === 'Rejected') subs.getRange(r, SUB.Reason + 1).setValue(pbText(request.reason));
  SpreadsheetApp.flush();
  const record = !standing.best || pbScore(entry.time) < pbScore(standing.best.time);
  return pbAnswer(entry, standing, { playerId: v[SUB['Discord ID']], status, record });
}

function pbLinks(subs, request) {
  const r = pbFindSub(subs, request.id);
  if (!r) return { ok: false, error: 'No submission with that ID.' };
  subs.getRange(r, SUB['Review message'] + 1, 1, 2).setValues([[String(request.review || ''), String(request.receipt || '')]]);
  return { ok: true };
}

// ------------------------------------------------------------------ helpers

// The player's own row and the best row for the same raid or boss, mode and team size.
// Times only count against times, and levels against levels.
function pbStanding(rows, entry) {
  const board = rows.filter(p => pbSame(p.raid, entry.raid) && pbSame(p.mode, entry.mode) && pbSame(p.players, entry.players) &&
    pbScore(p.time) && pbIsLevel(p.time) === pbIsLevel(entry.time));
  return {
    mine: board.find(p => pbSame(p.rsn, entry.rsn)) || null,
    best: board.reduce((a, b) => (!a || pbScore(b.time) < pbScore(a.time) ? b : a), null),
  };
}

function pbAnswer(entry, standing, extra) {
  return Object.assign({ ok: true }, entry, {
    previous: standing.mine ? standing.mine.time : '',
    best: standing.best ? standing.best.time : '', bestBy: standing.best ? standing.best.rsn : '',
  }, extra);
}

function pbRows(tab) {
  const last = tab.getLastRow();
  if (last < 2) return [];
  return tab.getRange(2, 1, last - 1, PB_HEADINGS.length).getDisplayValues()
    .map((v, k) => ({ rsn: v[0].trim(), raid: v[1].trim(), mode: v[2].trim(), players: v[3].trim(), time: v[4].trim(), date: v[5].trim(), row: k + 2 }))
    .filter(p => p.rsn);
}

// The RSN on the player's latest submission that wasn't rejected.
function pbLastRsn(subs, playerId) {
  const last = subs.getLastRow();
  if (last < 2) return '';
  const rows = subs.getRange(2, 1, last - 1, SUB_HEADINGS.length).getDisplayValues();
  for (let k = rows.length - 1; k >= 0; k--) {
    if (rows[k][SUB['Discord ID']] === String(playerId) && rows[k][SUB.Status] !== 'Rejected') return rows[k][SUB.RSN];
  }
  return '';
}

function pbFindSub(subs, id) {
  const last = subs.getLastRow();
  if (last < 2) return 0;
  const ids = subs.getRange(2, 1, last - 1, 1).getDisplayValues();
  for (let k = ids.length - 1; k >= 0; k--) if (ids[k][0] === String(id)) return k + 2;
  return 0;
}

function pbTab(book, name, headings) {
  let tab = book.getSheetByName(name);
  if (!tab) {
    tab = book.insertSheet(name);
    // Plain text all the way down, so times typed by hand stay as typed.
    tab.getRange(1, 1, tab.getMaxRows(), headings.length).setNumberFormat('@');
    tab.getRange(1, 1, 1, headings.length).setValues([headings]).setFontWeight('bold');
    tab.setFrozenRows(1);
  }
  return tab;
}

// 14:28.8 or 1:02:15.0 in seconds, or 0 if it isn't a time.
function pbSeconds(time) {
  const m = /^(?:(\d+):)?(\d+):(\d{2}(?:\.\d+)?)$/.exec(String(time).trim());
  return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

// A plain whole number is a level, such as the deepest delve. Times always have a colon.
const pbIsLevel = time => /^\d+$/.test(String(time).trim());
const pbShown = time => (pbIsLevel(time) ? 'Delve ' + time : time);

// A result as a number where lower is better: the seconds, or minus the level. 0 if it's neither.
function pbScore(time) {
  return pbIsLevel(time) ? -Number(time) : pbSeconds(time);
}

// Matches names however they're typed: RSNs treat spaces, underscores and hyphens the same, as the game does.
function pbSame(a, b) {
  const key = s => String(s).trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  return key(a) === key(b);
}

// Text from Discord is stored as plain text, never as a formula.
function pbText(value) {
  const s = String(value == null ? '' : value).trim().slice(0, 500);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function pbJson(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
