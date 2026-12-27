# Furrency · Two Paws and a comeback

December 27, 2026 · Live testnet · [Deployed game](https://furrency.com/)

The [deployment](https://github.com/Abstrct/furrency/actions/runs/52070536845) of `c2825e4406843df66145372ab292010ee86923ba` finished successfully at 06:45:17 UTC. The [CI checks and smoke job](https://github.com/Abstrct/furrency/actions/runs/52070536851) also passed. The public site returned HTTP 200. Both fresh browser profiles loaded `index-7XUno7n8.js` and connected to the live testnet.

## The runs

| Milestone | Desktop | Phone |
| --- | --- | --- |
| Chrome | 1440 × 900, mouse | 390 × 844, 2×, emulated touch |
| New Paw | BrambleSail · 1-15738 | PeachGlider · 1-15739 |
| SN Clan Den | 2-136457 | 2-136456 |
| First claim | 4,968,579 | 4,968,579 |
| First Boulder Boar called → awake | 4,968,628 → 4,968,794 | 4,968,618 → 4,968,784 |
| Iron Rhino called → awake | 4,968,641 → 4,968,765 | 4,968,624 → 4,968,748 |
| First win | Second trip | First trip |
| Winning matchup | MochiStampede · 1-15665 | RocketCrumpet · 1-15664 |
| Rival Den | 2-136402 | 2-136401 |
| Guard set | 4,969,278 · Iron Rhino | 4,968,951 · Boulder Boar |
| Pack dispatched | 4,969,353 | 4,969,146 |
| Guard fell | 4,969,366 | 4,969,161 |
| King fell | 4,969,406 | 4,969,177 |
| Successful snatch | **4,969,424** | **4,969,195** |
| Return | Home · +2 shards | Home · +2 shards |

Each test started with New Paw, deferred backup, joined the recommended clan and claimed a Den. Both started with zero shards. All play went through the deployed game controls. The test also used read-only public roster and Ward data to shortlist quiet rivals. Both winning targets were idle Paws from the [previous live playtest](live-first-raid.md). Both had one guard, a Ward of 25 and two shards.

**Desktop loss.** BrambleSail assigned Boulder Boar at 4,968,820 and left for Chief #11687 at 4,968,840. The scout report showed zero guards, 15 pack members and a Ward of 275. The enemy King fell at 4,968,909. Their remaining fighters took out the Boar and Sun Lion, ending the raid at 4,968,948 without a claim. Back home, Sun Lion was called at 4,969,071 and awake at 4,969,164. The replacement Boar was called at 4,969,166 and awake at 4,969,332.

**Desktop comeback.** With Iron Rhino guarding, Sun Lion broke the rival Boar's guard in two hits. Three more manual Pounces from Boulder Boar felled the King. One Pounce waited for Pulse. Another confirmed blow took over 15 seconds to clear the updating state. No order was repeated.

**Phone win.** PeachGlider reviewed a higher-Ward opponent and switched targets before traveling. Two manual Sun Lion Pounces broke the guard. Auto sent two Boulder Boar strikes and the final Iron Rhino strike. The game stopped attacking and claimed 18 blocks later, the same interval as on desktop.

**Afterwards.** Both players opened the five-hit Raid Log, reloaded the result, read their comic, returned to their Den and saw two exposed shards in Daily. No further attacks followed. The disposable profiles were closed. Recovery words were excluded from the evidence.

## Proof of return

All 35 recorded orders had successful public receipts. The first lost battle is included in the desktop total. A successful individual order says nothing about who won the fight. For both wins we checked the raid success, the intended rival and Den, the two-shard transfer to the right Paw and the fleet's return to the original Den.

| Fleet | Orders | Confirmed claim hash |
| --- | ---: | --- |
| 9-15738 | 22 | `90388C5FDA65F0F8BBC9E675F3D62FAF40D46216E5F49EE0DBDDFF279D4E5C1B` |
| 9-15739 | 13 | `DB61ECEED1278D53D70F3576D9962701F5BFE5883E783ECCDC2F19DE81183FC3` |

## Local changes after play

- A Chief's outfit travels through signup. Recovery words stay hidden until explicitly requested. Name and clan feedback now appears before joining.
- Calling a Kin shows its illustrated arrival card, cost and timing before an order. The Den keeps the first guide reachable on short screens and gives a direct route to Daily for exposed loot.
- Comet Fox looks for long-idle rivals with loot, flags dangerous defenders and keeps a recent favorable lead. High or unknown Ward prevents a star. No automatic trips or background rival scans.
- The preview shows the actual guard. The live order review warns about reach and Ward. The arena gives active lanes more space, shows certain post-hit HP and keeps controls beside the fight in short landscape.
- A confirmed move that still blocks play triggers up to two scoped report refreshes. The snatch clock follows Howl and shows threats to the King. Fight Back opens targets without sending a Pounce.
- Pay Back leaves Raid Log accessible. The illustrated log uses confirmed attacks and distinguishes the order of fallen Kings when their blocks prove it.

The live runs used the deployed release. The revised client was tested separately with local fixtures that intercept orders. Run `node qa/first-paw.mjs`, `node qa/den-call.mjs`, `node qa/first-hunt.mjs`, `PROWL_FRAMES=1 node qa/first-prowl.mjs` and `node qa/raid-ending.mjs` against a loopback Vite server at port 5193.

Two-second arena samples in local Chrome reached 60 Hz with a 17 ms 95th-percentile interval at 390 × 844 and 1340 × 830. These measure animation scheduling on this host. The live harness needed foreground focus restored after a hidden page stopped delivering touch events. The same Paw resumed. Physical phones, Safari and sustained mobile thermal performance remain untested.
