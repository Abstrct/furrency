# Two first raids and the guard who took the hit

December 27, 2026 · [Furrency](https://furrency.com/) · public testnet

## What shipped

The [Pages deployment](https://github.com/Abstrct/furrency/actions/runs/52151556124) and [CI](https://github.com/Abstrct/furrency/actions/runs/52151556183) passed for `34f6bfc00b712508aba31e1d95dbcdd942bfbcbe`. The public root returned HTTP 200. Both clean profiles loaded `index-UPKBagpG.js` there. The changes below were developed after that release.

Both runs used the public game controls in Chrome. The desktop used a mouse at 1366 × 768. The phone used touch emulation at 375 × 812 and 2× pixel density. This run did not cover a hardware phone or Safari. Both new Paws joined SN Clan and deferred backup in disposable profiles. All targets were test Paws. JamberryFox came from the [previous round](kin-sprint.md).

## What happened

The public testnet returned success for 44 distinct orders, 18 on desktop and 26 on phone. The two raids moved the same four shards twice.

| Confirmed action | Desktop · PineconePip #15828 | Touch · SunbeamBun #15829 |
| --- | --- | --- |
| First Den and King | 4,994,922 · Cider | 4,994,922 · Marmalade |
| Guard arrived | 4,995,114 · Toastie, Boulder Boar | 4,995,074 · Sprinkle, Iron Rhino |
| Dig Mole arrived | 4,994,964 | 4,994,964 |
| First Dig credit | 4,994,972 | 4,994,972 |
| Forge Badger arrived | 4,995,306 | 4,995,306 |
| Guard set | 4,995,336 | 4,995,106 |
| Pack sent | 4,995,345 · SunbeamBun #15829 | 4,995,109 · JamberryFox #15813 |
| Rival King fell | 4,995,386 | 4,995,240 |
| Successful raid and theft | 4,995,404 · +4 | 4,995,258 · +4 |
| First Forge credit | 4,995,417 | 4,995,327 |
| End of play | Four exposed shards, Toastie at 1/3 | Zero shards, a new King and guard |

Both packs earned the Royal Rescue ticket in Sky Mail. Touch also finished a two-star practice heist. Each original King and guard received a private name and a Daisy pin. Each Paw checked its comic and Daily progress. A first Dig takes three daily steps and a first Forge takes six. This session verified one step of each. There was no Alpha payout.

During the first raid, Auto cleared the wrong target after the guarding Boar fell. Three attacks hit Forge Badger while the game instructed the player to target the King. After stopping Auto, three manual shots from Marmalade cleared the King and left Marmalade on two hearts. The pack came home with four shards.

The next fight put both clients in the same live battle. At 4,995,356 Sprinkle defended the phone Den and took Toastie down to one heart. Sprinkle fell blocking for Marmalade at 4,995,376. Both browsers agreed on the result at 4,995,404. The defender kept the first Forge credit and needed a replacement shard for the next step.

The phone lit stars for both fallen Kin. Peach answered the new King Call at 4,995,533 and Buttercup joined at 4,995,678. Both stars, the new friends and their separate histories survived a reload. On desktop a two-minute absence produced a letter from Toastie. The original King’s Friend Card still showed zero deeds despite leading the successful raid.

## Changes checked locally

- Optional nickname choices give the first King a voice on arrival. The first prowl guide follows the current pack, opens a separate guard review and explains that the King travels. Practice and scouting remain free of orders.
- Scout reports distinguish incoming threats from available targets. Combined filters and the selected report survive a return from preview.
- Advice and Auto follow the King and active guards. Manual targeting remains available. Tests reproduce both fighters at full health with a two-damage counter, an unrelated worker, a spent guard, an unreachable King and a lethal trade.
- An empty defending pack watches for the confirmed result with a way back to the Den. The Den identifies fallen guards privately, merges duplicate reports and keeps its controls clear of duplicate attack banners.
- A completed Call opens a welcome before access to live actions. Daily preserves a known wait estimate. It still distinguishes a solved task from a confirmed credit.
- Friend Cards remember finding a Den, leading a raid and leading the pack home. Only the matching receipt’s leader receives credit. Replaying the public events from these two runs produced the correct three heights for both original Kings.

## Verification scope

Type checks, the complete unit suite, production build and required site files passed. The production smoke matrix passed 108 root checks and 27 project-path checks during the iteration. Final Friend Card and alert changes were checked with a fresh build and focused browser suites. The browser fixtures cover first Paw, arrival, Call, friends, Homecoming, Daily, scouting, preview, targeting, combat, defense and recovery. They use synthetic histories and intercept live orders. No local changes were deployed as part of this run.

Neither public profile reported an uncaught browser exception. The browser console did show cross-origin failures on optional clan metadata and temporary receipt lookup misses. All 44 order receipts subsequently verified. The two temporary game profiles were closed after verification. No recovery words are recorded here.
