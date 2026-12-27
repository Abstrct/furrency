# Two Paws, three meetings and two stars

December 27, 2026 · [Furrency](https://furrency.com/) · live testnet

## Release boundary

The pushed commit `9fbd18f11bdd7bac8ecde4d10516eaf02170eaad` passed [deployment](https://github.com/Abstrct/furrency/actions/runs/52137227757) and [CI](https://github.com/Abstrct/furrency/actions/runs/52137227810). The public page returned HTTP 200 and served `index-DmTEi9Q0.js`. The Kin sprint was developed after that release.

Two fresh isolated Chrome profiles played through local production builds on one origin against the live testnet. Both started on the previous code, then reloaded into the sprint with their Paws intact before the first raid. The phone used touch emulation at 2× pixel density. No hardware phone or Safari run was performed. Each order came through the game controls. The two opposing Dens in the first raids were [earlier test Paws](live-comeback.md). All subsequent fights were between the new test Paws.

## Live receipts

| Milestone | Desktop · 1440 × 900 | Phone · 390 × 844 |
| --- | --- | --- |
| New Paw | JamberryFox · 1-15813 | SproutScout · 1-15812 |
| Den | 2-136512 | 2-136513 |
| First claim | 4,990,511 | 4,990,511 |
| Boulder Boar arrived | 4,990,709 · Truffle | 4,990,709 · Pancake |
| Iron Rhino arrived | 4,990,681 | 4,990,681 |
| Dig Mole arrived | 4,990,580 | 4,990,579 |
| First Dig credit | 4,990,671 · 1/3 | 4,990,671 · 1/3 |
| Forge Badger arrived | 4,990,908 | 4,990,909 |
| Guard assigned | 4,990,967 · Truffle guarded Marigold | 4,990,967 · Pancake guarded Toast |
| First departure | 4,990,976 · BrambleSail | 4,990,976 · PeachGlider |
| First victory | 4,991,035 · +2 shards | 4,991,029 · +2 shards |
| First Forge credit | 4,991,061 · 1/6 | 4,991,061 · 1/6 |
| Sky Mail | Royal Rescue · 2/2 · 1 ticket | Royal Rescue · 2/2 · 1 ticket |
| Final balance | 4 shards · 0 Alpha | 0 shards · 0 Alpha |
| Successful orders | 30 | 31 |

All 61 distinct recorded orders returned code zero. Each successful raid had a matching fleet, Den, winner, victim and two-shard transfer. The four Dig and Forge step receipts explicitly marked payout false. The first day's Dig and Forge credit and Sky Mail ticket survived reloads.

## What happened next

- At 4,991,123 JamberryFox sent the pack to SproutScout. Toast hit Truffle at 4,991,136. Pancake fell at 4,991,143 and Toast at 4,991,159. JamberryFox took two shards at 4,991,177. Both histories showed the same meeting, from opposite sides.
- SproutScout lit a star for each fallen Kin. The new Sun Lion arrived at 4,991,279 and Boulder Boar at 4,991,457. Honey and Waffle began with their own memories. The old stars, nicknames, quirks, pins and deeds survived reload. The missing shard warning retained the earned Forge step.
- A real three-minute break produced JamberryFox’s letter. The Kin and shard counts were unchanged. A separate offline test exercised a changed pack, changed balances, locking and read status.
- Waffle guarded Honey at 4,991,481. JamberryFox got one Defend prompt and hit Waffle at 4,991,496. SproutScout withdrew at 4,991,500. The game showed the defender its own illustrated ending.
- Reopening the rivalry within ten minutes exposed a stale result in Raid Preview. After the fix, reloading Prowl recovered the result and the Hunt link opened a fresh preview. A final trip at 4,991,652 ended without a shot at 4,991,658. Both packs came home. The two withdrawals moved no shards and added no wins. The history contained exactly three meetings between these two Paws.

## Verification and scope

- TypeScript, 46 unit-test files, production builds at the root and under a project path, 108 desktop and phone smoke checks with the testnet available and unavailable, and 27 additional online desktop checks under the project path passed during the sprint. The later rematch and post-theft changes also received focused browser and live retests.
- Isolated browser suites covered Kin bonds, Call, arrival, first Hunt, first Prowl, animation, all four outbound results, three defensive results, Daily, return letters and locked profiles. Sizes ranged from 320 × 568 through 1440 × 900 and included short landscape, keyboard and reduced motion.
- The isolated animation run reported 17 ms p95 frame intervals at 1340 × 830 and 390 × 844 with 4× CPU throttling on the phone. The Daily checks observed zero idle report mutations. These are local lab observations.
- Separate fixtures covered a missed day, rollover, an unpaid full progress bar, a paid sixth-day Forge, the Gold Pass and its comic. A live Alpha payout still needs six consecutive UTC days.
- Some outside clan directory requests were blocked by their hosts’ cross-origin settings. Gameplay continued through the public data paths. No uncaught browser exception was observed in either live run.
- The new friendship, ticket and history records stay in browser storage. Stars require witnessed battle evidence. Missing slots and absent reports cannot by themselves establish a death. Only a verified production payout grants the Gold Pass.
