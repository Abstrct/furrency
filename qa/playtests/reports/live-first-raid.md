# Furrency · First raid on the live testnet

December 26, 2026

Two new Paws joined SN Clan in separate Chrome profiles, each with zero stored shards. Both won their first raid and returned with two shards. The test used the local game client connected to the live testnet. Every order went through the game UI.

| | Desktop | Mobile |
| --- | --- | --- |
| Input | Mouse, 1440 × 900 | Touch emulation, 390 × 844, 2× |
| Paw | RocketCrumpet · 1-15664 | MochiStampede · 1-15665 |
| New den | 2-136401 | 2-136402 |
| Rival | Bananona · 1-14806 | Thav · 1-4270 |
| Rival den | 2-91468 | 2-52791 |
| First den claimed | 4,947,339 | 4,947,563 |
| Boar called → awake | 4,947,367 → 4,947,533 | 4,947,572 → 4,947,738 |
| Rhino called → awake | 4,947,374 → 4,947,498 | 4,947,584 → 4,947,708 |
| Guard confirmed | 4,947,584 | 4,947,763 |
| Pack sent | 4,947,628 | 4,947,774 |
| First pounce | 4,947,633 | 4,947,787 |
| Second pounce | 4,947,641 | 4,947,796 |
| King fell | 4,947,646 | 4,947,801 |
| Loot confirmed | **4,947,664** | **4,947,819** |
| End state | Home · 2 shards · 12/12 fur | Home · 2 shards · 12/12 fur |

Both receipts contain a successful raid for the expected fleet and den, and a theft event crediting two shards to the new Paw from the selected rival. Both packs returned automatically. All 22 recorded jobs succeeded.

| Fleet | Confirmation hash |
| --- | --- |
| 9-15664 | `5CC7F258F2694CBC381640F06EDF11F3B53902E54DE6C83F73057E5277B12D54` |
| 9-15665 | `1F51A20D57BB3914AB99B5724FE258A1EFC471DF43310F342C72CB4966F142EC` |

[Desktop victory](first-raid/desktop.png) · [Phone victory](first-raid/mobile.png) · [Rival after the raid](first-raid/after.png)

## How the runs played

- Chose New Paw, deferred recovery backup, picked the recommended clan, and claimed the den. The two test Paws are local to temporary browser profiles. Their recovery words were never copied into the test artifacts.
- Called Boulder Boar and Iron Rhino. Each Boar took 166 blocks and each Rhino took 124 blocks. Scout while they grow. The browser needs to stay open to finish the calls.
- Searched for idle rivals with loot, a king at home, zero guards and a ward of 25. Used Peek on desktop and Plan Raid on mobile. Assigned the Boar to guard the Sun Lion, then sent the pack.
- On desktop, pounced once and enabled Auto. On mobile, pounced twice and enabled Auto for the final blow. The Boar landed two hits for two damage each. The Sun Lion took the last two hearts. The snatch completed 18 blocks later in each run.
- Reloaded Prowl, checked all three blows in Raid Log and returned to My Den. Hunt showed Thav with the king down and no remaining shards. No further attacks were made.

## What changed during testing

| Friction | Change |
| --- | --- |
| Joining required scrolling past the clan list. | Kept the name, clan choice and Join together. Clarified progress and allowed editing after an explicit refusal. |
| The daily tasks obscured the first raid. Fighters were buried in Call. | Added First Prowl, group shortcuts, a hint that calls can take minutes, and a link to scout during a call. Put both starting Root fighters first in Pack. |
| Scout results could omit loot or repeat a chief number as the name. | Read the paginated balances, keep incomplete results distinct from empty ones, and use inspected names. Favor idle rivals with shards. |
| The original Hunt action could send the pack before seeing the matchup. | Open a preview. Guard King and Send Pack are separate decisions. |
| A confirmed guard appeared unassigned. Movement and waiting states encouraged repeated taps. | Reject old pack snapshots, suppress repeat travel, label queued strikes and keep confirmations clear of the touch controls. |
| The game encouraged more attacks after the king fell. | Stop Auto, show the snatch countdown, and confirm a retreat that would give up the loot. Other targets remain accessible. |
| A quick toast was easy to miss. | Show the matched loot and block, recover the latest result for ten minutes on reload, and build the raid log from confirmed shots. |

## Coverage and limits

The fixes landed between and after the two runs. The desktop run exposed the guard and result issues. The mobile run exercised the new preview, the guard refresh and the snatch countdown. Both profiles verified the restored result and raid log. Layout checks included 320 × 568 and 844 × 390. Two-second foreground samples of browser animation callbacks on Den, Hunt and the victory screen reached 60 Hz with a 17 ms 95th-percentile interval on this host. This measures browser scheduling only. Physical phones, mobile thermal limits and Safari remain untested.

The refresh and confirmation probes used public game state and receipt metadata. Some early receipt lookups returned 404 before inclusion. All subsequently settled. The slow-loading Hunt check timed out once during concurrent browser work and passed twice on retry with the original timeout. It covers first-page search, incoming balances and the offline roster.

For local verification, run `npm run typecheck`, `npm test`, `npm run build`, and `npm run smoke`. With the local server running, `node qa/hunt-loading.mjs http://127.0.0.1:5193/` checks progressive scouting. These checks do not create Paws or dispatch raids.

The final build, type checks, all twelve test suites, progressive Hunt check and all 32 online and offline smoke checks passed. The smoke run used a project subpath. The local client has not been published.
