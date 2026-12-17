'use strict';
// Made-up times by made-up players, shown until sheetUrl is set in config.js.
// Each line: raid, mode, team size, then "player time" pairs.
const DEMO = `
Chambers of Xeric|Normal|1|Grave Danger 31:40.8, Soul Train 34:12.0, Wight Claw 41:05.4
Chambers of Xeric|Normal|3|Soul Train 19:22.2, Bone Voyage 19:22.2, Grave Danger 21:10.8, Ghoul Runner 24:48.0
Chambers of Xeric|Normal|5|Bone Voyage 16:03.6, Wraith Kelly 17:30.0
Chambers of Xeric|Normal|24+|Ghoul Runner 13:55.2
Chambers of Xeric|Challenge Mode|1|Grave Danger 52:18.6
Chambers of Xeric|Challenge Mode|3|Soul Train 31:07.2, Grave Danger 33:45.0, Wraith Kelly 1:02:15.6
Chambers of Xeric|Challenge Mode|5|Bone Voyage 27:41.4
Theatre of Blood|Normal|2|Wraith Kelly 24:09.0
Theatre of Blood|Normal|3|Soul Train 18:33.6, Wraith Kelly 19:01.2, Grave Danger 20:40.2
Theatre of Blood|Normal|4|Wight Claw 17:12.6, Ghoul Runner 18:20.4
Theatre of Blood|Normal|5|Bone Voyage 15:48.0, Soul Train 15:48.0, Wraith Kelly 16:30.6, Lich Please 17:02.4, Wight Claw 18:11.4, Ghoul Runner 19:36.0
Theatre of Blood|Hard Mode|4|Soul Train 23:57.6, Bone Voyage 25:14.4
Theatre of Blood|Hard Mode|5|Wraith Kelly 21:36.6
Tombs of Amascut|Normal|1|Lich Please 22:45.0, Wight Claw 26:03.0
Tombs of Amascut|Normal|2|Ghoul Runner 19:58.2
Tombs of Amascut|Normal|4|Grave Danger 17:20.4, Lich Please 18:06.0
Tombs of Amascut|Expert Mode|1|Grave Danger 25:31.2, Lich Please 28:49.8, Soul Train 30:00.6
Tombs of Amascut|Expert Mode|3|Wraith Kelly 21:15.0, Bone Voyage 22:40.8
Tombs of Amascut|Expert Mode|8|Ghoul Runner 19:27.0
The Fractured Archive|Normal|2|Wraith Kelly 33:24.0
The Fractured Archive|Normal|3|Grave Danger 26:51.6, Soul Train 28:08.4
The Fractured Archive|Normal|5|Lich Please 21:18.6, Bone Voyage 22:57.0, Ghoul Runner 25:35.4
`.trim().split('\n').flatMap((line, n) => {
  const [raid, mode, players, times] = line.split('|');
  return times.split(', ').map((entry, k) => {
    const cut = entry.lastIndexOf(' ');
    const day = String(1 + (n * 5 + k * 3) % 28).padStart(2, '0');
    return { rsn: entry.slice(0, cut), raid, mode, players, time: entry.slice(cut + 1), date: `2026-11-${day}` };
  });
});
