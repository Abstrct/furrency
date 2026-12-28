# Two new Paws, eighteen stars and two first raids

December 28, 2026 UTC · [Furrency](https://furrency.com/) · live testnet

The [deployment](https://github.com/Abstrct/furrency/actions/runs/52195617013) and [CI](https://github.com/Abstrct/furrency/actions/runs/52195617026) both passed for `6e1e910c801c4f820b6716faf912738ef4b4efec`. The public site returned HTTP 200. Both new Chrome 159 profiles loaded the updated bundle `index-SypXXjUd.js`.

## On the public release

PoppySprig (#15907, desktop 1366 × 768) chose Gizmo. PlushBramble (#15908, touch 375 × 812 at 2×) chose Basil. Both joined SN Clan and found their Dens at beat 5,008,977. Each called all nine hosts through Games, wrote a different poem with Rhino, named and petted Mole and earned a first Dig credit. Butterscotch finished digging at 5,009,071 and Peppercorn at 5,009,069.

Both started Star Drop from Play Next and left early. Neither earned a star. Play Next offered Mole again while eight hosts were traveling. The first complete rounds scored 460 and 110. The replay matched 460 on desktop and improved the touch best to 210. Both stayed at one star.

Each Play Next launch matched the first ready game without a star, even when several hosts arrived on the same beat. Each game was paused, resumed, scored and restarted. Closing a restart left the finished round intact. Play Next disappeared at nine. After a reload both Paws still had nine stars and all nine daily scores.

| Game in play order | Desktop best | Touch best | Host arrival beat, desktop / touch |
| --- | ---: | ---: | --- |
| Star Drop | 460 | 210 | 5,009,035 / 5,009,037 |
| Love Letter Express | 25 | 25 | 5,009,134 / 5,009,134 |
| Midnight Library | 785 | 785 | 5,009,251 / 5,009,252 |
| Echo Chamber | 1,650 | 1,590 | 5,009,258 / 5,009,259 |
| Ribbon Relay | 1,000 | 1,000 | 5,009,258 / 5,009,259 |
| Cloud Patrol | 3,670 | 3,670 | 5,009,257 / 5,009,259 |
| Tide Pool Polish | 360 | 360 | 5,009,278 / 5,009,279 |
| Tea Trolley | 36 | 34 | 5,009,351 / 5,009,351 |
| Hush Orbit | 2,325 | 2,275 | 5,009,374 / 5,009,374 |

Each Rhino delivered 19 letters at 17 stops, including the poem composed during the Call. Both Owls rescued five books. Both packs answered all 12 echoes, lit five lamps, popped all 21 balloons, cleaned three pools without waking a clam, served 12 cups and hushed all 20 fireballs.

## Guard, fight and claim

Only test Paws were targeted. Each player selected Send Pack and Start Auto once. There were no manual pounces or manual claims. Each Rhino guarded the King. Star Bear attacked four times and Rhino landed the last hit. The phone’s first shot was intercepted. All attacks targeted the intended rival’s guard or King.

| Attacker → defender | Guard beat | King fell | Successful claim | Shards |
| --- | ---: | ---: | ---: | ---: |
| PoppySprig → BeanBritches #15901 | 5,009,442 | 5,009,470 | 5,009,488 | +4 |
| PlushBramble → PoppySprig #15907 | 5,009,546 | 5,009,574 | 5,009,592 | +4 |

The second raid took the same four shards from the first test Den. On desktop, Rhino fell while Love Letter Express was open. The visit ended and the tile offered another Call. Eight games remained available, all nine stars stayed lit and the best of 25 remained. The winning touch Paw kept all nine hosts.

All 58 recorded transaction hashes were distinct. Each receipt was fetched separately and checked for a matching hash and success code. Each Paw had one exploration, nine Call starts, nine arrivals, one activation, one Dig, one pack move, one guard, five attacks and one claim. The claim events matched the intended attacker, victim and amount.

| Paw | Public claim hash |
| --- | --- |
| PoppySprig | `AEF7FEBADDF41E26C1AD358C9C9F77B802B8193707DE06CEA9A405561778084F` |
| PlushBramble | `353403660C15F5B424916A9CAC3EA9EF7CBDD2EE85F9A34CF754E9F33CADE69E` |

No uncaught exceptions on either public run. Chrome reported cross-origin failures for external clan metadata and temporary 404s on receipt lookups. The clan picker and confirmations still worked. These were scripted mouse, keyboard and emulated touch runs. Physical devices, Safari and human difficulty remain untested.

## Local follow-up

- Played a second full circuit with ready offline hosts at 1366 × 768 and 375 × 812. After the first launch each results screen opened the next game directly. Both finished at nine without an order or uncaught exception. One earlier touch run auto-paused during Tide Pool Polish under heavy load. A fresh run with the browser kept in focus finished. The touch PNG matched the 1080 × 1200 preview.
- Checked the two-finger answer on Echo Chamber’s board and pads. Tested Tea Trolley with and without a hint, held directions and undo around a bend in Ribbon Relay, and taps near the Cloud Patrol scoreboard. Widened the landscape controls after the 480 × 320 check caught narrow touch targets.
- Exercised Auto with 26 intercepted orders per layout at five sizes, including a throttled phone. Tested paused Howl, Auto claim off, a declined retreat, a missing pack, stale reports, a fallen King and reconnects. These tests used simulated receipts. The live victories above used the deployed version.
- The first smoke pass caught the title saying Live before receiving a beat. Simulated two socket opens with delayed first beats. The title showed Linking without a stale height each time, then Live with the fresh number, then Offline on disconnect.
- The final Kin Games and Star Drop checks passed at 320 × 480, 480 × 320, 568 × 320, 390 × 844 and 1360 × 820. Verified actual PNG downloads, a midnight reset, keyboard navigation and closing the photo when the Paw locks. The landscape Tide Pool check now reads the visible clean percentage because a simultaneous clam penalty can cancel a gain in points.
- Both type checks, the unit suite and production builds for root and project paths passed. The final root smoke run passed all 108 checks across 27 routes, online and offline, desktop and phone.
