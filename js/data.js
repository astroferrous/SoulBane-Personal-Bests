'use strict';
// Loads the approved PBs from the PB sheet and sorts them into boards.

const CACHE_KEY = 'soulbane-pbs';

const key = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

// 14:28.8 or 1:02:15.6 in seconds, or 0 if it isn't a time.
function seconds(time) {
  const m = /^(?:(\d+):)?(\d+):(\d{2}(?:\.\d+)?)$/.exec(String(time).trim());
  return m ? Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

// Teammates submit separately, so their dates can differ. The same time within this many days is taken as one team.
const TEAM_DAYS = 7;
const daysApart = (a, b) => (a === b ? 0 : Math.abs(Date.parse(a) - Date.parse(b)) / 864e5);   // NaN, so never a match, if a date can't be read

// A result as a number where lower is better: the seconds, or minus the level for a mode that ranks levels. 0 if it can't be read.
const score = (activity, mode, time) =>
  (mode !== activity.levelMode ? seconds(time) : /^\d+$/.test(String(time).trim()) ? -Number(time) : 0);

// Builds { board(raid, mode, size), skipped } from the sheet's rows. Each board is a list of runs, best first:
// players with the same time within TEAM_DAYS were one team, up to the team size, so they're one run,
// { rsns, time, date, rank }, dated by whoever submitted first.
// Separate runs with the same time share a rank. Rows typed by hand that don't match a raid, mode, team size or time are counted as skipped.
function buildBoards(rows) {
  const boards = new Map();
  const id = (raid, mode, size) => [raid.name, mode, size].join('|');
  let skipped = 0;
  const dated = rows.map(row => ({ ...row, date: String(row.date || '').trim() })).sort((a, b) => a.date.localeCompare(b.date));
  for (const row of dated) {
    const raid = ACTIVITIES.find(r => key(r.name) === key(row.raid));
    const mode = raid?.modes.find(m => key(m) === key(row.mode));
    const size = raid?.sizes.find(s => s === key(row.players) || (s === '1' && key(row.players) === 'solo'));
    const result = mode ? score(raid, mode, row.time) : 0;
    if (!size || !result || !row.rsn) { skipped++; continue; }
    const at = id(raid, mode, size);
    if (!boards.has(at)) boards.set(at, []);
    const date = row.date, board = boards.get(at);
    const team = board.find(run => run.score === result && run.rsns.length < Number(size) && daysApart(run.date, date) <= TEAM_DAYS);
    if (team) team.rsns.push(row.rsn);
    else board.push({ rsns: [row.rsn], time: (mode === raid.levelMode ? 'Delve ' : '') + row.time.trim(), score: result, date, size });
  }
  for (const board of boards.values()) {
    board.forEach(run => run.rsns.sort((a, b) => a.localeCompare(b)));
    board.sort((a, b) => a.score - b.score || a.date.localeCompare(b.date) || a.rsns[0].localeCompare(b.rsns[0]));
    board.forEach((run, k) => { run.rank = k && board[k - 1].score === run.score ? board[k - 1].rank : k + 1; });
  }
  return { board: (raid, mode, size) => boards.get(id(raid, mode, size)) || [], skipped };
}

// The runs holding the best time on a board (more than one when separate runs tie).
const holders = board => board.filter(run => run.rank === 1);

// The fastest time for a raid and mode at any team size: { time, size, holders }, or null with no times yet.
function fastest(boards, raid, mode) {
  const bests = raid.sizes.map(size => holders(boards.board(raid, mode, size))).filter(h => h.length);
  if (!bests.length) return null;
  const top = bests.reduce((a, b) => (b[0].score < a[0].score ? b : a));
  return { time: top[0].time, size: top[0].size, holders: top };
}

// Everyone on the leaderboards, for the Hall of Fame: [{ rsn, boards, places: [1sts, 2nds, 3rds], rank }], most leaderboards first.
// Each raid, mode and team size is one leaderboard, and so is each boss, wave challenge and mode.
// The same number is split by 1st places, then 2nds, then 3rds. Players level on all of it share a rank.
function standings(boards) {
  const players = new Map();
  for (const activity of ACTIVITIES) for (const mode of activity.modes) for (const size of activity.sizes) {
    const counted = new Set();   // once per leaderboard, even if the sheet has a player on it twice
    for (const run of boards.board(activity, mode, size)) for (const rsn of run.rsns) {
      const who = key(rsn).replace(/[\s_-]+/g, ' ');   // the same player however the RSN is typed, as in the sheet
      if (counted.has(who)) continue;
      counted.add(who);
      if (!players.has(who)) players.set(who, { rsn, boards: 0, places: [0, 0, 0] });
      const player = players.get(who);
      player.boards++;
      if (run.rank <= 3) player.places[run.rank - 1]++;
    }
  }
  const order = (a, b) => b.boards - a.boards || b.places[0] - a.places[0] || b.places[1] - a.places[1] || b.places[2] - a.places[2];
  const list = [...players.values()].sort((a, b) => order(a, b) || a.rsn.localeCompare(b.rsn));
  list.forEach((player, k) => { player.rank = k && !order(list[k - 1], player) ? list[k - 1].rank : k + 1; });
  return list;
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
