# Nine games across midnight

December 27–28, 2026 UTC · [Furrency](https://furrency.com/) · live testnet

[Deployment](https://github.com/Abstrct/furrency/actions/runs/52190145615) and [CI](https://github.com/Abstrct/furrency/actions/runs/52190145608) passed for `b027806cf8cbb05ebe4c89a9963192890750349d`. The public root returned HTTP 200 and both clean Chrome 159 profiles loaded `index-C8gWiwQX.js`.

## First day

MistyMallow (#15897, desktop 1366 × 768) chose Maple. BiscuitBell (#15896, touch 375 × 812 at 2×) chose Pip. Both created new Paws, deferred backup for these disposable accounts, joined SN Clan and called all nine hosts through Den → Games. All nine fit alongside Sun Lion. Both wrote to Iron Rhino during the Call, played Star Drop while Mole slept, chose private nicknames, petted their Kin and woke Mole for the first Dig credit.

These are scripted Chrome keyboard, mouse and touch runs with real testnet Calls and fights. The routes and timing check the controls, scoring and persistence. Human difficulty, physical phones and Safari still need separate testing.

| Host and game | Desktop score | Touch score | Arrival beat, desktop / touch |
| --- | ---: | ---: | --- |
| Dig Mole · Star Drop | 550 | 460 | 5,007,265 / 5,007,264 |
| Iron Rhino · Love Letter Express | 25 | 25 | 5,007,369 / 5,007,368 |
| Void Owl · Midnight Library | 770 | 770 | 5,007,483 / 5,007,482 |
| Storm Hare · Ribbon Relay | 1,000 | 1,000 | 5,007,490 / 5,007,489 |
| Shade Bat · Echo Chamber | 1,650 | 1,620 | 5,007,490 / 5,007,489 |
| Quill Hog · Cloud Patrol | 3,525 | 3,525 | 5,007,489 / 5,007,488 |
| Tide Otter · Tide Pool Polish | 116 | 125 | 5,007,511 / 5,007,510 |
| Forge Badger · Tea Trolley | 36 | 36 | 5,007,590 / 5,007,589 |
| Star Bear · Hush Orbit | 2,375 | 2,475 | 5,007,617 / 5,007,616 |

All 18 games unlocked, paused, resumed, finished and restarted. No internal dialog scrolling or uncaught exceptions. We delivered both poems, rescued all five books, lit all five lamps, connected all 15 stars, matched 12 echoes, popped 20 balloons without a slip, served 12 cups and hushed 20 fireballs on each screen.

The public Otter round exposed two separate issues. Fast strokes could cut across turns. Also, the input script waited for a hint from the newer build and missed the middle pool. We resumed inputs during the last pool. The scores here are partial clears. An isolated L-shaped stroke test reproduced the steering fault independently.

## Midnight

At 00:00:02 UTC both public Star Drop dialogs still showed the previous day’s run. Desktop resumed the paused round and scored 310. That round correctly stayed on the old day. Touch started from the open intro and scored 270 on the new course. All 18 personal bests survived reload.

Two additional Paws played a local production build (`index-SFGtSvo6.js`) connected to the same testnet. MoonTruffle (#15900, 1360 × 820) left a finished Star Drop result open. At midnight it retained the 450-point result and 550 best but changed the run count from two to zero. BeanBritches (#15901, 390 × 844 touch at 2×) kept the Games list open. The daily star cleared and the 460 best remained. Neither needed to reload.

Both new Paws saw arrival estimates and used Play Next. After midnight both finished Love Letter Express, Star Drop, Midnight Library and Tide Pool Polish for four daily stars. Both saved all five books for 785 points. Following the new trail around the clams with a mouse and a finger produced three perfect pools, zero wakes and 360/360 each. The course and inputs changed across midnight, so this checks attainability. The isolated stroke test measures the fix.

## Auto

We used only our own test Paws as targets, beginning with PlumPockets (#15870) from the prior round. Each attacker used Hunt, reviewed Send Pack and started Auto once. The defending Paws stayed idle while normal guards and counters remained active. The same four shards passed from Paw to Paw.

| Build and attacker | Send | Guard | Pounces | Claim | Successful orders |
| --- | ---: | ---: | ---: | ---: | ---: |
| Public desktop · MistyMallow | 5,007,722 | 5,007,725 | 5 | 5,007,771 | 29 |
| Public touch · BiscuitBell | 5,007,791 | 5,007,794 | 5 | 5,007,840 | 29 |
| Local desktop · MoonTruffle | 5,007,865 | 5,007,869 | 6 | 5,007,919 | 18 |
| Local touch · BeanBritches | 5,007,940 | 5,007,942 | 6 | 5,007,992 | 18 |

All four Paws posted Iron Rhino for cover. Both public packs used Star Bear, then Rhino finished the fight. The smaller packs used Tide Otter and Rhino. Every hit targeted only the chosen rival’s King or guard. We checked the distinct success receipts for all 94 recorded orders, including the arrival types, guards, attacks, shield breaks, theft amounts and successful claims. Each pack came home. No game required a live order to play.

On the defending side we left Love Letter Express open. Losing Rhino closed the visit. The public build kept the best but hid it from the list. The new build still displayed MoonTruffle’s 14-point best and all four stars after the host fell, while disabling play until a new Call.

## Regression coverage

- Type checks, unit tests, production build, 108 online and offline route checks and 27 subpath checks passed. Third-party clan metadata produced CORS failures. Receipt polling also saw transient missing responses before confirmation. No uncaught game exceptions.
- `node qa/kin-games.mjs` and `node qa/star-drop.mjs` used offline fixtures at 320 × 480, 480 × 320, 568 × 320, 390 × 844 and 1360 × 820. They cover host loss, locked or changed Paws, all nine launches, midnight, overlapping inputs, keyboard focus and replay. A reduced-motion idle Library dropped from 22 paints in 360 ms to at most one.
- `node qa/first-prowl.mjs` exercised five screen sizes with intercepted orders. The checks cover alert clearance, guard replacement, stale reports, recovery while a fallback read stalls and the clean defensive knockout. The two redundant pack reads after a fresh report dropped to zero.
- The local live pass used the revised controls, arrival estimates, stars, daily reset and Auto. The final first-finish message, travel guidance, return labels and keyboard focus changes were verified in the isolated browser suites.
