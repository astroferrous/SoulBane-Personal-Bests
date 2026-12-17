'use strict';
// Loads the approved PBs from the PB sheet and sorts them into boards.

const CACHE_KEY = 'soulbane-pbs';

const key = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

// 14:28.8 or 1:02:15.6 in seconds, or 0 if it isn't a time.
function seconds(time) {
  const m = /^(?:(\d+):)?(\d+):(\d{2}(?:\.\d+)?)$/.exec(String(time).trim());
  return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

// Builds { board(raid, mode, size), skipped } from the sheet's rows. Each board is a list of runs, fastest first:
// players with the same time on the same day were one team, so they're one run, { rsns, time, date, rank }.
// Separate runs with the same time share a rank. Rows typed by hand that don't match a raid, mode, team size or time are counted as skipped.
function buildBoards(rows) {
  const boards = new Map();
  const id = (raid, mode, size) => [raid.id, mode, size].join('|');
  let skipped = 0;
  for (const row of rows) {
    const raid = RAIDS.find(r => key(r.name) === key(row.raid));
    const mode = raid?.modes.find(m => key(m) === key(row.mode));
    const size = raid?.sizes.find(s => s === key(row.players) || (s === '1' && key(row.players) === 'solo'));
    const secs = seconds(row.time);
    if (!mode || !size || !secs || !row.rsn) { skipped++; continue; }
    const at = id(raid, mode, size);
    if (!boards.has(at)) boards.set(at, []);
    const date = String(row.date || '').trim(), board = boards.get(at);
    const team = board.find(run => run.secs === secs && run.date === date);
    if (team) team.rsns.push(row.rsn);
    else board.push({ rsns: [row.rsn], time: row.time.trim(), secs, date, size });
  }
  for (const board of boards.values()) {
    board.forEach(run => run.rsns.sort((a, b) => a.localeCompare(b)));
    board.sort((a, b) => a.secs - b.secs || a.date.localeCompare(b.date) || a.rsns[0].localeCompare(b.rsns[0]));
    board.forEach((run, k) => { run.rank = k && board[k - 1].secs === run.secs ? board[k - 1].rank : k + 1; });
  }
  return { board: (raid, mode, size) => boards.get(id(raid, mode, size)) || [], skipped };
}

// The runs holding the best time on a board (more than one when separate runs tie).
const holders = board => board.filter(run => run.rank === 1);

// The fastest time for a raid and mode at any team size: { time, size, holders }, or null with no times yet.
function fastest(boards, raid, mode) {
  const bests = raid.sizes.map(size => holders(boards.board(raid, mode, size))).filter(h => h.length);
  if (!bests.length) return null;
  const top = bests.reduce((a, b) => (b[0].secs < a[0].secs ? b : a));
  return { time: top[0].time, size: top[0].size, holders: top };
}

function saved() {
  try {
    const copy = JSON.parse(localStorage.getItem(CACHE_KEY));
    return Array.isArray(copy?.rows) ? copy : null;
  } catch { return null; }
}

// Calls render(boards, status) with the saved copy, then with the sheet's times, and again on every refresh.
function watchTimes(render) {
  if (!SITE.sheetUrl) { render(buildBoards(DEMO), { demo: true }); return; }
  let busy = false;
  const copy = saved();
  if (copy) render(buildBoards(copy.rows), { at: copy.at });
  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      const response = await fetch(SITE.sheetUrl, { credentials: 'omit', signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error('the sheet answered ' + response.status);
      const answer = await response.json();
      if (!answer.ok || !Array.isArray(answer.pbs)) throw new Error(answer.error || 'the sheet sent something unexpected');
      const fresh = { rows: answer.pbs, at: Date.now() };
      render(buildBoards(fresh.rows), { at: fresh.at });
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(fresh)); } catch {}
    } catch (error) {
      const last = saved();
      render(last ? buildBoards(last.rows) : null, { at: last?.at, error: error.name === 'SyntaxError' ? 'the sheet sent a page instead of times' : error.message });
    } finally {
      busy = false;
    }
  }
  refresh();
  setInterval(() => { if (!document.hidden) refresh(); }, SITE.refreshSeconds * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}
