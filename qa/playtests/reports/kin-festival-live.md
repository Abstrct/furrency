# Nine Kin games and four first raids

December 27, 2026 · [Furrency](https://furrency.com/) · Live testnet

[Deployment](https://github.com/Abstrct/furrency/actions/runs/52171539250) and [CI](https://github.com/Abstrct/furrency/actions/runs/52171539255) passed for `5c6b2ee9272d7b38c54a555b19a74fe9f7ea5953`. The public root returned HTTP 200. Both profiles loaded `index-REOTRRdN.js`.

## The public game

WaffleWhisk and TulipToes started with fresh Paws in isolated Chrome 159 profiles. Both joined SN Clan, deferred backup for these disposable test accounts and chose a name for their Sun Lion. Desktop used a 1366 × 768 viewport. Mobile used Chrome touch emulation at 375 × 812 and 2× pixel density. Physical devices and Safari remain untested.

All nine hosts fit alongside Sun Lion. We reviewed every Call, left Howl running and played as Kin arrived. Both Paws named and petted their sleeping Moles, played Star Drop and then used Wake to earn Dig step one. Both could serve tea without a shard. We used real browser input, including scripted timing and routes for reproducibility. These scores verify inputs and results. Difficulty still needs human playtesting.

| Host | Game | Desktop | Touch | Arrival beat on both |
| --- | --- | ---: | ---: | ---: |
| Dig Mole | Star Drop | 460 | 260 | 5,001,309 |
| Iron Rhino | Love Letter Express | 25 | 25 | 5,001,408 |
| Void Owl | Midnight Library | 155 | 155 | 5,001,522 |
| Storm Hare | Ribbon Relay | 1,000 | 1,000 | 5,001,529 |
| Shade Bat | Echo Chamber | 1,650 | 1,650 | 5,001,530 |
| Quill Hog | Cloud Patrol | 3,525 | 3,495 | 5,001,531 |
| Tide Otter | Tide Pool Polish | 144 | 146 | 5,001,550 |
| Forge Badger | Tea Trolley | 27 | 36 | 5,001,629 |
| Star Bear | Hush Orbit | 2,325 | 2,275 | 5,001,656 |

All 18 rounds paused, resumed, finished and restarted. The dialogs fit their viewports without scrolling. Both Paws reloaded with all nine scores intact. Each Rhino delivered the poem that Paw had written during the Call. Both runs connected all 15 stars, matched 12 echoes, popped 20 balloons and hushed 20 fireballs. We rescued one book each. In Tide Pool Polish, wide sweeps woke seven clams per player.

## Auto and Howl

We used Hunt to find our own previous test Paws by number. Each attacker reviewed Send Pack and started Auto once. We left the defenders idle. Normal counters and interceptions remained active. The same four shards moved from BrambleBun #15863 through the Paws below, in order. Each pack returned home.

| Build | Paw | Send | Guard | Pounces | Claim | Orders |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Public desktop | WaffleWhisk #15868 | 5,001,710 | 5,001,712 | 5 | 5,001,754 | 29 |
| Public touch | TulipToes #15867 | 5,001,774 | 5,001,777 | 5 | 5,001,823 | 29 |
| Local desktop | CloverMochi #15871 | 5,001,907 | 5,001,910 | 6 | 5,001,960 | 16 |
| Local touch | PlumPockets #15870 | 5,001,979 | 5,001,982 | 6 | 5,002,032 | 16 |

Iron Rhino guarded the King in all four raids. On public desktop Rhino and Gizmo cleared Boulder Boar, Star Bear hit twice and Gizmo finished. On touch Star Bear attacked four times, including one interception. Rhino landed the final blow. The defeated Den reported its lost King, guard and four shards.

In the two local raids, Boulder Boar’s first two shots met Iron Rhino. A direct attack then cleared the guard. Each King delivered the final blow. When PlumPockets attacked, we left Love Letter Express open on the defending desktop. The loss of its host closed the game. Reopening Games showed only Star Drop ready. The previous Rhino record remained at 25 points.

All 90 testnet transactions had unique, successful receipts. We matched each protected King, attacker, opposing player, hit and four-shard claim against the event log. Auto handled all 22 attacks and Howl claimed once per raid. No game created an order. Some requests returned HTTP 404 while transactions were pending. No uncaught exceptions appeared in any profile.

## Local changes and checks

- A full roster hid the games behind a long scroll, especially on touch. **Den → Games** shows all nine hosts. Missing Kin open a Call review, travelers open their card and available Kin launch their daily challenge. Scores refresh when the player returns. Call posters identify the game before signing.
- On the local production build, fresh desktop and touch Paws played Star Drop for 550 and 460 points while Rhino traveled. Both watched Rhino unlock in the open list, played Love Letter Express for 25 points each and returned to both saved scores. The live runs used 1360 × 820 and 390 × 844. Final adjustments to Call text, the Den notification position and midnight refresh followed this build.
- The five-size browser sweep covered 320 × 480, 480 × 320, 568 × 320, 390 × 844 and 1360 × 820. It exercised every launch, arrival, dismissal, loss and lock. Isolated fixtures rejected orders and POSTs. The Call checks caught six overflowing reviews at 320 × 568. A second check found that blocked Calls repeated their reason and pushed costs out of view. After trimming the text and spacing, all nine host reviews fit at 320 × 480, 480 × 320, 360 × 640 and 375 × 812.
- A tap now nudges Rhino, and the side of the road determines steering. Friends wait at mailboxes and write back. Tea Trolley accepts a correction immediately after a spill. Its buttons match the kettles. Short screens keep scores in view. Keyboard focus survives changes to the controls. Star Drop pauses on blur. Finishing an older challenge preserves newer daily scores.
- Auto waits for pending fighter Naps and incomplete reports. It prefers counter-free hits on the King or the guard who can actually intercept. A confirmed guard loss allows one replacement per activation. The review explains this. Loss and replacement were exercised in isolated raids, including short landscape, narrow portrait and CPU throttling.
- Type checks, the full automated suite, production build, 108 online and offline route checks and 27 project-path checks passed.
