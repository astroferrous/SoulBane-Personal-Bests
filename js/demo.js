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
Chambers of Xeric|Normal|11-15|Iron Fenrir+Zaros Kid+Dmg Taker 22:36.6
Chambers of Xeric|Challenge Mode|1|Velvet Moth 48:12.0
Chambers of Xeric|Challenge Mode|3|Kiwi Sauce+Mr Mantis+Lord Dunk 33:27.6, Velvet Moth+Tanky Tim+Purp Hunter 36:54.0
Chambers of Xeric|Challenge Mode|5|Lord Dunk+Kiwi Sauce+Zaros Kid+Rngesus Pls+Mr Mantis 29:43.2
Theatre of Blood|Normal|2|Mr Mantis+Lord Dunk 27:48.6
Theatre of Blood|Normal|3|Kiwi Sauce+Velvet Moth+Tanky Tim 21:30.0, Purp Hunter+Dmg Taker+Iron Fenrir 24:57.0
Theatre of Blood|Normal|4|Lord Dunk+Mr Mantis+Zaros Kid+Rngesus Pls 18:42.6
Theatre of Blood|Normal|5|Kiwi Sauce+Velvet Moth+Lord Dunk+Mr Mantis+Tanky Tim 16:19.8, Zaros Kid+Rngesus Pls+Purp Hunter+Dmg Taker+Iron Fenrir 17:55.2
Theatre of Blood|Hard Mode|4|Lord Dunk+Mr Mantis+Kiwi Sauce+Velvet Moth 25:03.6
Theatre of Blood|Hard Mode|5|Kiwi Sauce+Velvet Moth+Lord Dunk+Mr Mantis+Zaros Kid 22:46.2
Tombs of Amascut|Normal|1|Purp Hunter 23:12.6, Iron Fenrir 26:41.4, Dmg Taker 29:05.4
Tombs of Amascut|Normal|2|Tanky Tim+Rngesus Pls 20:33.0
Tombs of Amascut|Normal|4|Purp Hunter+Iron Fenrir+Dmg Taker+Zaros Kid 18:27.6
Tombs of Amascut|Expert Mode|1|Kiwi Sauce 31:58.2, Velvet Moth 34:20.4
Tombs of Amascut|Expert Mode|2|Mr Mantis+Lord Dunk 27:15.0
Tombs of Amascut|Expert Mode|3|Kiwi Sauce+Velvet Moth+Tanky Tim 24:39.6
Tombs of Amascut|Expert Mode|8|Lord Dunk+Mr Mantis+Zaros Kid+Rngesus Pls+Purp Hunter+Dmg Taker+Iron Fenrir+Tanky Tim 21:52.8
The Fractured Archive|Normal|2|Kiwi Sauce+Velvet Moth 36:18.6
The Fractured Archive|Normal|3|Lord Dunk+Mr Mantis+Zaros Kid 29:44.4
The Fractured Archive|Normal|4|Kiwi Sauce+Velvet Moth+Tanky Tim+Rngesus Pls 26:10.2
The Fractured Archive|Normal|5|Lord Dunk+Mr Mantis+Kiwi Sauce+Velvet Moth+Zaros Kid 23:37.8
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
