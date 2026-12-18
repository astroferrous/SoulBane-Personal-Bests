/**
 * SoulBane PB bot: a Discord bot for raid, boss and wave personal bests.
 *
 * Players type /pb raid, /pb boss or /pb waves with the time and a screenshot (and the team size for a raid, Yama or the Royal Titans). The bot posts a receipt in the channel they
 * used and sends the screenshot to a private review channel with Approve and Reject buttons. Approve puts the time
 * on the PB sheet, which the website reads; Reject asks the mod for a reason. Either way, the player is pinged.
 *
 * This file runs as a Cloudflare Worker. Paste it into the Worker's editor (see README.md) and set:
 *   Variables:  DISCORD_APPLICATION_ID   the bot's Application ID
 *               DISCORD_PUBLIC_KEY       the bot's Public Key
 *               REVIEW_CHANNEL_ID        the private channel where mods approve and reject
 *               MOD_ROLE_ID              the role that may approve and reject (server admins always can)
 *               SHEET_URL                the PB sheet script's Web app URL (it ends in /exec)
 *               SITE_URL                 optional: the website's address, linked when a PB is approved
 *   Secrets:    DISCORD_BOT_TOKEN        the bot's token
 *               SHEET_SECRET             a long random phrase, also saved in the sheet script as BOT_SECRET
 */

const API = 'https://discord.com/api/v10';
const USER_AGENT = 'DiscordBot (SoulBane-PBs, 1.0)';   // Discord refuses requests unless this starts with "DiscordBot"
const EPHEMERAL = 64;
const NO_PINGS = { parse: [] };
const COLORS = { pending: 0xe9c046, approved: 0x4fb35a, rejected: 0xd9463e };
const APPROVED_REACTIONS = ['\u{1F47B}', '\u{1F3C6}'];   // ghost, trophy: added to an approved receipt, in this order
const IMAGE_TYPES = /^image\/(png|jpe?g|gif|webp)$/i;

// Everything /pb accepts. The names, modes and team sizes match js/config.js on the website. No sizes means it's solo.
// min is the shortest time accepted, in seconds (60 if it isn't given), and level means the highest level reached
// counts instead of a time. The raids and waves are also listed in register-commands.ps1. The bosses aren't: there are more
// than the 25 Discord allows in a list, so /pb boss searches them as the player types. aka adds short names to search by.
const RAIDS = {
  'cox': { raid: 'Chambers of Xeric', mode: 'Normal', sizes: [1, 2, 3, 5, 8] },
  'cox-cm': { raid: 'Chambers of Xeric', mode: 'Challenge Mode', sizes: [1, 2, 3, 5, 8] },
  'tob': { raid: 'Theatre of Blood', mode: 'Normal', sizes: [2, 3, 4, 5] },
  'tob-hm': { raid: 'Theatre of Blood', mode: 'Hard Mode', sizes: [2, 3, 4, 5] },
  'toa': { raid: 'Tombs of Amascut', mode: 'Normal', sizes: [1, 2, 3, 8] },
  'toa-expert': { raid: 'Tombs of Amascut', mode: 'Expert Mode', sizes: [1, 2, 3, 8] },
  'tfa': { raid: 'The Fractured Archive', mode: 'Normal', sizes: [2, 3, 5, 8] },
};
const BOSSES = {
  'hydra': { raid: 'Alchemical Hydra', mode: 'Normal', min: 5 },
  'amoxliatl': { raid: 'Amoxliatl', mode: 'Normal', min: 5 },
  'araxxor': { raid: 'Araxxor', mode: 'Normal', min: 5 },
  'demonic-brutus': { raid: 'Demonic Brutus', mode: 'Normal', min: 5 },
  'duke': { raid: 'Duke Sucellus', mode: 'Normal', min: 5 },
  'duke-awakened': { raid: 'Duke Sucellus', mode: 'Awakened', min: 5 },
  'doom': { raid: 'Doom of Mokhaiotl', mode: 'Delves 1-8', min: 60 },
  'doom-delve': { raid: 'Doom of Mokhaiotl', mode: 'Deepest delve', level: true },
  'leviathan': { raid: 'The Leviathan', mode: 'Normal', min: 5 },
  'leviathan-awakened': { raid: 'The Leviathan', mode: 'Awakened', min: 5 },
  'guardians': { raid: 'Grotesque Guardians', mode: 'Normal', min: 5 },
  'gauntlet': { raid: 'The Gauntlet', mode: 'Normal', min: 5 },
  'corrupted-gauntlet': { raid: 'Corrupted Gauntlet', mode: 'Normal', min: 5, aka: 'cg' },
  'hespori': { raid: 'Hespori', mode: 'Normal', min: 5 },
  'mimic': { raid: 'Mimic', mode: 'Normal', min: 5 },
  'muspah': { raid: 'Phantom Muspah', mode: 'Normal', min: 5 },
  'maggot-king': { raid: 'Maggot King', mode: 'Normal', min: 5 },
  'mad-angel': { raid: 'Mad Angel', mode: 'Normal', min: 5 },
  'phosani': { raid: 'Phosani\'s Nightmare', mode: 'Normal', min: 5, aka: 'pnm' },
  'titans': { raid: 'Royal Titans', mode: 'Normal', sizes: [1, 2], min: 5 },
  'vardorvis': { raid: 'Vardorvis', mode: 'Normal', min: 5 },
  'vardorvis-awakened': { raid: 'Vardorvis', mode: 'Awakened', min: 5 },
  'vorkath': { raid: 'Vorkath', mode: 'Normal', min: 5 },
  'whisperer': { raid: 'The Whisperer', mode: 'Normal', min: 5 },
  'whisperer-awakened': { raid: 'The Whisperer', mode: 'Awakened', min: 5 },
  'yama': { raid: 'Yama', mode: 'Normal', sizes: [1, 2], min: 5 },
  'zulrah': { raid: 'Zulrah', mode: 'Normal', min: 5 },
};
const WAVES = {
  'colosseum': { raid: 'Fortis Colosseum', mode: 'Normal' },
  'inferno': { raid: 'The Inferno', mode: 'Normal' },
  'fight-cave': { raid: 'TzHaar Fight Cave', mode: 'Normal' },
};
const BOARDS = { ...RAIDS, ...BOSSES, ...WAVES };

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'GET') {
      if (new URL(request.url).pathname === '/check') return new Response(await selfCheck(env), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      return new Response('SoulBane PB bot is running. Open /check to test its settings.');
    }
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    const body = await request.text();
    if (!(await verified(request, body, env.DISCORD_PUBLIC_KEY))) return new Response('Bad signature', { status: 401 });
    try {
      return json(route(JSON.parse(body), env, ctx));
    } catch (err) {
      console.error(err);
      return json(message('Something went wrong: ' + errorText(err)));
    }
  },
};

function route(i, env, ctx) {
  if (i.type === 1) return { type: 1 };                                      // Discord's PING when you save the URL
  if (i.type === 2 && i.data.name === 'pb') return pb(i, env, ctx);
  if (i.type === 4) return { type: 8, data: { choices: findBosses(option(i, 'boss')).slice(0, 25).map(([value, board]) => ({ name: boardName(board), value })) } };
  if (i.type === 3) return button(i, env, ctx);
  if (i.type === 5) return rejectReason(i, env, ctx);
  return message('That command isn\'t supported.');
}

// ------------------------------------------------------------------ /pb

// The bosses whose name, key or short name contains what's typed, for the suggestions under /pb boss.
const plain = s => String(s ?? '').toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function findBosses(typed) {
  return Object.entries(BOSSES).filter(([value, board]) => plain(`${boardName(board)} ${value} ${board.aka || ''}`).includes(plain(typed)));
}

// The board a player picked. Discord also lets them send a boss they typed without picking a suggestion, so take it if it's clear.
function pickedBoard(i) {
  const picked = option(i, 'raid') || option(i, 'challenge');
  if (picked) return BOARDS[picked];
  const typed = option(i, 'boss');
  if (!plain(typed)) return undefined;
  const found = findBosses(typed);
  const exact = found.find(([value, board]) => [value, boardName(board), board.aka || value].some(name => plain(name) === plain(typed)));
  return (exact || (found.length === 1 ? found[0] : []))[1];
}

function pb(i, env, ctx) {
  // The sheet and Discord's file uploads can take longer than the 3 seconds Discord allows,
  // so reply "thinking..." privately now and finish in the background.
  ctx.waitUntil(finishPb(i, env).catch(err => editReply(i, env, '\u26A0\uFE0F ' + errorText(err))));
  return { type: 5, data: { flags: EPHEMERAL } };
}

async function finishPb(i, env) {
  if (!i.member) return editReply(i, env, 'Use /pb in the clan server, not in a DM.');
  const user = i.member.user;
  const board = pickedBoard(i);
  const players = board?.sizes ? Number(option(i, 'players')) : 1;
  const rsn = String(option(i, 'rsn') || '').trim().replace(/[\s_]+/g, ' ');
  const note = String(option(i, 'note') || '').trim();
  const shot = i.data.resolved?.attachments?.[option(i, 'screenshot')];
  if (!board) return editReply(i, env, 'Pick the raid, boss or challenge from the list. For a boss, start typing its name and pick it from the suggestions.');
  if (board.sizes && !option(i, 'players')) return editReply(i, env, `${board.raid} has a leaderboard for each team size. Use /pb again and fill in the players option.`);
  if (board.sizes && !board.sizes.includes(players)) return editReply(i, env, `${board.raid} PBs are only kept for these team sizes: ${board.sizes.map(n => sizeText(String(n))).join(', ')}.`);
  const time = board.level ? tidyLevel(option(i, 'time')) : tidyTime(option(i, 'time'), board.min);
  if (!time) return editReply(i, env, board.level ? 'For deepest delve, type the level you reached, like 12.' : 'Type the time as it shows in game, like 14:28.8 or 1:02:15.');
  if (rsn && !/^[a-z0-9 -]{1,12}$/i.test(rsn)) return editReply(i, env, `"${clip(rsn, 40)}" can't be an RSN. Check the spelling.`);
  if (!shot) return editReply(i, env, 'Attach a screenshot of the time.');
  if (!IMAGE_TYPES.test(shot.content_type || '')) return editReply(i, env, 'The screenshot has to be an image (PNG, JPG, GIF or WebP).');

  const id = i.id;
  const player = displayName(i.member);
  const checked = await sheet(env, { action: 'submit', id, player, playerId: user.id, rsn, raid: board.raid, mode: board.mode, players: String(players), time, note });
  if (!checked.ok) return editReply(i, env, '\u26A0\uFE0F ' + checked.error);

  const image = await download(shot);
  const receipt = await discord(env, 'POST', `/channels/${i.channel_id}/messages`, {
    content: `\u{1F4E5} <@${user.id}> submitted a PB: **${title(checked)}** ${result(checked)} as **${checked.rsn}**. Waiting for a mod to check it.`,
    allowed_mentions: NO_PINGS,
  }, image);
  const receiptUrl = messageUrl(i.guild_id, i.channel_id, receipt.id);
  const review = await discord(env, 'POST', `/channels/${env.REVIEW_CHANNEL_ID}/messages`, {
    embeds: [reviewEmbed({ ...checked, player, playerId: user.id, note, receiptUrl })],
    components: [reviewButtons(`${id}:${i.channel_id}:${receipt.id}`)],
    allowed_mentions: NO_PINGS,
  }, image);
  await sheet(env, { action: 'links', id, review: messageUrl(i.guild_id, env.REVIEW_CHANNEL_ID, review.id), receipt: receiptUrl }).catch(() => {});
  return editReply(i, env, `\u2705 Sent **${title(checked)}** ${result(checked)} for review as **${checked.rsn}**. I'll ping you when a mod has checked it.`);
}

function reviewEmbed(s) {
  const fields = [
    { name: 'RSN', value: s.rsn, inline: true },
    { name: isLevel(s.time) ? 'Level' : 'Time', value: `**${shown(s.time)}**`, inline: true },
    ...(isSolo(s) ? [] : [{ name: 'Team size', value: sizeText(s.players), inline: true }]),
    { name: 'Discord', value: `<@${s.playerId}> (${s.player})`, inline: true },
    { name: 'Their PB now', value: s.previous ? shown(s.previous) : 'None yet', inline: true },
    { name: 'Clan record', value: s.best ? `${shown(s.best)} (${s.bestBy})` : 'None yet', inline: true },
  ];
  if (s.note) fields.push({ name: 'Note', value: clip(s.note, 1000) });
  fields.push({ name: 'Receipt', value: s.receiptUrl });
  return { title: 'PB: ' + title(s), color: COLORS.pending, fields, footer: { text: `Check the screenshot shows ${isSolo(s) ? `this ${isLevel(s.time) ? 'level' : 'time'}, boss or challenge, and mode` : 'this time, raid or boss, mode and team size'}, and the player\'s RSN.` } };
}

function reviewButtons(ref) {
  return { type: 1, components: [
    { type: 2, style: 3, label: 'Approve', custom_id: 'approve:' + ref },
    { type: 2, style: 4, label: 'Reject', custom_id: 'reject:' + ref },
  ] };
}

// ------------------------------------------------------------------ Approve and Reject

function button(i, env, ctx) {
  const [action, id, channel, receipt] = String(i.data.custom_id).split(':');
  if (!isMod(i.member, env)) return message('Only mods can approve or reject PBs.');
  if (action === 'approve') {
    ctx.waitUntil(finishApprove(i, env, id, channel, receipt).catch(err => followUp(i, env, '\u26A0\uFE0F ' + errorText(err))));
    return { type: 6 };   // "working on it": the review message is edited when the sheet answers
  }
  if (action === 'reject') {
    return { type: 9, data: {
      custom_id: `rejectreason:${id}:${channel}:${receipt}`,
      title: 'Reject this PB',
      components: [{ type: 1, components: [{ type: 4, custom_id: 'reason', label: 'Reason (the player sees this)', style: 2,
        min_length: 3, max_length: 300, required: true, placeholder: 'For example: the time isn\'t visible in the screenshot.' }] }],
    } };
  }
  return message('Unknown button.');
}

async function finishApprove(i, env, id, channel, receipt) {
  const reviewer = displayName(i.member);
  const done = await sheet(env, { action: 'approve', id, reviewer });
  if (!done.ok) return followUp(i, env, '\u26A0\uFE0F ' + done.error);
  const record = done.record ? ' \u{1F3C6} Clan record!' : '';
  await editReview(i, env, 'approved', `\u2705 Approved by ${reviewer}.${record}`);
  await editReceipt(env, channel, receipt, `\u2705 **${done.rsn}**'s PB was approved: **${title(done)}** ${result(done)}.${record}`);
  await celebrate(i, env, channel, receipt);
  const before = done.previous ? ` (was ${shown(done.previous)})` : '';
  const site = env.SITE_URL ? ` See it on the site: <${env.SITE_URL}>` : '';
  await notify(i, env, channel, receipt, done.playerId, `your **${title(done)}** PB of **${shown(done.time)}**${before} was approved.${record}${site}`);
}

function rejectReason(i, env, ctx) {
  const [, id, channel, receipt] = String(i.data.custom_id).split(':');
  if (!isMod(i.member, env)) return message('Only mods can approve or reject PBs.');
  const reason = i.data.components[0].components[0].value.trim();
  ctx.waitUntil(finishReject(i, env, id, channel, receipt, reason).catch(err => followUp(i, env, '\u26A0\uFE0F ' + errorText(err))));
  return { type: 6 };
}

async function finishReject(i, env, id, channel, receipt, reason) {
  const reviewer = displayName(i.member);
  const done = await sheet(env, { action: 'reject', id, reviewer, reason });
  if (!done.ok) return followUp(i, env, '\u26A0\uFE0F ' + done.error);
  await editReview(i, env, 'rejected', `\u274C Rejected by ${reviewer}: ${reason}`);
  await editReceipt(env, channel, receipt, `\u274C **${done.rsn}**'s PB wasn't approved: **${title(done)}** ${result(done)}.\nReason: ${reason}`);
  await notify(i, env, channel, receipt, done.playerId, `your **${title(done)}** PB of **${shown(done.time)}** wasn't approved: ${reason}\nFix it and use /pb again.`);
}

async function editReview(i, env, status, line) {
  const embed = { ...(i.message.embeds?.[0] || {}), color: COLORS[status] };
  embed.fields = [...(embed.fields || []), { name: status === 'approved' ? 'Approved' : 'Rejected', value: clip(line, 1000) }];
  delete embed.footer;
  await discord(env, 'PATCH', `/webhooks/${env.DISCORD_APPLICATION_ID}/${i.token}/messages/@original`, { embeds: [embed], components: [] });
}

async function editReceipt(env, channel, receipt, content) {
  await discord(env, 'PATCH', `/channels/${channel}/messages/${receipt}`, { content, allowed_mentions: NO_PINGS });
}

// Reacts to an approved receipt. The approval is already saved by now, so a failure here only tells the mod.
async function celebrate(i, env, channel, receipt) {
  try {
    for (const emoji of APPROVED_REACTIONS) {
      await discord(env, 'PUT', `/channels/${channel}/messages/${receipt}/reactions/${encodeURIComponent(emoji)}/@me`);
    }
  } catch (err) {
    await followUp(i, env, '\u26A0\uFE0F The PB was approved, but I couldn\'t react to the receipt. Check that I have Add Reactions and Read Message History in that channel. ' + errorText(err));
  }
}

// Editing a receipt doesn't ping anyone, so the result is also posted as a reply that pings the player.
// The review is already saved by now, so a failure here only tells the mod.
async function notify(i, env, channel, receipt, playerId, text) {
  try {
    await discord(env, 'POST', `/channels/${channel}/messages`, {
      content: `<@${playerId}> ${text}`,
      message_reference: { message_id: receipt, fail_if_not_exists: false },
      allowed_mentions: { users: [playerId], replied_user: false },
    });
  } catch (err) {
    await followUp(i, env, '\u26A0\uFE0F The review is saved, but I couldn\'t ping the player. ' + errorText(err));
  }
}

function isMod(member, env) {
  if (!member) return false;
  const perms = BigInt(member.permissions || '0');
  return member.roles.includes(env.MOD_ROLE_ID) || (perms & 0x8n) !== 0n || (perms & 0x20n) !== 0n;   // Administrator, Manage Server
}

// ------------------------------------------------------------------ times and team sizes

// Tidies a typed time to m:ss or h:mm:ss, keeping the decimals if given. Returns '' if it can't be right.
function tidyTime(typed, min = 60) {
  const match = /^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})(?:\.(\d{1,2}))?$/.exec(String(typed ?? '').trim());
  if (!match) return '';
  const total = Number(match[1] || 0) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  if (Number(match[3]) > 59 || (match[1] && Number(match[2]) > 59) || total < min || total > 6 * 3600) return '';
  const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = String(total % 60).padStart(2, '0');
  const decimals = (match[4] || '').replace(/(\d)0$/, '$1');   // 14:28.80 is 14:28.8
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + s + (decimals ? '.' + decimals : '');
}

// A typed level as a plain whole number: 12 or "delve 12" is 12. Returns '' if it isn't one.
// Times always have a colon, so a plain number is always a level, here and in the sheet script.
function tidyLevel(typed) {
  const match = /^(?:delve\s*|level\s*)?0*([1-9]\d{0,2})$/i.exec(String(typed ?? '').trim());
  return match ? match[1] : '';
}
const isLevel = time => /^\d+$/.test(time);
const shown = time => (isLevel(time) ? 'Delve ' + time : time);
const result = s => `${isLevel(s.time) ? 'at' : 'in'} **${shown(s.time)}**`;

const sizeText = size => ({ 1: 'Solo', 2: 'Duo', 3: 'Trio' })[size] || size + ' players';
const isSolo = s => !Object.values(BOARDS).find(board => board.raid === s.raid)?.sizes;
const boardName = s => s.raid + (s.mode === 'Normal' ? '' : ': ' + s.mode);
const title = s => `${boardName(s)}${isSolo(s) ? '' : ` (${sizeText(s.players)})`}`;

// ------------------------------------------------------------------ the PB sheet

async function sheet(env, body) {
  if (!env.SHEET_URL) throw new Error('SHEET_URL isn\'t set in the Worker\'s settings.');
  const response = await fetch(env.SHEET_URL, {
    method: 'POST', redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ secret: env.SHEET_SECRET, ...body }),
  });
  const text = await response.text();
  try { return JSON.parse(text); } catch { throw new Error('The sheet script didn\'t answer properly. Check SHEET_URL and that it is deployed.'); }
}

// ------------------------------------------------------------------ Discord

async function download(attachment) {
  const response = await fetch(attachment.url);
  if (!response.ok) throw new Error('The screenshot couldn\'t be downloaded from Discord. Try again.');
  return { name: attachment.filename || 'screenshot.png', type: attachment.content_type, data: await response.arrayBuffer() };
}

// Calls Discord's API as the bot. With a file, the message is sent as multipart form data.
async function discord(env, method, path, payload, file) {
  const headers = { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'User-Agent': USER_AGENT };
  let body;
  if (file) {
    body = new FormData();
    body.append('payload_json', JSON.stringify({ ...payload, attachments: [{ id: 0, filename: file.name }] }));
    body.append('files[0]', new Blob([file.data], { type: file.type }), file.name);
  } else if (payload) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(payload);
  }
  // Webhook edits (the interaction's own messages) use the interaction token, not the bot token.
  if (path.startsWith('/webhooks/')) delete headers.Authorization;
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(API + path, { method, headers, body });
    if (response.status === 429) {   // rate limited: wait as long as Discord asks, then retry
      const wait = Number((await response.json().catch(() => ({}))).retry_after || 1);
      await new Promise(r => setTimeout(r, Math.min(wait, 5) * 1000));
      continue;
    }
    if (!response.ok) throw new Error(`Discord said ${response.status} to ${method} ${path.split('/').slice(0, 3).join('/')}: ${(await response.text()).slice(0, 200)}`);
    return response.status === 204 ? null : response.json();
  }
  throw new Error('Discord is rate limiting the bot. Try again in a minute.');
}

function editReply(i, env, content) {
  return discord(env, 'PATCH', `/webhooks/${env.DISCORD_APPLICATION_ID}/${i.token}/messages/@original`, { content, allowed_mentions: NO_PINGS });
}

function followUp(i, env, content) {
  return discord(env, 'POST', `/webhooks/${env.DISCORD_APPLICATION_ID}/${i.token}`, { content, flags: EPHEMERAL, allowed_mentions: NO_PINGS });
}

// Discord signs every request; anything that fails the check is refused.
async function verified(request, body, publicKey) {
  const signature = request.headers.get('X-Signature-Ed25519');
  const timestamp = request.headers.get('X-Signature-Timestamp');
  if (!signature || !timestamp || !publicKey) return false;
  try {
    const key = await crypto.subtle.importKey('raw', hex(publicKey), { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify('Ed25519', key, hex(signature), new TextEncoder().encode(timestamp + body));
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ /check

// A settings check, opened in a browser. It never shows the secrets themselves.
async function selfCheck(env) {
  const lines = ['SoulBane PB bot: settings check', ''];
  for (const name of ['DISCORD_APPLICATION_ID', 'DISCORD_PUBLIC_KEY', 'DISCORD_BOT_TOKEN', 'REVIEW_CHANNEL_ID', 'MOD_ROLE_ID', 'SHEET_URL', 'SHEET_SECRET']) {
    lines.push((env[name] ? 'OK    ' : 'FIX   ') + name + (env[name] ? ' is set' : ' is MISSING'));
  }
  if (!env.SITE_URL) lines.push('NOTE  SITE_URL isn\'t set, so approvals won\'t link to the website');
  lines.push('');
  if (env.DISCORD_PUBLIC_KEY && !/^[0-9a-f]{64}$/i.test(env.DISCORD_PUBLIC_KEY.trim())) lines.push('FIX   DISCORD_PUBLIC_KEY should be 64 letters and numbers: copy it again from General Information.');
  if (env.DISCORD_BOT_TOKEN) {
    try {
      const me = await discord(env, 'GET', '/users/@me');
      lines.push('OK    Bot token works: signed in as ' + me.username);
    } catch (err) { lines.push('FIX   Bot token: ' + errorText(err)); }
  }
  if (env.SHEET_URL) {
    try {
      const answer = await sheet(env, { action: 'ping' });
      lines.push(answer.ok ? `OK    PB sheet script answers and the secrets match. PBs so far: ${answer.count}` : 'FIX   PB sheet script: ' + answer.error);
    } catch (err) { lines.push('FIX   ' + errorText(err)); }
  }
  lines.push('', 'Then in the Discord Developer Portal, General Information: Interactions Endpoint URL must be this Worker\'s address, saved.');
  return lines.join('\n');
}

// ------------------------------------------------------------------ small helpers

// /pb raid, boss and waves are subcommands, so what the player filled in is one level down.
const option = (i, name) => i.data?.options?.[0]?.options?.find(o => o.name === name)?.value;
const message = content => ({ type: 4, data: { content, flags: EPHEMERAL, allowed_mentions: NO_PINGS } });
const json = body => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + '\u2026' : s);
const displayName = member => member.nick || member.user.global_name || member.user.username;
const messageUrl = (guild, channel, id) => `https://discord.com/channels/${guild}/${channel}/${id}`;
const errorText = err => String((err && err.message) || err);
const hex = s => new Uint8Array(String(s).trim().match(/.{2}/g).map(b => parseInt(b, 16)));
