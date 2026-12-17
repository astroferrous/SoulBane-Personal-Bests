'use strict';
// Settings for the PB site.
const SITE = {
  // The PB sheet script's Web app URL (it ends in /exec). It's the same address as the bot's SHEET_URL.
  // Leave it blank to show sample times.
  sheetUrl: '',
  refreshSeconds: 120,
};

// The raids, in the order they're shown. Raid and mode names match RAIDS in bot/worker.js.
// color lights the raid's alcove in the Hall of Fame; item is the OSRS Wiki file name of what stands in it.
const CHAMBERS_SIZES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11-15', '16-23', '24+'];
const UP_TO = n => Array.from({ length: n }, (_, k) => String(k + 1));
const RAIDS = [
  { id: 'cox', name: 'Chambers of Xeric', modes: ['Normal', 'Challenge Mode'], sizes: CHAMBERS_SIZES, color: '#7fb23a', item: 'Twisted bow' },
  { id: 'tob', name: 'Theatre of Blood', modes: ['Normal', 'Hard Mode'], sizes: UP_TO(5), color: '#d2353a', item: 'Scythe of Vitur' },
  { id: 'toa', name: 'Tombs of Amascut', modes: ['Normal', 'Expert Mode'], sizes: UP_TO(8), color: '#e0a83a', item: "Tumeken's shadow" },
  { id: 'tfa', name: 'The Fractured Archive', modes: ['Normal'], sizes: UP_TO(8), color: '#3fb8b0', item: 'Obligator' },
];
