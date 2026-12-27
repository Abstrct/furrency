# Four first raids with Auto

December 27, 2026 · [Furrency](https://furrency.com/) · live testnet

## Release check

[Deployment](https://github.com/Abstrct/furrency/actions/runs/52155951587) and [CI](https://github.com/Abstrct/furrency/actions/runs/52155951633) passed for `e57aade4a14b08812b30385a9b8035f35bda183b`. The public root returned HTTP 200. Both clean Chrome profiles loaded `index-Dph0Jjt4.js`. Two more Paws ran the local production preview against the same live testnet. The new work is separate from the verified deployment.

Each run started with an empty browser profile. I used the game controls, deferred backup in disposable profiles and targeted only our own test Paws. Desktop used a mouse. The phone runs used Chrome touch emulation at 2× pixel density. Physical phones and Safari remain untested.

## Live receipts

All 63 orders returned success. All 15 pounces came from Auto. No manual attack or manual finish was needed. Howl with Auto claim enabled handled each snatch separately. The **same four shards** traveled from [PineconePip](public-kin-round.md) to PocketPuff, MapleMitts, HoneyTuft and CocoaCrumb in that order.

| Run | Paw and pack | First Den | Guard arrived | First Dig credit | Send | Guard assigned | Claim | Orders |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Public touch 390 × 844 | PocketPuff #15836 · Dipper and Pebble | 4,996,289 | 4,996,430 | 4,996,338 | 4,996,461 | 4,996,457 by hand | 4,996,502 | 18 |
| Public desktop 1440 × 900 | MapleMitts #15835 · Clover and Tulip | 4,996,289 | 4,996,472 | 4,996,338 | 4,996,529 | 4,996,533 by Auto | 4,996,565 | 17 |
| Preview touch 360 × 780 | HoneyTuft #15838 · Dipper and Iron Rhino | 4,996,648 | 4,996,777 | 4,996,696 | 4,996,791 | 4,996,794 by Auto | 4,996,832 | 15 |
| Preview desktop 1280 × 720 | CocoaCrumb #15837 · Fudge and Biscuit | 4,996,648 | 4,996,818 | 4,996,680 | 4,996,907 | 4,996,911 by Auto | 4,996,955 | 13 |

The check matched each successful transaction to a unique receipt, verified the guard’s King, attacker, rival, target species, final opening and theft amount. Each raid ended with a single four-shard claim. No Dig Mole or Forge Badger was attacked. The defending profiles were observed without issuing active counterorders. Passive counters were live.

| Rival | Pounces in receipt order |
| --- | --- |
| PineconePip #15828 | 4,996,472 Dipper finished Boulder Boar. 4,996,476 Pebble and 4,996,480 Dipper each took two damage back from the King. 4,996,484 Dipper finished the King. |
| PocketPuff #15836 | 4,996,537 Clover finished the armored Rhino. 4,996,543 Tulip hit the King without a counter. 4,996,547 Clover finished the King. |
| MapleMitts #15835 | 4,996,798 Iron Rhino and 4,996,802 Dipper cleared Boulder Boar. 4,996,806 Iron Rhino and 4,996,810 Dipper both took counters. 4,996,814 Dipper finished the King. |
| HoneyTuft #15838 | 4,996,927 Fudge finished the armored Rhino. 4,996,933 Biscuit hit the King. 4,996,937 Fudge finished the King. |

On the final run I stopped Auto immediately after Biscuit took guard duty. At 4,996,917 the pack had six Pulse, twice the cost of a pounce. The queue was unchanged. I restarted Auto at 14 Pulse. The first attack landed 16 beats after the guard assignment. The attacker and defender both showed 4,996,955 with opposite shard changes.

## Around the fight

- Both public packs stamped Royal Rescue tickets. Desktop earned all three Pie Heist stars at 13/13 Pulse and later received its first Forge credit at 4,996,672.
- PocketPuff watched the defeat, remembered the fallen Kin and welcomed Cricket at 4,996,687. MapleMitts returned to a homecoming letter showing four missing shards and naming Clover and Tulip.
- HoneyTuft played Rhino’s Secret while waiting, scouted early and saw Raid Preview switch from a solo warning to an available guard without reloading. Both preview logs credited the guard and the King separately.
- No uncaught exceptions appeared in the live profiles. The console included a failed optional data request and transient 404s during receipt polling. All recorded orders were subsequently readable and confirmed.

## What changed and how to check it

- Auto shows the next pair, Pulse cost and counter risk. Stale reports delay orders and trigger a refresh. If the two reports still disagree, Auto stops. Losing the link requires a deliberate restart. Stopping leaves any existing order in the queue.
- Raid Log gives each participant credit from confirmed pounces and distinguishes guard duty, an actual interception and a safe return. The result keeps the log open when the comic becomes available.
- The Den explains pending Calls, offers scouting while a guard travels and protects against cancelling a Call that is already finishing. Iron Rhino’s two-couplet game has no effect on travel time.
- Centering a Kin portrait could slide the speech bubble under the frame. The portrait now clips decorative art without becoming a scroll container.

The last copy, speech and late-comic fixes were checked locally after the live runs. The production build, type checks and all 46 unit suites passed. Route smoke tests covered 108 online and offline checks at the root and 27 under a subpath. Browser fixtures intercepted orders and exercised reconnects, stale targets, risk limits, paused orders, queued versus idle stops and guard changes on five layouts including 4× CPU slowdown. The late comic failure reproduced before the fix and passed on eight layouts afterward. The portrait failure reproduced at 568 × 320 and passed on all five card layouts afterward.
