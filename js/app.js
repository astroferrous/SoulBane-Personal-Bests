'use strict';
// The pages: Hall of Fame, Raids, Bosses, Waves and How to submit.

const TABS = [
  ['hall', 'Hall of Fame', hallPage],
  ['raids', 'Raids', raidsPage],
  ['bosses', 'Bosses', bossesPage],
  ['waves', 'Waves', wavesPage],
  ['submit', 'How to submit', submitPage],
];
const $ = selector => document.querySelector(selector);

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue;
    if (name === 'class') node.className = value;
    else if (name === 'color') node.style.setProperty('--raid', value);
    else node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat(Infinity).filter(c => c != null && c !== false && c !== ''));
  return node;
}

const slug = mode => mode.toLowerCase().split(' ')[0];   // normal, challenge, hard, expert
const sizeText = size => ({ 1: 'Solo', 2: 'Duo', 3: 'Trio' })[size] || size + ' players';
const raidLink = (raid, mode) => `#raids/${raid.id}/${slug(mode)}`;
const dateText = date => {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T12:00:00') : null;
  return day && !isNaN(day) ? day.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : date;
};
// Names as "A, B and C", from a list of runs. Separate runs that tie are split with "/".
const names = runs => runs.map((run, r) => [r ? ' / ' : '',
  run.rsns.map((rsn, k) => [k ? (k === run.rsns.length - 1 ? ' and ' : ', ') : '', h('span', { class: 'rsn' }, rsn)])]);

// A ranked table of runs.
const rankTable = runs => h('table', {},
  h('thead', {}, h('tr', {}, ['Rank', 'Player', 'Time', 'Date'].map(t => h('th', { class: t.toLowerCase() }, t === 'Time' && runs[0].score < 0 ? 'Level' : t)))),
  h('tbody', {}, rankRows(runs)));
const rankRows = runs => runs.map(run => h('tr', { class: run.rank <= 3 ? 'top-' + run.rank : null },
  h('td', { class: 'rank' }, String(run.rank)), h('td', { class: 'rsn' }, names([run])),
  h('td', { class: 'time' }, run.time), h('td', { class: 'date' }, dateText(run.date))));

// ------------------------------------------------------------ Hall of Fame
const CUPS = ['#ffd24a', '#cfd8e0', '#d98a4a'];
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function hallPage(boards) {
  const players = standings(boards);
  if (!players.length) return h('p', { class: 'panel note' }, 'No one is on the leaderboards yet. ', h('a', { href: '#submit' }, 'Submit the first time.'));
  return h('div', { class: 'fame' },
    h('div', { class: 'podium' }, players.slice(0, 3).map((player, k) => h('section', { class: 'panel trophy step-' + (k + 1), color: CUPS[player.rank - 1] },
      alcove({ cup: true, item: ['Gold', 'Silver', 'Bronze'][player.rank - 1] + ' cup', color: CUPS[player.rank - 1] }, true),
      h('div', { class: 'plaque' },
        h('span', { class: 'big-name' }, player.rsn),
        h('span', {}, 'On ' + count(player.boards, 'leaderboard', 'leaderboards')),
        h('small', {}, count(player.places[0], '1st place', '1st places')))))),
    h('section', { class: 'panel board standings' },
      h('h2', {}, 'Most leaderboard appearances'),
      h('table', {},
        h('thead', {}, h('tr', {}, [['rank', 'Rank'], ['player', 'Player'], ['time', 'Boards'], ['place', '1st'], ['place', '2nd'], ['place', '3rd']].map(([c, t]) => h('th', { class: c }, t)))),
        h('tbody', {}, players.map(player => h('tr', { class: player.rank <= 3 ? 'top-' + player.rank : null },
          h('td', { class: 'rank' }, String(player.rank)), h('td', { class: 'rsn' }, player.rsn), h('td', { class: 'time' }, String(player.boards)),
          player.places.map(n => h('td', { class: 'place' }, n ? String(n) : '-')))))),
      h('p', { class: 'small' }, 'Every raid, mode and team size is its own leaderboard, and so is every boss and wave challenge. Ties go to whoever has more 1st places, then 2nds, then 3rds.')));
}

// ------------------------------------------------------------ Raids
// The records for all four raids.
function raidRecords(boards) {
  return h('div', { class: 'hall' }, RAIDS.map(raid => {
    const best = fastest(boards, raid, 'Normal');
    const sizes = raid.sizes.filter(size => raid.modes.some(mode => boards.board(raid, mode, size).length));
    return h('section', { class: 'panel trophy', color: raid.color },
      h('h2', {}, raid.name),
      alcove(raid, sizes.length > 0),
      h('div', { class: 'plaque' }, best
        ? [h('span', { class: 'big-time' }, best.time), h('span', {}, names(best.holders)), h('small', {}, 'Fastest time · ' + sizeText(best.size))]
        : [h('span', { class: 'big-time none' }, 'Unclaimed'), h('small', {}, raid.modes.length > 1 ? 'No Normal times yet' : 'No times yet')]),
      raid.modes.map(mode => {
        const rows = sizes.map(size => [size, holders(boards.board(raid, mode, size))]).filter(([, top]) => top.length);
        return h('div', { class: 'records' },
          h('h3', {}, h('a', { href: raidLink(raid, mode) }, raid.modes.length > 1 ? mode : 'Records by team size')),
          rows.length ? h('table', {},
            h('thead', { class: 'sr-only' }, h('tr', {}, [['size', 'Team size'], ['player', 'Player'], ['time', 'Time']].map(([c, t]) => h('th', { class: c }, t)))),
            h('tbody', {}, rows.map(([size, top]) => h('tr', {},
              h('td', { class: 'size' }, sizeText(size)), h('td', {}, names(top)), h('td', { class: 'time' }, top[0].time)))))
            : h('p', { class: 'empty' }, 'No times yet.'));
      }));
  }));
}

const chip = (label, href, on, color) => h('a', { class: 'chip', href, color, 'aria-current': on ? 'true' : null }, label);

function raidsPage(boards, [raidId, modeId]) {
  const raid = RAIDS.find(r => r.id === raidId);
  const chips = h('div', { class: 'chips' }, chip('All records', '#raids', !raid, '#ff981f'), RAIDS.map(r => chip(r.name, raidLink(r, r.modes[0]), r === raid, r.color)));
  if (!raid) return h('div', { class: 'raids' }, chips, raidRecords(boards));
  const mode = raid.modes.find(m => slug(m) === modeId) || raid.modes[0];
  const filled = raid.sizes.filter(size => boards.board(raid, mode, size).length);
  const open = raid.sizes.filter(size => !filled.includes(size));
  return h('div', { color: raid.color, class: 'raids' },
    chips,
    raid.modes.length > 1 && h('div', { class: 'chips modes' }, raid.modes.map(m => chip(m, raidLink(raid, m), m === mode))),
    filled.length
      ? h('div', { class: 'boards' }, filled.map(size => h('section', { class: 'panel board' },
        h('h2', {}, sizeText(size)), rankTable(boards.board(raid, mode, size)))))
      : h('p', { class: 'panel note' }, `No times yet for ${raid.name}${mode === 'Normal' ? '' : ': ' + mode}. `, h('a', { href: '#submit' }, 'Submit the first one.')),
    filled.length > 0 && open.length > 0 && h('p', { class: 'open-sizes' }, 'No times yet: ' + open.map(sizeText).join(', ')));
}

// ------------------------------------------------------------ Bosses
// Laid out like the in-game Collection Log: every boss in a list on the left, and the chosen one's times on the right.
// The address holds the choice, such as #bosses/duke-sucellus/awakened, so a boss can be linked to.
const address = name => name.toLowerCase().replace(/'/g, '').replace(/[^a-z0-9]+/g, '-');
const byName = (a, b) => a.name.replace(/^The /, '').localeCompare(b.name.replace(/^The /, ''));
const bossList = [...BOSSES].sort(byName);

// A boss's leaderboards: one for each mode and team size.
const bossTabs = (boards, boss) => boss.modes.flatMap(mode => boss.sizes.map(size => ({
  label: [boss.modes.length > 1 && mode, boss.sizes.length > 1 && sizeText(size)].filter(Boolean).join(', '),
  runs: boards.board(boss, mode, size),
})));

// The boss's idle animation, like the window on the in-game Combat Achievements panel.
// The same video is kept when the page redraws, so it doesn't start over.
let bossVideo = null;
const stillOnly = matchMedia('(prefers-reduced-motion: reduce)');
function bossModel(boss) {
  if (bossVideo?.boss !== boss) {
    const video = h('video', { class: 'model', role: 'img', 'aria-label': boss.name, playsinline: '', preload: 'auto', width: 600, height: 400 });
    video.muted = video.loop = true;
    video.src = `assets/bosses/${address(boss.name)}.mp4`;
    video.onerror = () => { video.hidden = true; };
    bossVideo = { boss, video };
  }
  const { video } = bossVideo;
  // Moving a video on the page pauses it, so start it once it's showing. Some phones refuse in low power mode, leaving a still.
  if (!stillOnly.matches) setTimeout(() => video.play().catch(() => {}));
  return video;
}

function bossesPage(boards, [bossId, tabId]) {
  const boss = bossList.find(b => address(b.name) === bossId) || bossList[0];
  const tabs = bossTabs(boards, boss), tab = tabs.find(t => address(t.label) === tabId) || tabs[0];
  const link = (b, t) => '#bosses/' + address(b.name) + (t ? '/' + address(t.label) : '');
  const list = h('nav', { class: 'log-list', 'aria-label': 'Bosses' }, bossList.map(b => {
    const best = bossTabs(boards, b)[0].runs[0];
    return h('a', { href: link(b), 'aria-current': b === boss ? 'true' : null, class: best ? null : 'none' },
      h('span', {}, b.name), h('span', { class: 'best' }, best ? best.time : '-'));
  }));
  // Picking a boss redraws the page, so put the keyboard focus and the list's scroll back once it's showing (the list scrolls
  // on a phone). Coming from another page or a link, scroll the list to the boss instead.
  const scroll = document.querySelector('.log-list')?.scrollTop;
  const focused = document.activeElement?.closest?.('.log-list, .log-tabs')?.className;
  queueMicrotask(() => {
    list.scrollTop = scroll ?? list.querySelector('[aria-current]').offsetTop - list.offsetTop - 70;
    if (focused) document.querySelector(`.${focused} [aria-current]`)?.focus({ preventScroll: true });
  });
  const record = holders(tab.runs);
  return h('section', { class: 'panel log' },
    h('h2', { class: 'log-title' }, 'Boss Personal Bests'),
    list,
    h('div', { class: 'log-page' },
      h('header', {},
        h('span', { class: 'slot' }, h('img', { src: wikiImage(boss.item), alt: '' })),
        h('div', {},
          h('h3', {}, boss.name),
          h('p', {}, 'Clan record: ', record.length ? [h('b', {}, record[0].time), ' by ', names(record)] : h('b', { class: 'none' }, 'Unclaimed')),
          h('p', {}, 'Submitted: ', h('b', {}, String(tab.runs.length)))),
        bossModel(boss)),
      tabs.length > 1 && h('nav', { class: 'log-tabs', 'aria-label': 'Leaderboards for ' + boss.name },
        tabs.map(t => h('a', { href: link(boss, t), 'aria-current': t === tab ? 'true' : null }, t.label))),
      tab.runs.length ? h('div', { class: 'board' }, rankTable(tab.runs))
        : h('p', { class: 'unclaimed' }, 'No times yet. ', h('a', { href: '#submit' }, 'Submit the first one.'))));
}

// ------------------------------------------------------------ Waves
const SHOWN = 5;   // runs shown on a card before "Show all"

function waveTable(runs) {
  if (!runs.length) return h('p', { class: 'empty' }, 'No times yet.');
  const table = rankTable(runs.slice(0, SHOWN));
  if (runs.length <= SHOWN) return table;
  const more = h('button', { class: 'chip more', type: 'button' }, `Show all ${runs.length}`);
  more.onclick = () => { table.querySelector('tbody').append(...rankRows(runs.slice(SHOWN))); more.remove(); };
  return [table, more];
}

function wavesPage(boards) {
  return h('div', { class: 'boards waves' }, WAVES.map(wave => {
    const runs = boards.board(wave, 'Normal', '1');
    return h('section', { class: 'panel board', color: wave.color }, h('h2', {}, wave.name), alcove(wave, runs.length > 0), waveTable(runs));
  }));
}

// ------------------------------------------------------------ How to submit
function submitPage() {
  return h('div', { class: 'submit' },
    h('section', { class: 'panel' },
      h('h2', {}, 'Submit a PB'),
      h('ol', {},
        h('li', {}, 'Take a screenshot that shows your time and your RSN. For a raid, Yama or the Royal Titans, show the team size too.'),
        h('li', {}, 'In the clan Discord, type ', h('code', {}, '/pb raid'), ', ', h('code', {}, '/pb boss'), ' or ', h('code', {}, '/pb waves'), ', and pick which one.'),
        h('li', {}, 'Fill in the time exactly as the game shows it, such as ', h('code', {}, '14:28.8'), '. For a raid, Yama or the Royal Titans, pick the team size too. For Doom\'s deepest delve, fill in the level instead of a time.'),
        h('li', {}, 'Attach the screenshot. The first time, fill in your RSN too. The bot remembers it after that.')),
      h('p', {}, 'A mod checks the screenshot, and the bot pings you with the result. Approved times show here within a couple of minutes. If yours is rejected, the ping says why, and you can fix it and submit again.')),
    h('section', { class: 'panel' },
      h('h2', {}, 'What counts'),
      h('ul', {},
        h('li', {}, 'Each raid, mode and team size is its own PB, and so is each boss and wave challenge.'),
        h('li', {}, 'Only your best is kept for each one.'),
        h('li', {}, 'Everyone in a team submits their own time, within a week of each other. Teammates with the same time show as one team.'),
        ACTIVITIES.filter(a => a.sizes.length > 1).map(raid => h('li', {}, `${raid.name}: ${raid.sizes.map(sizeText).join(', ')}.`)),
        h('li', {}, 'Entry Mode and Practice Mode don\'t count.'))));
}

// ------------------------------------------------------------ putting it together
let latest = null;

function show() {
  const [tabId, ...rest] = location.hash.slice(1).split('/');
  const [id, label, page] = TABS.find(tab => tab[0] === tabId) || TABS[0];
  document.title = label + ' · SoulBane PB Leaderboard';
  for (const link of document.querySelectorAll('.tabs a')) {
    if (link.dataset.tab === id) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  }
  clearAlcoves();
  $('#view').replaceChildren(page === submitPage ? submitPage()
    : latest?.boards ? page(latest.boards, rest)
    : h('p', { class: 'panel note' }, latest ? 'The times couldn\'t be loaded. Try again in a minute.' : 'Loading times…'));
  showStatus();
}

function showStatus() {
  const { boards, status } = latest || {};
  const at = status?.at && new Date(status.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  $('.status').replaceChildren(...[
    status?.demo && h('span', { class: 'demo' }, 'Sample times by made-up players. Real ones show once the PB sheet is connected.'),
    status?.error && h('span', { class: 'error' }, `Couldn't reach the PB sheet (${status.error}).${at ? ` Showing the times from ${at}.` : ''}`),
    !status?.error && at && h('span', {}, 'Updated ' + at),
    boards?.skipped > 0 && h('span', { class: 'error' }, `${boards.skipped} ${boards.skipped === 1 ? 'row' : 'rows'} on the PB sheet couldn't be read. Check the raid, mode, team size and time.`),
  ].filter(Boolean));
}

$('.tabs').append(...TABS.map(([id, label]) => h('a', { href: '#' + id, 'data-tab': id }, label)));
addEventListener('hashchange', show);
show();
let drawn = '';
watchTimes((boards, status) => {
  latest = { boards, status };
  // Redraw only when a time changed, so a refresh never interrupts someone reading.
  const now = boards ? JSON.stringify(ACTIVITIES.map(r => r.modes.map(m => r.sizes.map(s => boards.board(r, m, s))))) : 'none';
  if (now === drawn) showStatus(); else { drawn = now; show(); }
});
