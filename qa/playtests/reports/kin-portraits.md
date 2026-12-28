# Two first raids and a portrait that changed mid-fight

December 28, 2026 UTC · [Furrency](https://furrency.com/) · live testnet

[CI](https://github.com/Abstrct/furrency/actions/runs/52203077111) and [deployment](https://github.com/Abstrct/furrency/actions/runs/52203077147) succeeded for `9f6e3783605404a19d35e276ca5a385a9fa0535d`. The public site returned HTTP 200 and both fresh Chrome 159 profiles loaded `index-EIa5UGVI.js`.

## Public playthrough

| | Desktop | Emulated touch |
| --- | --- | --- |
| Viewport | 1366 × 768 | 375 × 812 at 2× |
| New Paw | HoneyHops #16009 | BiscuitBay #16008 |
| King | Mochi | Rivet |
| Den found | 5,040,769 | 5,040,770 |
| Mole and first Dig credit | Custard at 5,040,839 | MapleSprinkle at 5,040,830 |
| First raid against another test Paw | PlushBramble #15908 | HoneyHops #16009 |
| Four shards claimed | 5,041,280 | 5,041,389 |

Both joined SN Clan, called all nine hosts, wrote different poems for Rhino and named, petted and woke their Moles. Leaving Star Drop early gave no star. Play Next offered Mole again while eight hosts were still traveling. Finishing and replaying scored 460 twice and left one star. Each subsequent Play Next choice matched the first ready game without a star. We paused and resumed every game.

The two scripted runs played the same daily courses and earned identical scores.

| Game in play order | Best on each Paw | Result |
| --- | ---: | --- |
| Star Drop | 460 | Four perfect catches out of five drops |
| Love Letter Express | 25 | 19 letters at 17 stops, including each Paw’s own poem |
| Midnight Library | 785 | Five books rescued |
| Echo Chamber | 1,650 | 12 correct echoes in a row |
| Ribbon Relay | 1,000 | Five lamps and 15 stars |
| Cloud Patrol | 3,670 | 21 balloons and no slips |
| Tide Pool Polish | 360 | Three clean pools and no clams woken |
| Tea Trolley | 18 | Eight cups with visible recipes |
| Hush Orbit | 2,375 | 20 hushed, five perfect |

Pack Photo replaced Play Next at nine stars. Each Paw saved a 1080 × 1200 PNG from the last result and another through Games after reloading. All four downloads matched the respective canvas bytes. We compared all nine names and scores to the shelf and completed rounds. Both Paws kept their stars and nicknames on reload.

## Live Auto and Howl

Each Paw sent one pack and started Auto once. Iron Rhino guarded their King. Star Bear attacked four times and the player’s King landed the final hit. All targets were the intended rival’s King or guard. Howl claimed once per trip without a manual attack or claim. BiscuitBay took the same four shards HoneyHops had just won.

We fetched all 58 public receipts and checked each hash and success code. Each Paw had 29 unique orders covering exploration, nine Call starts and finishes, activation, Dig, travel, guard, five attacks and one claim. Both claims matched the expected attacker, defender and amount.

| Paw | Claim hash |
| --- | --- |
| HoneyHops | `681085E3588C54F5E6D9FFCD294C55D14B2C945D05CD7C4C1E63DEFD09A51BF0` |
| BiscuitBay | `F3345C804498BCE1620642733680BDA566C4809FE40C4E2FAF5468AA97653CFF` |

After the first victory HoneyHops named Rhino Inkwell and opened the portrait. During the second raid Inkwell fell. Games correctly kept nine stars with eight hosts ready. The open photo still said Inkwell until reopened, when it changed to Iron Rhino with the same 25 points. Saving also lost keyboard focus, and the desktop dialog had nine pixels of unwanted vertical scroll.

Neither public session threw an uncaught exception. Chrome reported external clan metadata and service request failures and transient receipt lookup errors. Clan selection and all confirmations completed. These were scripted mouse, keyboard and emulated touch runs. Physical phones, Safari and human difficulty were outside this pass.

## Local changes and checks

- Replayed all nine games on both screen sizes with offline hosts and direct transitions from each result. Both completed with zero orders or exceptions. Aurora on desktop and Sunrise on touch saved exactly as previewed.
- Checked the photo at 320 × 480, 480 × 320, 568 × 320, 390 × 844 and 1360 × 820. Covered stable rendering across backdrop changes, hiding nicknames, renaming, losing and replacing a host mid-photo, focus return, UTC rollover and locking the Paw. Changing the offered game under a held finger no longer launches a different game.
- Measured the Den behind a game or shelf at 11 draws over 1.1 seconds, down from 66. Closing the dialog restored normal drawing. Tested Tide Pool Polish swipe coverage and Hush Orbit timing across refresh rates, and ambiguous Midnight Library taps.
- Tested Auto across five layouts with 26 intercepted orders each, including a phone at 4× CPU slowdown. Reconnect now waits for a fresh beat and refreshes both reports during a claim. Fight Back yields to claim status on lock, stale reports or a fallen King.
- Verified the clearer victory badge in eight raid layouts and four combat layouts. MoonberryBread and “Beat their King” fit together at 320 pixels.
- Both TypeScript checks, unit tests and production builds for root and project paths passed. All 108 route checks passed across desktop and phone, online and offline. The badge wording changed after that smoke run and was covered by the combat and raid suites and fresh builds.
