'use strict';
// Made-up times by made-up players, shown until sheetUrl is set in config.js. The times are believable for a
// raiding clan (not world records) and land on the game's 0.6 second tick.
// Each line: raid, mode, team size, then runs separated by ", ". A run is its players joined by "+" and its time,
// so teammates share a time, as they would after a real raid.
const DEMO = `
Chambers of Xeric|Normal|1|Kiwi Sauce 24:51.6, Velvet Moth 27:18.0, Iron Fenrir 33:40.2
Chambers of Xeric|Normal|2|Kiwi Sauce+Tanky Tim 19:12.6
Chambers of Xeric|Normal|3|Velvet Moth+Mr Mantis+Lord Dunk 16:21.0, Kiwi Sauce+Tanky Tim+Purp Hunter 17:49.8
Chambers of Xeric|Normal|5|Lord Dunk+Zaros Kid+Rngesus Pls+Velvet Moth+Mr Mantis 15:07.2
Chambers of Xeric|Challenge Mode|1|Velvet Moth 48:12.0
Chambers of Xeric|Challenge Mode|3|Kiwi Sauce+Mr Mantis+Lord Dunk 33:27.6, Velvet Moth+Tanky Tim+Purp Hunter 36:54.0
Chambers of Xeric|Challenge Mode|5|Lord Dunk+Kiwi Sauce+Zaros Kid+Rngesus Pls+Mr Mantis 29:43.2
Theatre of Blood|Normal|2|Mr Mantis+Lord Dunk 27:48.6
Theatre of Blood|Normal|3|Kiwi Sauce+Velvet Moth+Tanky Tim 21:30.0, Purp Hunter+Dmg Taker+Iron Fenrir 24:57.0
Theatre of Blood|Normal|4|Kiwi Sauce+Lord Dunk+Mr Mantis+Zaros Kid 18:22.2
Theatre of Blood|Normal|5|Kiwi Sauce+Velvet Moth+Lord Dunk+Mr Mantis+Tanky Tim 16:19.8, Zaros Kid+Rngesus Pls+Purp Hunter+Dmg Taker+Iron Fenrir 17:55.2
Theatre of Blood|Hard Mode|3|Lord Dunk+Mr Mantis+Velvet Moth 27:03.6
Theatre of Blood|Hard Mode|4|Zaros Kid+Rngesus Pls+Purp Hunter+Tanky Tim 24:31.2
Theatre of Blood|Hard Mode|5|Kiwi Sauce+Velvet Moth+Lord Dunk+Mr Mantis+Zaros Kid 22:46.2
Tombs of Amascut|Normal|1|Purp Hunter 23:12.6, Iron Fenrir 26:41.4, Dmg Taker 29:05.4
Tombs of Amascut|Normal|2|Tanky Tim+Rngesus Pls 20:33.0
Tombs of Amascut|Normal|3|Purp Hunter+Iron Fenrir+Dmg Taker 19:27.6
Tombs of Amascut|Expert Mode|1|Kiwi Sauce 31:58.2, Velvet Moth 34:20.4
Tombs of Amascut|Expert Mode|2|Mr Mantis+Lord Dunk 27:15.0
Tombs of Amascut|Expert Mode|3|Kiwi Sauce+Velvet Moth+Tanky Tim 24:39.6
Tombs of Amascut|Expert Mode|8|Lord Dunk+Mr Mantis+Zaros Kid+Rngesus Pls+Purp Hunter+Dmg Taker+Iron Fenrir+Tanky Tim 21:52.8
The Fractured Archive|Normal|2|Kiwi Sauce+Velvet Moth 36:18.6
The Fractured Archive|Normal|3|Lord Dunk+Mr Mantis+Zaros Kid 29:44.4
The Fractured Archive|Normal|5|Lord Dunk+Mr Mantis+Kiwi Sauce+Velvet Moth+Zaros Kid 23:37.8
Alchemical Hydra|Normal|1|Velvet Moth 1:19.2, Purp Hunter 1:27.6, Dmg Taker 1:41.4, Iron Fenrir 1:58.2
Amoxliatl|Normal|1|Iron Fenrir 0:58.8, Tanky Tim 1:10.2
Araxxor|Normal|1|Kiwi Sauce 1:08.4, Lord Dunk 1:13.2, Purp Hunter 1:25.8
Demonic Brutus|Normal|1|Velvet Moth 1:52.8, Dmg Taker 2:14.4
Duke Sucellus|Normal|1|Mr Mantis 1:29.4, Velvet Moth 1:36.6
Duke Sucellus|Awakened|1|Kiwi Sauce 3:04.2
Doom of Mokhaiotl|Delves 1-8|1|Kiwi Sauce 8:21.6, Mr Mantis 9:34.8
Doom of Mokhaiotl|Deepest delve|1|Kiwi Sauce 23, Mr Mantis 15, Lord Dunk 15, Purp Hunter 11
The Leviathan|Normal|1|Lord Dunk 1:31.8, Kiwi Sauce 1:39.0
The Leviathan|Awakened|1|Lord Dunk 2:52.2
Grotesque Guardians|Normal|1|Dmg Taker 1:21.6, Iron Fenrir 1:33.0
The Gauntlet|Normal|1|Rngesus Pls 5:12.6, Iron Fenrir 5:49.8
Corrupted Gauntlet|Normal|1|Iron Fenrir 6:43.2, Rngesus Pls 7:08.4, Zaros Kid 7:55.2, Dmg Taker 8:31.8, Tanky Tim 9:02.4
Hespori|Normal|1|Purp Hunter 0:42.6
Phantom Muspah|Normal|1|Tanky Tim 2:07.8, Velvet Moth 2:19.2
Maggot King|Normal|1|Mr Mantis 1:22.8, Zaros Kid 1:37.2
Mad Angel|Normal|1|Lord Dunk 1:21.6, Rngesus Pls 1:34.2
Phosani's Nightmare|Normal|1|Kiwi Sauce 5:38.4, Velvet Moth 6:07.2
Royal Titans|Normal|1|Tanky Tim 2:25.2
Royal Titans|Normal|2|Purp Hunter+Iron Fenrir 1:13.8
Vardorvis|Normal|1|Velvet Moth 1:01.2, Kiwi Sauce 1:06.0, Lord Dunk 1:06.0
Vardorvis|Awakened|1|Velvet Moth 1:49.2
Vorkath|Normal|1|Zaros Kid 1:09.6, Dmg Taker 1:18.0, Tanky Tim 1:30.6
The Whisperer|Normal|1|Mr Mantis 2:01.8, Kiwi Sauce 2:13.2
The Whisperer|Awakened|1|Kiwi Sauce 3:27.6
Yama|Normal|1|Mr Mantis 4:03.6, Kiwi Sauce 4:21.0
Yama|Normal|2|Lord Dunk+Zaros Kid 2:43.8
Zulrah|Normal|1|Kiwi Sauce 0:59.4, Purp Hunter 1:07.8, Rngesus Pls 1:14.4, Velvet Moth 1:16.8, Tanky Tim 1:21.0, Zaros Kid 1:29.4, Iron Fenrir 1:40.2
Fortis Colosseum|Normal|1|Velvet Moth 25:13.8, Kiwi Sauce 27:40.2
The Inferno|Normal|1|Kiwi Sauce 58:36.6, Lord Dunk 1:07:22.8, Mr Mantis 1:15:04.2
TzHaar Fight Cave|Normal|1|Dmg Taker 36:29.4, Iron Fenrir 41:15.0
`.trim().split('\n').flatMap((line, n) => {
  const [raid, mode, players, runs] = line.split('|');
  // Spread the dates over the last two months, and keep Fractured Archive runs after its October 20 release.
  const start = Date.parse(raid === 'The Fractured Archive' ? '2026-10-24' : '2026-10-03');
  return runs.split(', ').flatMap((run, k) => {
    const cut = run.lastIndexOf(' ');
    const days = (n * 13 + k * 17) % Math.floor((Date.parse('2026-12-16') - start) / 864e5);
    const date = new Date(start + days * 864e5).toISOString().slice(0, 10);
    return run.slice(0, cut).split('+').map(rsn => ({ rsn, raid, mode, players, time: run.slice(cut + 1), date }));
  });
});
