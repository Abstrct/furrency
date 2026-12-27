# Two live raids and nine games with Kin

December 27, 2026 · [Furrency](https://furrency.com/) · public testnet

## Published release

[Pages](https://github.com/Abstrct/furrency/actions/runs/52168812961) and [CI](https://github.com/Abstrct/furrency/actions/runs/52168812917) succeeded for `6ac4b7061c0aacae9039670dbbe0141c27ca8c4d`. The public site returned HTTP 200. Both fresh profiles served `index-DMkPbUbX.js`. These live runs exercised Star Drop and Auto. The other eight games were built and tested locally after the push.

Chrome 159 drove the public UI with a mouse on desktop and touch emulation at 2× density on mobile. Each run started with a new Paw, deferred backup in its temporary profile and joined SN Clan. Only test Paws from this and the [previous round](kin-games-round.md) were targets. The defenders issued no manual orders. Their passive counters were active. Physical phones and Safari were outside this run.

| Step | Desktop · 1440 × 900 | Touch · 390 × 844 |
| --- | --- | --- |
| Paw | CloverCakes #15862 | BrambleBun #15863 |
| Pack | Maple and Iron Rhino | Nova and Boulder Boar |
| Den claimed | 5,000,349 | 5,000,350 |
| Mole arrived | 5,000,389 | 5,000,389 |
| Star Drop | 500 → 550 | 450 → 500 |
| First Dig credited | 5,000,423 | 5,000,424 |
| Guard arrived | 5,000,499 | 5,000,540 |
| Rival | PuddingPop #15858 | CloverCakes #15862 |
| Pack sent | 5,000,516 | 5,000,576 |
| Auto guard | 5,000,523 | 5,000,583 |
| Howl claim | 5,000,561 · +4 | 5,000,615 · +4 |
| Successful receipts | 15 | 13 |

Both Moles were asleep when we played. I named the desktop Mole Marzipan and used the Friend card. Touch used the Den shortcut. Both tried a second round, caught all five stars in each run and kept the higher score. Each queue still contained the same four live orders. I woke both Moles and reloaded after Dig credit. Each Friend card still showed two runs and the correct best.

Raid Preview withdrew the old solo send confirmation as Rhino arrived. On touch I watched the rival leave, return with loot and put Rhino on guard. Both previews updated without a reload. On desktop, searching for `15858` missed a named chief while `#15858` found the right Den. The fix accepts both forms and keeps the existing filter recovery.

All **28 distinct receipts** returned success. Auto ordered both guards and every attack. It checked the packs after a change, waited for Pulse, and attacked only defenders and Kings. Howl claimed the **same four shards** once per win. The defending Den recorded Maple and Rhino falling and the four-shard loss. Some pending receipt polls returned 404 before confirmation. Neither profile logged an uncaught exception.

- Maple struck Boar at 5,000,527 and 5,000,531. At 5,000,535 Rhino hit the King, followed by Maple at 5,000,539. Both took two damage in return. Maple finished the King at 5,000,543.
- Nova cleared the injured Rhino at 5,000,587. Boar hit the King safely at 5,000,593 and Nova finished at 5,000,597.

## New games

The Den and Friend card look up the selected Kin only after arrival. A sleeping Kin can still play. Each game loads on demand and uses a daily course, its own device record for that Paw and the game’s sound setting. Locking or switching Paws or losing the Kin cancels the visit. Scores stay off the live network. The offline sample offers all nine directly for testing.

| Kin | Local playthrough | What was checked |
| --- | --- | --- |
| Iron Rhino | Love Letter Express · 1 point | Delivered the first letter and read the chosen rhymes on desktop and touch. Clock paused during the postcard. Automated checks exercised all three loads and overshoots. |
| Shade Bat | Echo Chamber · 1,650 | Matched all 12 calls with the shape and direction controls. |
| Forge Badger | Tea Trolley · 25 | Served 10 cups. Separate checks covered spills and recognizing a returning customer. |
| Storm Hare | Ribbon Relay · 125 | Lit the first lamp. Logic tests solved 1,000 daily boards with all three stars. |
| Tide Otter | Tide Pool Polish · 147 | Finished all three pools and lost points to seven waking clams. Logic tests cleared all 12 sample pools quietly. |
| Quill Hog | Cloud Patrol · 3,525 | Popped all 20 balloons on this course and spared every kite. |
| Star Bear | Hush Orbit · 2,375 | Blocked 20 incoming fireballs with five perfect hits. |
| Void Owl | Midnight Library · 155 | Rescued one book. Tested every branch across 36 board variants separately. Fixed a final touch that could launch a replay before the player saw the result. |

## Repeatable checks

- With Vite running, `node qa/kin-games.mjs` uses isolated local fixtures for all eight games on 320 × 480, 568 × 320, 390 × 844 and 1360 × 820. It checks access while building, touch and desktop controls, pause, results, replay and Paw or Kin changes. No live orders or POST requests were observed.
- `node qa/den-call.mjs` writes two rhymes during a Call, visits the newly arrived guard, completes the delivery and verifies that the drawn postcard contains those choices. `node qa/star-drop.mjs` checks the Mole game, including a held touch. `node qa/first-hunt.mjs` checks number searches with and without the #.
- Type checks, 51 test suites and the production build passed. The eight new game modules range from 2.7 to 5.8 KB each compressed, plus shared code. The standalone collection completed rounds with no HTTP requests. All 99 combinations of nine games at eleven viewport sizes passed the clipping check.
- Route smoke tests passed all 108 root checks and all 27 under a subpath. The final input, hint and loader refinements were covered by the subpath run, the Den fixtures and the offline playthroughs.
