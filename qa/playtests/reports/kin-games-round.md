# Four first raids and a game with Dig Mole

December 27, 2026 · [Furrency](https://furrency.com/) · live testnet

## Release and playtest

[Deployment](https://github.com/Abstrct/furrency/actions/runs/52165367502) and [CI](https://github.com/Abstrct/furrency/actions/runs/52165367480) succeeded for `036627d594ee1f75661a1075e0015e856bc5af7a`. The public root returned HTTP 200. Both public profiles loaded `index-ChecZKwJ.js`. Two more Paws played a local production build connected to the same live testnet.

All four started in clean Chrome profiles, deferred backup for these disposable Paws and used the game controls through the first successful raid. The two mobile runs used touch emulation at 2× pixel density. No physical phones or Safari were tested. All targets were our own test Paws. Defenders could counter automatically and received no active orders during combat.

| Build and size | Paw · King · guard | Den | Dig credit | Guard arrived | Send | Auto guard | Claim | Orders |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Public touch 375 × 812 | MallowPaws #15851 · Comet · Boulder Boar | 4,999,265 | 4,999,306 | 4,999,443 | 4,999,458 | 4,999,462 | 4,999,504 | 19 |
| Public desktop 1366 × 768 | ApricotScout #15852 · Trinket · Pepper | 4,999,265 | 4,999,327 | 4,999,402 | 4,999,522 | 4,999,527 | 4,999,565 | 19 |
| Preview touch 360 × 780 | CinnamonTuff #15859 · Basil · Iron Rhino | 4,999,588 | 4,999,612 | 4,999,717 | 4,999,724 | 4,999,730 | 4,999,760 | 13 |
| Preview desktop 1280 × 720 | PuddingPop #15858 · Pip · Boulder Boar | 4,999,588 | 4,999,611 | 4,999,759 | 4,999,778 | 4,999,782 | 4,999,820 | 14 |

All **65 orders** had distinct successful receipts. Auto assigned all four guards and made all **17 pounces**, including the finishing blows. Howl’s Auto claim made one claim per raid. The same four shards traveled from [CocoaCrumb](auto-live-round.md) to MallowPaws, ApricotScout, CinnamonTuff and PuddingPop in that order. The checks matched the protected King, attackers, rival, targets, opening and theft amount against receipts. No Mole or Badger was attacked. Some receipt lookups returned 404 while awaiting confirmation. No uncaught exceptions appeared.

| Rival | What happened, in beat order |
| --- | --- |
| CocoaCrumb #15837 | Comet hit Boulder Boar at 4,999,466 and 4,999,470. Our Boar hit the King at 4,999,476 and 4,999,482 without a counter. Comet finished at 4,999,486. |
| MallowPaws #15851 | Trinket cleared Boar at 4,999,531 and 4,999,535. Pepper at 4,999,539 and Trinket at 4,999,543 each took two damage back. Trinket finished at 4,999,547. |
| ApricotScout #15852 | Basil cleared Pepper at 4,999,734. Auto showed “Checking both packs” before retargeting. Rhino took a counter at 4,999,738. Basil finished at 4,999,742. |
| CinnamonTuff #15859 | Pip cleared Rhino at 4,999,786. Boar landed safe hits at 4,999,792 and 4,999,798. Pip finished at 4,999,802. The last claim matched on both screens. |

## What the wait felt like

Both public Paws solved Royal Rescue and stamped a Sky Mail ticket. On desktop, writing a poem while Iron Rhino traveled gave us a reason to greet the new arrival, choose the name Pepper and pick a pin. On the phone, Raid Preview updated when Boar arrived without a reload. After losing, MallowPaws lit two Stars and welcomed a replacement King at 4,999,699. ApricotScout earned a Forge credit at 4,999,664 and came home later to a letter naming the lost pair and showing the four missing shards.

Both preview Paws played Star Drop while waiting for a guard. Bonbon’s scores went from 100 to 460 on touch. Truffle’s went from 210 to 260 on desktop. The phone queue stayed at six orders through both rounds. The game works with a sleeping Mole, so a player can try again without waking anyone or spending the Pulse needed for a raid.

## Fixes and coverage

- Auto waits for an earlier order that could spend the same Pulse and rejects a pack read started before a guard change. After missed beats it checks both packs. After more than 45 seconds of silence it stops and requires a restart. Browser fixtures reproduced the timing problems and covered five layouts with 70 intercepted orders, keyboard input and 4× CPU slowdown.
- Hunt now explains when a filter hides an exact match. On the live preview, Show Match kept the search for #15859 and revealed the rival. The Den keeps the King, selected traveler or first guard visible when several Calls overlap.
- Star Drop scores the pad visible at touch contact. A held finger only drops once. Pausing, retrying, locking, switching Paws, incomplete builds and a sleeping Mole were checked in `qa/star-drop.mjs` on four layouts down to 320 × 480 and 568 × 320. No orders or POST requests were issued in these isolated checks.
- Final touch, score feedback, short-screen and Call priority adjustments were checked locally after the raids. Type checks, 47 unit suites, production build, 108 root smoke checks and 27 subpath checks passed. The separate offline preview also completed a keyboard run and fit seven screen sizes.

## A game each Kin can teach you

I reviewed the source of the [nine games](https://github.com/playstructs/structs-minigames/blob/f96db1cf86f8c5ee5f6f0398dee90ba198069f53/games.js). Star Drop is an original implementation inspired by the timing in [Mine Blaster](https://github.com/playstructs/structs-minigames/blob/f96db1cf86f8c5ee5f6f0398dee90ba198069f53/mine-blaster/game.js). It uses Furrency art, controls and feedback. The other eight rows are design proposals.

| Source | Kin | What to try |
| --- | --- | --- |
| Mine Blaster | Dig Mole | **Star Drop** · Time five catches in the cave. The Mole gives a timing tip after a miss. A perfect streak earns 600. |
| Running the Gauntlet | Iron Rhino | **Love Letter Express** · The first delivery is the poem you wrote during the Call. Carry one, two or three letters for 1, 3 or 9 points. A heavy bag takes longer to stop under an awning. Reach the next mailbox for a new couplet. |
| Don’t Hack the Planet | Shade Bat | **Echo Chamber** · Mirror the shape and direction of Bat’s squeak. Show the echo visually with a forgiving first beat so muted phones can play. |
| Machine Chemical Romance | Forge Badger | **Tea Trolley** · Pour and combine teas for sleepy friends before the kettle whistles. Learn each regular’s favorite. |
| Bunker Clean-Up | Tide Otter | **Tide Pool Polish** · Trace a clean path through a pool without waking the clams. Score the area polished. |
| Reconnect | Storm Hare | **Ribbon Relay** · Pull lightning ribbons around puddles. Let the ends snap into place under a thumb. |
| Last Line of Defense | Quill Hog | **Cloud Patrol** · Pop storm balloons and let the friendly kites through. |
| We Be Jammin’ | Star Bear | **Hush Orbit** · Circle a sleeping moon and pulse away incoming meteors. Keep the lullaby going for as long as possible. |
| Containment | Void Owl | **Midnight Library** · Corral multiplying paper gremlins while leaving a path to the books Owl needs. |

I'd build [Rhino’s delivery game](https://github.com/playstructs/structs-minigames/blob/f96db1cf86f8c5ee5f6f0398dee90ba198069f53/running-the-gauntlet/game.js) next. Choosing the load makes the player decide how much to risk before moving. The poem gives that decision a personal stake. Start with two large left and right controls and a visible stopping mark, then test whether a second attempt feels fair on touch.

The [original record book](https://github.com/playstructs/structs-minigames/blob/f96db1cf86f8c5ee5f6f0398dee90ba198069f53/shared/storage.js) stores a browser’s bests per game. Star Drop keeps device records separately for each Paw with a shared UTC course and unlimited retries. For social play, first let a friend try the same course and chase a replay. A later opt-in leaderboard should compare one game, rules version and day at a time. Validate the timed inputs against that course independently before ranking a score. Keep records and rewards separate from live orders, combat and resources.
