'use strict';
// Settings for the PB site.
const SITE = {
  // The PB sheet script's Web app URL (it ends in /exec). It's the same address as the bot's SHEET_URL.
  // Leave it blank to show sample times.
  sheetUrl: '',
  refreshSeconds: 120,
};

// Everything with a leaderboard, in the order it's shown. Names, modes and team sizes match BOARDS in bot/worker.js.
// item is the OSRS Wiki file name of its picture, and color lights its alcove.
const RAIDS = [
  { id: 'cox', name: 'Chambers of Xeric', modes: ['Normal', 'Challenge Mode'], sizes: ['1', '2', '3', '5', '8'], color: '#7fb23a', item: 'Twisted bow' },
  { id: 'tob', name: 'Theatre of Blood', modes: ['Normal', 'Hard Mode'], sizes: ['2', '3', '4', '5'], color: '#d2353a', item: 'Scythe of Vitur' },
  { id: 'toa', name: 'Tombs of Amascut', modes: ['Normal', 'Expert Mode'], sizes: ['1', '2', '3', '8'], color: '#e0a83a', item: "Tumeken's shadow" },
  { id: 'tfa', name: 'The Fractured Archive', modes: ['Normal'], sizes: ['2', '3', '5', '8'], color: '#3fb8b0', item: 'Obligator' },
];

// Bosses and waves are solo with one Normal mode, unless sizes or modes says otherwise.
// levelMode is a mode that ranks the highest level reached instead of the fastest time.
const solo = entry => ({ modes: ['Normal'], sizes: ['1'], ...entry });
const BOSSES = [
  { name: 'Alchemical Hydra', item: "Hydra's claw" },
  { name: 'Amoxliatl', item: 'Glacial temotli' },
  { name: 'Araxxor', item: 'Noxious halberd' },
  { name: 'Demonic Brutus', item: 'Brutus slippers' },
  { name: 'Duke Sucellus', modes: ['Normal', 'Awakened'], item: 'Magus ring' },
  { name: 'Doom of Mokhaiotl', modes: ['Delves 1-8', 'Deepest delve'], levelMode: 'Deepest delve', item: 'Avernic treads' },
  { name: 'The Leviathan', modes: ['Normal', 'Awakened'], item: 'Venator ring' },
  { name: 'Grotesque Guardians', item: 'Granite hammer' },
  { name: 'The Gauntlet', item: 'Gauntlet cape' },
  { name: 'Corrupted Gauntlet', item: 'Enhanced crystal weapon seed' },
  { name: 'Hespori', item: 'Bottomless compost bucket' },
  { name: 'Mimic', item: 'Mimic' },
  { name: 'Phantom Muspah', item: 'Ancient sceptre' },
  { name: 'Maggot King', item: 'Elder venator fang' },
  { name: 'Mad Angel', item: 'Hallowfell' },
  { name: "Phosani's Nightmare", item: 'Slepey tablet' },
  { name: 'Royal Titans', sizes: ['1', '2'], item: 'Twinflame staff' },
  { name: 'Vardorvis', modes: ['Normal', 'Awakened'], item: 'Ultor ring' },
  { name: 'Vorkath', item: "Vorkath's head" },
  { name: 'The Whisperer', modes: ['Normal', 'Awakened'], item: 'Bellator ring' },
  { name: 'Yama', sizes: ['1', '2'], item: 'Soulflame horn' },
  { name: 'Zulrah', item: 'Tanzanite fang' },
].map(solo);
const WAVES = [
  { name: 'Fortis Colosseum', color: '#d9c07a', item: "Dizana's quiver" },
  { name: 'The Inferno', color: '#e8581a', item: 'Infernal cape' },
  { name: 'TzHaar Fight Cave', color: '#d99a2b', item: 'Fire cape' },
].map(solo);
const ACTIVITIES = [...RAIDS, ...BOSSES, ...WAVES];
