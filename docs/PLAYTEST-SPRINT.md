# Five hours in Furrency

Started December 26, 2026 at 6:18 PM Toronto time. Finish at 11:18 PM Toronto time (04:18 UTC December 27). The baseline on main is 98b8037. Work continues locally on `furrency-playtest-sprint`. The release push is verified. Keep later work on this branch until requested.

## How to use this list

Play one small path, name the friction, make the change, then replay it. Check off only outcomes with evidence. If a larger problem comes up, change the order. Start a fresh list once this one is done. Keep the game independently named. The live network alone determines orders, resources and raid outcomes. Practice, competition and cosmetics stay local. Use guest or synthetic profiles in automated tests. Preserve untracked editor settings.

## Round one

### A reason to come home

- [x] 01 Give each of the 15 pals a distinct little favor that can be completed in the room.
- [x] 02 Let a new guest find the requested object without knowing its name.
- [x] 03 Award a friendship ribbon with a unique response and keep it through a reload.
- [x] 04 Show a collection with earned ribbons and a gentle next activity.
- [x] 05 Make a full room, a repeated favor and a visit to a friend's room safe.
- [x] 06 Make the first toss easier to read and explain early and late misses differently.
- [x] 07 Keep a throw fair when switching tabs or opening a dialog.
- [x] 08 Let a Chief redo an undone decoration change.
- [x] 09 Give the Den a personal welcome on returning.
- [x] 10 Help a player distinguish their Nook from the live Den and travel between them.

### A first adventure

- [x] 11 Offer a replayable practice raid without joining.
- [x] 12 Make the practice stakes and objective visible before choosing a move.
- [x] 13 Let a player discover how a guard changes a fight.
- [x] 14 Let the player learn from an unsuccessful move without losing live resources.
- [x] 15 Make the path from rehearsal to scouting clear.
- [x] 16 Put useful scouting information within thumb reach on a small phone.
- [x] 17 Explain a fight's risk before the player commits.
- [x] 18 Keep a returning scout's place when inspecting different dens.
- [x] 19 Improve active and sleeping Kin feedback in the Den.
- [x] 20 Check small-screen actions for obstruction in portrait and landscape.

### A Chief worth remembering

- [x] 21 Let players protect favorite traits while shuffling a look.
- [x] 22 Make it easier to find and compare saved outfits.
- [x] 23 Make the most different species feel distinct in silhouette.
- [x] 24 Clarify small touch targets and keyboard focus in the editor.
- [x] 25 Preserve old Chief looks and postcards when the wardrobe changes.
- [x] 26 Let players compose a souvenir photo before saving it.
- [x] 27 Offer a clean or framed export with no private game data.
- [x] 28 Put the player's original friendship stories within easy reach in Comics.
- [x] 29 Add a way to find a particular raid in a large illustrated history.
- [x] 30 Make the comic reading and export flow reliable without a network.

### Better games together

- [x] 31 Make a cave's next three choices legible without color.
- [x] 32 Give a finished cave run a breakdown of where the points came from.
- [x] 33 Let a player study a friend's full cave route before racing.
- [x] 34 Keep a player's latest local challenge available even after a lower score.
- [x] 35 Make a near miss in Lunch teach timing.
- [x] 36 Give the flower shop a satisfying final handoff.
- [x] 37 Make the first aerial delivery easier to aim on a phone.
- [x] 38 Make a perfect streak in Shard Rush feel special.
- [x] 39 Preview exactly what a postcard recipient will see before copying it.
- [x] 40 Let a visitor find a favorite pinned room quickly.

### Shipping quality

- [x] 41 Eliminate narrow-screen overlap at 320 × 568 and 568 × 320.
- [x] 42 Test real touch gestures alongside keyboard controls.
- [x] 43 Check keyboard shortcuts around dialogs, text input and game menus.
- [x] 44 Honor reduced motion in celebrations and transitions.
- [x] 45 Verify blocked storage and corrupted local saves have safe fallbacks.
- [x] 46 Recheck two-tab progress and first-Paw handoff.
- [x] 47 Profile active gameplay at desktop and throttled phone sizes.
- [x] 48 Verify opt-in offline play after a fresh install and a failed update.
- [x] 49 Run type checks, the full test suite, both builds and the live/read-only and outage browser sweep.
- [x] 50 Review visual captures, package the verified game and record remaining limitations.

## Playtest log

- 6:20 PM. Verified the release commit on GitHub. Started a separate local branch. Parallel first passes cover Nook friendships, the Den, Chief Studio and raid rehearsal.
- 6:33 PM. The first local checkpoint is 7e0199d. New and returning guests, the Den preview bee and a simulated live pack were exercised from 320 to 1440 px. Three practice battles use the combat forecast with fictional packs and no order path. Verified perfect solutions, losing the king, guard interception, armor and undo. In a separate guest profile, tested locks, outfit borrowing, keyboard and touch navigation, sticker swipes and old postcard compatibility. The new traits require an updated client.
- The first production build, both TypeScript checks and all 25 test commands passed. The second build was tested with `NOOK_SHOTS=/private/tmp/sprint2 node qa/nook.mjs http://127.0.0.1:5298/` at 1340×830, 390×844, 320×568 and 568×320. The pass includes wrong gifts, hints, two ribbons, reload, redo, lost focus for longer than the throw duration, five catches, comics, gift, preview and a read-only visit. A clipped award button was caught during visual review. After fixing it, the replay checked the actual client and scroll dimensions. The comic PNG was decoded at 1596×1084. Postcard preview and direct copy agreed on the exact invite.
- `node --import tsx qa/visits.mjs http://127.0.0.1:5298/` passed at all four sizes for a 24-card synthetic shelf, including search, promote, unpin, undo and visit. Studio, practice, Den, Nook and postcards were tested in isolated Chrome profiles. These are emulated mobile viewports, not physical phones.
- 6:38 PM. All 72 browser checks passed with isolated guests against the public test network and a simulated outage. The suite now checks an actual practice turn. A synthetic 85-rival roster caught a hidden Plan Raid button at 568×320. Tested the compact layout on four touch sizes and desktop. Search, filter, page, expanded report and scroll offset were preserved during in-tab navigation. Reload still resets them. No live orders were sent.
- 6:41 PM. Local checkpoint 39f6d29. Offline Comics displayed 5,000 simulated raids and all 15 friendship sequels at six sizes. A downloaded page measured 1350×1728. Missing artwork and fonts degrade gracefully. The system share handoff was simulated. Arcade prediction tests covered 799 seeds. Chrome played a friend's 36-layer route, recovered a lower score and checked early and late Lunch drops. Existing challenge codes still work.
- 6:43 PM. The six actual last stems and chosen ribbon now appear in Boar’s thank-you. `qa/bouquet.mjs` and `qa/flight-rush.mjs` passed at 320×568, 568×320, 390×844 and desktop. Fixed More falling off the landscape rail and Escape leaking through a drawer to end a game. Took two centered deliveries, hit maximum combo, paused and resumed. Tests include touch, keyboard and reduced motion.
- The 4-second active gameplay probe used 1440×900 at DPR 1 and a 390×844 viewport at DPR 2 with a 4× CPU slowdown. Six activities measured around 60 fps on each. Rehearsal measured 58 fps desktop and 50 fps phone on the first run. Caching portraits cut newly mounted canvases to 0.8 per second in the same phone sequence. The previous probe counted reattachments. Results vary with other work on the test machine.
- 6:46 PM. A longer ten-second practice sequence averaged 57 fps on the same throttled phone after resizing the fighters to the play area and simplifying the animated filter. This is a desktop simulation. Checkpoint 40651b7 includes the two-tab test, synthetic first-Paw handoff, guest saves with storage unavailable and recovery after a quota failure. Unsaved changes belong to the current tab until a write succeeds. The full 25-test command, both TypeScript projects, root assets and a subpath build passed again. Exported and integrity-checked the 3.8 MB first-round web archive separately from the release.

- 6:48 PM. Checkpoint 6b80db0 captures the gameplay and input pass. The offline tests used independent builds under a nested path and 70 cached files. They covered a failed first install, retry, reopening cold, a failed upgrade with fallback, a real two-tab upgrade, and removal preserving guest data and unrelated caches. One separate Chrome debugging connection closed unexpectedly, and that check passed on retry. Archive verification found all 77 production files byte-for-byte identical to the build output.

- 6:49 PM. Both browser sweeps passed. Each checked 18 routes × 2 screen sizes × online and outage conditions, once at root and once hosted at a nested project path. The release on main was left untouched. Start with #51 next. Preserve the existing first-round archive when building later editions.

## Round two · Lantern Night

The first pass gave a new player a lot of places to visit. Now tell one connected story. Tonight the village is throwing a lantern parade. Gust Ferret lost the invitations in midair and the pack has to get everyone together before moonrise. The player can take as long as they like. Give each chapter a funny payoff and let an existing player jump in with their own Chief and favorite pal. Keep favorite activities directly accessible. Start here when the first round is signed off.

### A place everyone remembers

- [x] 51 Build a playable Lantern Night route accessible from the Nook and the Arcade.
- [x] 52 Illustrate a floating village with a bakery, flower cart, post office, mine and parade square.
- [x] 53 Make the Chief and current pal recognizable on the village map.
- [x] 54 Let the player move between lanterns by tap, arrow keys or a labeled itinerary.
- [x] 55 Give Ferret a strong opening gag that explains the missing invitations in a few seconds.
- [x] 56 Present the first playable choice immediately and let impatient players skip dialogue.
- [x] 57 Let the player pick the next stop without a forced order or a daily lock.
- [x] 58 Light a lantern in the actual scene after each completed errand.
- [x] 59 Change the village sky and windows as dusk turns to night.
- [x] 60 Keep the art legible at 320 pixels wide, in short landscape and with motion reduced.

### Five invitations

- [x] 61 Catch the missing letter at the first stop on Ferret’s mail route.
- [x] 62 Deliver food for the parade by stacking a small snack in Lunch.
- [x] 63 Help Mole uncover a lost paper lantern without needing a perfect cave score.
- [x] 64 Take Boar’s invitation to the shop by finishing one bouquet.
- [x] 65 Recover the sparkling seal by catching a handful of gems with Comet Fox.
- [x] 66 Show the errand and its progress unobtrusively inside each participating game.
- [x] 67 Offer an obvious path back to the village after each success.
- [x] 68 Let a player stay in the current game to finish a great run.
- [x] 69 Give each invited friend a new line and a memorable entrance.
- [x] 70 Let a player who finds a timed game difficult finish the errand through a quiet alternative.

### Make the parade yours

- [x] 71 Pick a lantern shape with a silhouette that works at thumbnail size.
- [x] 72 Choose a color and a hand-drawn emblem.
- [x] 73 Preview the design glowing over the village.
- [x] 74 Give the favorite pal a role in the closing scene.
- [x] 75 Bring five guests to the square in a staged procession.
- [x] 76 Reveal what Ferret really did with the missing invitations.
- [x] 77 Offer a still celebration with the complete story for reduced motion.
- [x] 78 Save a commemorative picture of the Chief, pal and lantern.
- [x] 79 Let the player revisit their finished festival or replay the scenes.
- [x] 80 Make the finished lantern appear naturally in the player's own room without consuming a decor slot.

### From village to live pack

- [x] 81 Add a voluntary practice detour hosted by the parade marshals.
- [x] 82 Remember earned stars between visits to the three rehearsals.
- [x] 83 Make the next missing star’s condition easy to find.
- [x] 84 Give a losing rehearsal a concrete recovery move that is legal for that encounter.
- [x] 85 Tell a new scout which of their Kin can actually reach the rival king.
- [x] 86 Surface the effect of sending the king away from home in the scout report.
- [x] 87 Keep the route back to a selected rival after comparing Kin.
- [x] 88 Explain a waiting live action in the language of the current place.
- [x] 89 Keep stale or offline scouting observations visually distinct from current ones.
- [x] 90 Return a new player to the village from a live place without any implied live action.

### Protect the whole adventure

- [x] 91 Scope the story to the active guest or Paw and carry it through the first confirmed handoff.
- [x] 92 Merge simultaneous progress and recover safely from interrupted saves.
- [x] 93 Keep solo play independent from orders, account identifiers and server rewards.
- [x] 94 Verify that a visitor’s postcard cannot award or reset the host’s story.
- [x] 95 Cold-start the village and each errand offline after opt-in installation.
- [x] 96 Test a complete festival on a fresh desktop and touch profile, including a reload.
- [x] 97 Replay a partial festival after a viewport change and an interrupted mini-game.
- [x] 98 Check screen-reader labels, focus return, keyboard-only play and reduced motion.
- [x] 99 Measure frame rate, first interaction, asset bytes and any new browser warnings.
- [x] 100 Review final captures, run the combined suite, package a separate build and refill the list.

## Round two log

- 7:00 PM Toronto. The first village playthrough exposed a wrapping counter, a clipped design preview, a lost focus target after closing a clue and two copies of the parade leader. The map now fits the narrow phone. A pal who leads the parade brings Owl as a guest. The souvenir puts the five guests on a curved balcony and leaves space for the title.
- 7:04 PM. The first installation test was still on the Post tab after checking the visit preview. Returning to Hang out before selecting Lantern Night fixed the test. Cold offline launch then passed on a nested site with all five village games, a hand delivery, a first invitation still lit after leaving, and all five independent Arcade games.
- 7:07 PM. Fresh production guests at 320×568, 568×320, 390×844 and 1340×830 completed all five errands. The test controls randomness for repeatable routes and uses the running game clocks and collision checks. Keyboard activation and emulated touch both worked. Tested playing beyond each goal, switching from a solo game, rotating on pause, a partial reload and leaving early. The shorter landscape menus keep the main button reachable.
- Practice guests at four sizes passed two and three star victories, loss, recovery, return and reload. Synthetic reports at five sizes covered who could reach the king, the risk at home, preserving a rival, old data, waiting for Pulse, travel and a way back. Checked profile changes, quota failures and eight reachable recovery decisions. The tests issued no live orders. The new storage and scouting checkpoints are b7192d9 and 1475a7a.
- 7:08 PM. All 76 browser checks passed across 19 places, desktop and phone, public testnet reads and simulated outage. A separate two-build test on a nested host verified offline opt-in, a broken upgrade, retry, 78 cached static files, coexistence of two editions and removal. No account credentials were used.
- 7:10 PM. An instrumented first click spent 196 ms opening the system audio device. With sound off the handler took 2 ms. Checkpoint 353903a lets the first menu choice paint before opening audio. Cold device startup still takes about 200 ms on this Mac. The title menu rendered in two animation frames before it began. Repeated trials opened the choice panel with effects on and off.
- Final local Chrome probe using qa/lantern-session.mjs. Desktop 1440×900 at DPR 1 reached the first map draw in 157 ms. Five island selections took 25–30 ms from click to the second animation frame. At 390×844, DPR 2 and 4× CPU slowdown the first draw was 453 ms and selections took 27–78 ms. The scene delivered 24 fps during the 4.7-second parade on both, with the browser clock around 60 fps. Measured 303,655 encoded resource bytes on the loopback host. The map script plus styles cost about 11.5 kB gzipped. The offline feed reported an expected reconnect warning. No new application errors. Phone testing used desktop emulation. Physical phones remain untested.
- 7:12 PM. Checkpoint 354ae39 includes the village, errands, final art, instructions and playtests. Both TypeScript projects, 26 test commands and a production build passed. A final offline upgrade run also passed against the archived version. Two final sessions with pets and synthetic postcards verified that an interrupted dig and an arrival URL cannot claim an invitation, the lamp opens the village, visitors cannot transfer progress and no furniture changes. The quiet route passed at 320×568, 568×320, 390×844 and 1440×900. Reviewed the narrow portrait again after shortening the reveal so both replay controls fit. Verified the actual 1800×1200 photo download, keyboard focus, hints, reduced motion and a hard reload. Compared all 85 extracted files in Furrency-Lantern-Night.zip with dist. Preserved the release and first-round archives.

## Round three · A picture together

The village celebrates a player with their pals. Give two real people something delightful to do together across an ordinary link. Make the first minute clearer for someone who just arrived, including someone who only wants to play live. Keep every shared picture optional, curated and easy to understand. A visitor brings a snapshot. Nothing ever signs, sends a message or changes another player's account.

### Getting back to the good part

- [x] 101 Test the title after a guest has only designed a Chief, collected a ribbon or played an errand. Find which progress the game overlooks.
- [x] 102 Recognize returning solo guests without making them decide about a Paw again.
- [x] 103 Offer a direct way to resume a half-lit village and show which friends remain.
- [x] 104 Give a new visitor a clear route into their own room after playing with a friend.
- [x] 105 Make the first playable choice and the purpose of a Paw clear at a glance.
- [x] 106 Let a returning guest deliberately switch to the live path without losing their place.
- [x] 107 Check title controls on narrow screens with sound, help and fullscreen available.
- [x] 108 Ensure any welcome back text belongs to the current profile after switching.
- [x] 109 Add an offline-friendly explanation of what can be played while the link is down.
- [x] 110 Make a failed or expired deep link lead to a useful place with one tap.

### Two Chiefs, one photo

- [x] 111 Open a shared portrait from a valid visit with the host and the local Chief immediately recognizable.
- [x] 112 Compose a wide illustration with room for tall hats, horns, tails and wings.
- [x] 113 Give both Chiefs a way to high-paw or strike a pose together.
- [x] 114 Add an expressive reaction from the host to each shared pose.
- [x] 115 Include both favorite pals and make identical companions easy to tell apart.
- [x] 116 Let the photographer choose a backdrop from at least three distinct places in the game.
- [x] 117 Offer a short curated caption, including an option to omit all lettering.
- [x] 118 Swap sides to let the other Chief take the lead.
- [x] 119 Make a single playful surprise button choose a coherent new scene without changing either saved look.
- [x] 120 Save the photo at print-friendly resolution even on a small phone.

### A reply worth opening

- [x] 121 Make a friend’s original visit easy to return to after posing together.
- [x] 122 Create a pose invitation as a link that works with a fresh guest profile.
- [x] 123 Preview exactly what another player will receive before copying a link.
- [x] 124 Show which parts of the snapshot are shared and which stay on this device.
- [x] 125 Give each response a tiny piece of character dialogue.
- [x] 126 Let a reply carry the sender's curated pose choices without carrying a history of previous visitors.
- [x] 127 Make a pinned visit’s portrait session one tap away on the shelf.
- [x] 128 Show an empty shelf with a useful first action and a sample that cannot be mistaken for a real player.
- [x] 129 Keep older postcard and cave challenge links playable.
- [x] 130 Provide a useful manual copy path when clipboard access is unavailable.

### The first live outing

- [x] 131 Play the route from a new guest through practice, clan selection and the first Den with a disposable profile or synthetic responses.
- [x] 132 Identify moments when a player cannot tell whether their Paw or the world is still waiting.
- [x] 133 Make an interrupted clan join understandable on returning to the game.
- [x] 134 Explain the first useful Den action in the current Kin’s voice.
- [x] 135 Tell players when the next action depends on a beat, a queue or their own decision.
- [x] 136 Put an appropriate solo activity within reach during a long wait.
- [x] 137 Return to the same Den after the detour and read the current state again.
- [x] 138 Show a first-time raider how to inspect the cost of a choice before committing.
- [x] 139 Give a confirmed empty raid a different ending from an unfinished or failed raid.
- [x] 140 Make the next safe choice clear after a confirmed win or a retreat.

### Evidence for the next player

- [x] 141 Round-trip the visit and reply through two separate disposable browser profiles.
- [x] 142 Reject invalid, overlong or noncanonical photo options without applying partial state.
- [x] 143 Check exported pixels and dimensions with both matching and contrasting Chiefs.
- [x] 144 Test the photo booth in small portrait and landscape, including a rotation while editing.
- [x] 145 Complete the visit by keyboard with visible focus and reduced motion.
- [x] 146 Test the guest transition when saved storage is unavailable or fills up.
- [x] 147 Cold-start the shared visit offline and confirm it needs no remote assets.
- [x] 148 Measure opening the booth, repeated changes and the cost of saving a picture.
- [x] 149 Replay the public read-only and outage browser checks and all local tests.
- [x] 150 Review the strongest and weakest captures, fix the biggest remaining problem, package and refill.

## Round three log

- 7:14 PM Toronto. Returned after designing a Chief, collecting a single ribbon and lighting one village invitation. The title forgot several forms of solo progress. A guest now has a direct way back to their room, a separate live entrance and a lantern showing which friends are missing. Six isolated sessions exercised the first choices, help, sound, narrow layouts, offline visits, storage denial, quota errors, profile switching and a locked Paw. A transient warning covered the tabs or camera on the smallest layouts. The room label now reads “This tab only” until a write succeeds. Two pets survived retry. The separate storage check also recovered two tabs and kept synthetic Paw progress separate.
- A disposable production fixture took a guest from practice through clan refusal, edit, a delayed join, reload, arrival mid-turn, first Call, Prowl and the return to Comics. It replaced transport and signing with local fixtures. The reusable qa/arrival.mjs check simulates the resumed ticket and traps real credentials and dispatch. At 320×568, 568×320, 390×844 and 1340×830, it showed the right next actor, recovered from a missed read and confirmed the empty slot before offering Roam. A failed read no longer triggers an automatic first Roam. A toast over the controls and a clipped landscape guide were fixed. Checked the Pulse preview, loot, zero-shard victory, retreat, defeat and unconfirmed results. The herald also checks for a matching receipt before celebrating. No live account creation, signing, orders or POSTs in these fixtures. Checkpoints ffee942 and 1549e36.
- Double Take lets two Chiefs and two pals meet in Lantern Night, at a sky picnic or in the Moonberry café. All 144 photo settings passed validation. Compared pixels in 72 pairs of renders with opposite roles and a changed animation clock, including matching pals. Checked saved visits with a full 24-card shelf at four sizes. The reply carries only the sender's look and pal plus the photo choices. Two disposable profiles exchanged links, a fresh guest matched the preview, and the original shelf and room were unchanged. Also exercised broken and extended links, clipboard denial, old cave challenges, portrait to landscape rotation, keyboard navigation, focus restoration and reduced motion.
- Reviewed the actual downloaded photos and three-frame strips. Chrome sometimes created a zero-byte placeholder. The test now waits for a complete PNG, decodes it and samples three sections against the original canvas. The 2400×1600 photo and 1296×2712 strip worked in the worker path. The photo also passed in two native fallback cases, with workers missing or refused. The comic reader passed six sizes and downloaded its offline PNG. The parade passed and exported its picture at four sizes.
- Performance investigation on loopback Chrome. A pose change took up to 1,556 ms on short landscape in the first stress pass. Using the game’s canvas helper and drawing only on change brought that down to 28–36 ms in the final pass. More importantly, a rotated 390×844 phone with DPR 2 and 4× CPU slowdown spent 6,847 ms saving a photo. Copying the canvas on the main thread still took 6,898 ms. Sending a bitmap to a small, short-lived PNG worker took 125 ms and 63 ms in two end-to-end tests. Timing runs from click to PNG availability, excluding disk write. The fallback may be slower. The worker file is 292 bytes before compression. No physical handset measurements.
- The final four-size production pass opened Double Take in 30 ms at 320×568 with reduced motion, 195 ms at 568×320, 197 ms on the throttled phone and 43 ms at 1440×900 with reduced motion. Throttled phone pose and swap inputs took 27–31 ms to the second animation frame. On desktop, PNG generation took 120 ms and the slowest input took 344 ms with another browser suite active. Two more desktop runs of 36 pose changes each reached a 34 ms median and 75 and 96 ms maxima. Forcing CPU rendering on the same device raised the medians to 67 and 49 ms, so we retained the adaptive setting. A native selector test originally typed “N” and could select either of two captions. It now uses distinct initials.
- Checkpoint 9d137bd. Both TypeScript projects and all 28 test commands passed. Verified an offline photo export with the fallback deliberately disabled after cold launch from a copied link. The nested host installed 87 static assets, survived an interrupted upgrade and switched between two production editions without losing local data. Compared all 94 extracted files in Furrency-Double-Take.zip byte for byte with dist. Captures and actual downloaded PNGs are in round-three beside the archive. Main and earlier builds remain unchanged.

- 7:48 PM Toronto. All 80 browser checks passed again under /furrency/ on the final source. The sweep covered 20 routes on desktop and phone with public testnet reads and a simulated outage. Retested the complete keyboard exchange on an otherwise idle 1440×900 desktop. First draw took 34 ms, six inputs took 21–27 ms each and the photo was ready in 62 ms. Long frames under concurrent load remain worth watching.

## Round four · Moonberry Cup

Practice answers “how do I raid?” Give someone who knows the basics a reason to play for an hour with a friend. Build a small, illustrated puzzle tournament where a perfect run makes you want to trade moves. Give the player time to think. Keep the live world out of the results, independent of whether a Paw exists. Keep using the same combat vocabulary and forecasts where they apply.

### Six duels and a crown

- [x] 151 Play the three existing practice raids again and identify what makes their solutions feel the same.
- [x] 152 Give the Cup a host with a personal stake and a prize you can recognize at a glance.
- [x] 153 Put a route into the Cup at the end of practice and another where a guest can discover it.
- [x] 154 Make the first duel teach a choice between two Kin with different reach.
- [x] 155 Give the second rival a guard whose interception changes the best opening.
- [x] 156 Make a costly counter the key to a third duel.
- [x] 157 Put a tempting distraction in a fight with a tight Pulse goal.
- [x] 158 Require a different choice of striker or target midway through a later duel.
- [x] 159 Combine the earlier lessons in a final with a distinctive rival and a satisfying reveal.
- [x] 160 Give every duel a legible objective and a short ending in its rival’s voice.

### An arena you can read

- [x] 161 Draw an original tournament scene with a focal point and a place for the two packs.
- [x] 162 Keep the board, turn and most useful action in view on a small portrait phone.
- [x] 163 Fit a short landscape phone with comfortable targets and legible health.
- [x] 164 Let taps and a keyboard select both sides with a clear focus ring.
- [x] 165 Show reach or a specific reason a Kin cannot hit a target.
- [x] 166 Show which guard would take a hit before spending Pulse.
- [x] 167 Forecast a counter and resulting health before the player confirms.
- [x] 168 Show how much of the Pulse goal a move would consume.
- [x] 169 Give the hit and counter a sense of impact with a still alternative for reduced motion.
- [x] 170 Explain what just happened without relying on color, sound or a disappearing notice.

### The next attempt

- [x] 171 Make an accidental tap reversible and allow a turn to be reconsidered after a loss.
- [x] 172 Restart the duel in one action without replaying introductions.
- [x] 173 Add a hint that teaches the current position without executing a move.
- [x] 174 Recognize a doomed line and offer a useful way back.
- [x] 175 Grade a run on a clear rule that can be understood before the first strike.
- [x] 176 Keep a real best run for each rival without combining incompatible victories.
- [x] 177 Make the bracket show what is finished and where to go next.
- [x] 178 Let a guest leave, reload and come back to a meaningful place.
- [x] 179 Celebrate winning the Cup with a personalized trophy in the Nook that uses no decor slot.
- [x] 180 Give players a reason to return to a win they could improve, without a timer or entry fee.

### Challenge a friend

- [x] 181 Share a completed duel as a small link that contains only the puzzle and legal moves.
- [x] 182 Let the recipient see what to beat without revealing the solution.
- [x] 183 Replay the sender’s line one move at a time, including the last move.
- [x] 184 Let the viewer scrub back to the start and inspect a turning point.
- [x] 185 Keep watching a solution from awarding a prize.
- [x] 186 Let a visitor try the same duel from its original setup.
- [x] 187 Compare both results with fair handling of ties and explain the difference.
- [x] 188 Make it easy to return a challenge with the new run and no visitor history.
- [x] 189 Allow manual copying when clipboard access is denied.
- [x] 190 Recover from damaged, impossible and unsupported replays without applying a partial game.

### Prove the victories

- [x] 191 Keep the puzzles deterministic during catalogue refresh, browser reload and offline play.
- [x] 192 Verify every top medal is reachable and guard against trivial repeated solutions.
- [x] 193 Verify guest progress, first Paw carryover, profile switching and interrupted storage.
- [x] 194 Run the tournament from scratch with an isolated guest and no live requests.
- [x] 195 Visit and return a challenge through two different browser profiles.
- [x] 196 Finish a keyboard run with reduced motion and a touch run with rotation.
- [x] 197 Confirm the Cup opens from a shared link after a cold offline restart.
- [x] 198 Measure first paint and response to a turn at desktop and throttled phone sizes.
- [x] 199 Check the full desktop and phone web sweep, type checks, unit tests and production build.
- [x] 200 Review the captures, improve the weakest moment, archive the build and plan the next fifty.

## Round four log

- 7:46 PM Toronto. Replayed all three original practice raids in a disposable 390×844 touch profile. The posted three-star routes took 13, 19 and 23 Pulse. A shorter third route costs 21. Hit Rhino once with Bear and finish Rhino directly with Lion. All three fights then end with the same two ranged strikes, one Lion strike and Howl. Repeatedly ordering the ally to hit the king gets two stars on every board for 15, 25 and 25 Pulse without considering a target. Keep these accessible lessons. Have the Cup reward choosing a different opening, watching the guard’s zone and deciding who can afford a counter.
- Candidate matchups checked against the bundled combat forecasts. Root Lion plus Sky Storm Hare against a Star king covered by a Root Quill Hog can finish clean in 21 by targeting Hog first with Lion. Tide Lion plus Sky Shade Bat against a Tide king with Fang Walrus can protect Lion in 21, while a 19-Pulse route costs Lion 2 HP. Tide Lion plus Tide Otter against a Sky king covered by Walrus can finish in 15 with both allies alive. Attacking the king immediately costs the only ally who can reach it. Check these examples when implementing the actual rules and offer an undo when a win becomes impossible.
- For repeatable replays, keep a snapshot of the bundled stats before any catalogue refresh. The existing live catalogue updates its input objects in place. Keep all live reads and orders on their usual path. Check reach and retaliation through the existing forecast and restrict fixtures to deterministic pairings. Verify every puzzle by enumerating its legal solutions.
- 7:49 PM. Turned Ferret’s pastry championship into six playable duels. The player earns a star for victory, a star for meeting the Pulse goal and a star for the special objective in a single run. The opening lands on a legal pairing. Ferret’s hints explain why a choice works on this board. A position with no winning line offers the shortest rewind. The best runs used 21, 17, 17, 11, 23 and 24 Pulse. Every perfect solution uses both Kin. The last rival makes the player alternate strikers.
- 7:56 PM. The artwork now includes a floating bakery, two teams under a crescent moon and a giant sundae. The winning trophy uses the Chief’s colors. Checked its bounds at 24, 40, 64, 106, 256 and 400 pixels. The full-sized trophy in the champion photo and the keepsake in the Nook cost no furniture slot. The keepsake is a private overlay, omitted from visitor snapshots and room exports.
- 8:00 PM. Fresh Nooks requested neither the tournament engine nor the trophy art. Guest saves, first-Paw handoff, profile switching, interrupted writes and damage recovery passed. Verified both links, 12 occupied furniture slots, a personalized trophy and a corrupted sixth replay that left the owner at 5/6 with no prize. The first-Paw fixture provided a synthetic address confirmation with signing disabled. Practice and tournament stats come from a bundled snapshot. The live bestiary still refreshes independently.
- Found a replay card with six hearts wider than its controls and a missing-link button below the fold in landscape. Also found a winner label and medals that briefly widened the page. Adjusted the compact layout and made the stamp animation grow from the center. A nine-size exercise between 320×568 and 1440×900 checked the opening, battle, result, challenge and replay. Larger portraits are sharper on desktop. The report now describes a guard’s preemptive stop and counts only HP actually lost. Closing a modal releases the link and photo canvas. Corrected a late hint after Hog had already taken a counter.
- Checkpoint 49bddff. Both TypeScript projects and all 30 test commands passed. Enumerated 619 legal positions, 262 winning lines, 56 recoveries and eight top solutions. The tests prove the forecasts used for these pairings involve no random roll, an altered live catalogue leaves the puzzles alone and corrupted or incomplete replays fail as a whole. The proof covers this edition’s bundled stats. Verify the puzzle set before changing that snapshot.
- 8:07 PM. All 84 desktop and phone browser checks passed across 21 routes under /furrency/ with read-only public data and simulated outage. The nested offline installation cached 95 assets. Opened a final-duel link in a fresh disconnected tab, watched a strike without awarding credit and played the first move. Verified opt-in, interruption, two tabs, a second production edition and removal. No real Paw, orders or credentials were used.

- 8:10 PM. Checkpoint da7218b. Finished all six duels with 18/18 stars at 320×568, 568×320, 390×844 and 1440×900. Used touch at the smaller sizes, keyboard alone at desktop, reduced motion at the smallest and largest, rotation and reload mid-duel on the 390. Tested an unwinnable position, advice, rewind, undo and restart. Two independent profiles replied with a better run and a tie using different moves. Verified invalid links, denied clipboard, non-scoring previews and the downloaded 1800×1200 PNG at each size.
- Timed locally from navigation through two animation frames after sizing the poster canvas. The four sizes above took 268, 159, 813 and 183 ms respectively. First entry took 38, 30, 229 and 28 ms. On the 390 with doubled pixel density and 4× CPU slowdown, a strike took 21–31 ms from click to the second animation frame. That measures responsiveness before the impact animation finishes. These are single Chrome runs with device emulation. Physical phones and Safari remain unverified.
- Archived Furrency-Moonberry-Cup.zip with all 102 files matching the unpacked production build. Kept screenshots and timings under round-four. Main is unchanged.
- 8:12 PM. Repeated the previous practice and Nook journeys at 320, 390, 568 and 1340 pixels on the final archive source. Both passed, along with the offline two-edition upgrade and removal tests.

## Round five · The morning shift

The Cup taught us to spend Pulse. Come home and put a real pack to work. A Chief ten minutes into their first Den and a Chief returning after three days both deserve a clear picture of what happened, what needs a decision and how to leave safely. Preserve the live rules, the order confirmations and all existing controls. Use synthetic reads and trapped dispatch for account-specific tests.

### Come home to a working Den

- [x] 201 Replay a new Den, a growing pack and a returning Chief with an unfinished daily run at phone and desktop sizes.
- [x] 202 Give the daily overview a direct, legible entrance in an owned Den.
- [x] 203 Make the first useful action obvious before the player has called a Mole.
- [x] 204 Put the most urgent safe decision ahead of general advice when several things need attention.
- [x] 205 Give an idle Chief a welcoming way to see what the pack accomplished.
- [x] 206 Let Mole and Badger explain their jobs in their own voices.
- [x] 207 Give today’s report a distinctive illustration of the two working together.
- [x] 208 Keep the owner’s errands and private information off other players’ islands.
- [x] 209 Show the right Chief, holdings and tasks immediately after a profile change.
- [x] 210 Preserve the selected Kin and the place in the pack when returning from the report.

### From soil to Alpha

- [x] 211 Distinguish shards underground, exposed shards in the Den and Alpha available to use.
- [x] 212 Follow an active dig through each step of its current run.
- [x] 213 Follow a forge through each step and explain when the shard is still at risk.
- [x] 214 Reflect the actual required number of steps in a received work window.
- [x] 215 Separate a credited step from a confirmed payout.
- [x] 216 Keep a paid run visibly complete through the rest of its day.
- [x] 217 Make a missed day or a restarted run understandable without inventing a penalty.
- [x] 218 Show when the next daily window opens in the player’s own time alongside the shared day.
- [x] 219 Handle rollover in a backgrounded phone tab without offering yesterday’s move.
- [x] 220 Give disconnected or missing data a visible, read-only recovery path.

### Stay or step away

- [x] 221 Identify the difference between waiting for a beat, a submitted move and a Howl running on this device.
- [x] 222 Explain what stops if this browser closes before a task lands.
- [x] 223 Distinguish a paused Howl from one waiting for a submission window.
- [x] 224 Tell a Chief when a completed task still needs their decision.
- [x] 225 Link directly to the relevant existing Howl control without changing its state.
- [x] 226 Surface why a sleeping Mole or Badger cannot wake and make the next safe destination reachable.
- [x] 227 Give a Chief short on Glow a useful explanation of current demand and the shortfall.
- [x] 228 Explain when a pack away from home leaves its shards vulnerable.
- [x] 229 Never prompt a duplicate Call, Wake or claim when an earlier one is queued or unconfirmed.
- [x] 230 Keep destructive or costly decisions behind their existing explicit reviews.

### Learn a whole run in one sitting

- [x] 231 Let a guest explore the daily cycle without waiting for midnight or creating a Paw.
- [x] 232 Show a clearly labeled, fictional sample Den with a short, playable rehearsal.
- [x] 233 Let players choose which Kin to wake and learn why order matters.
- [x] 234 Show how a clean series of digs produces the first exposed shard.
- [x] 235 Let a player weigh a tempting outing against protecting the shard.
- [x] 236 Make the consequences of a risky choice comprehensible and reversible.
- [x] 237 Follow the forge through a complete worked example with a satisfying finale.
- [x] 238 Let a returning visitor skip explanations and try another choice.
- [x] 239 Connect the lesson to the live Den or a return to solo play, with no automatic orders.
- [x] 240 Guarantee that sample achievements and resources never enter the real ledger, saved raid history or daily status.

### Trust the report

- [x] 241 Exercise missing, late, stale, contradictory and out-of-order reads with deterministic unit tests.
- [x] 242 Check at least two time zones and both sides of a day boundary.
- [x] 243 Test owner, spectator, locked Paw and two different Chiefs in disposable profiles.
- [x] 244 Confirm opening, reviewing and leaving each path submits no move and changes no Howl preference.
- [x] 245 Run through the report and lesson by keyboard, with reduced motion and with touch.
- [x] 246 Check a 320px portrait, a short landscape, a rotation mid-lesson and a desktop.
- [x] 247 Confirm the lesson works after a cold offline launch and live progress stays clearly unknown.
- [x] 248 Measure opening the daily view, responding to a choice and idling without a state change.
- [x] 249 Replay the complete local test suite and public read-only and outage browser sweep.
- [x] 250 Review the least clear moment with fresh eyes, retest, archive and plan the next fifty.

## Round five log

- 8:12 PM Toronto. Played a new Den, a growing pack and an unfinished day on return at 320×568 and 1340×830, using isolated synthetic Chiefs and no orders. The alert read “Dig 3/3” and “Forge 5/6” while the Daily panel read 2/3 and 4/6. One shows the upcoming step, the other the completed count. “Left 6” and “Shard 2” need to say which are underground and which are exposed. These are the first fixes for this round.
- On desktop the report vanishes behind a selected Kin. At 320 with seven Kin the Daily tile scrolls completely off the tray. A paid final dig and one ordinary day both say “Done today” after a brief toast. Give a verified payout its own receipt in the Den. Only report a payout with evidence for the specific Chief and worker. Baseline captures are in round-five.
- 8:14 PM Toronto. Replayed the baseline and separated the completed count from “Next · step”. The Den alerts now show the same 2/3 and 4/6 as the report. Daily stays pinned outside the roster on phone, in landscape and on desktop. The report closes over the same Kin and scroll position. It clears when the Chief changes. A spectator sees public holdings and no personal errands.
- 8:19 PM. The Daily cover shows Mole and Badger at dawn. Morning Shift uses the same workshop for a nine-day story. Found a spoon, tried to forge dirt, chased the pie comet, lost the shard, rewound that outing and kept Sun Lion at home. Played through both payouts, including all six forges, then tried the shortcuts. All 152 histories passed. A guest can start from How to Play → Dig, the Mole or Badger in Den preview, or the owner report. The sample never reads or changes live progress.
- 8:23 PM. Checkpoint 251fd7a. Fixed a lost receipt on late confirmation. Only a successful matching order, valid final credit, explicit payout and matching day can show a payment in Daily. An undated receipt can still go into Comics. Tested different required lengths, ambiguous data, wrong Kin and Chief, retries, missing windows, a late receipt, rollover, an observed reset, New York daylight saving and Kathmandu. The queue timing and signing rules are unchanged.
- 8:26 PM. The first pass hid both decisions below the fold at 568×320 and buried an exposed shard on small phones. Moved actions beside names on short screens and put the exposed shard first on phones. Kept targets stable through incoming updates. Changed the rounded 4h to 3h 45m for a 20:15 UTC reading. After both payouts with no exposed shards, Mole now talks about polishing that lucky spoon.
- 8:28 PM. Production lesson passed in isolated Chrome profiles at 320×568, 568×320, 390×844 at twice the pixel density and 4× CPU slowdown, and 1440×900 keyboard. Verified mid-game rotation, guide focus, reduced motion, shortcuts, both paths, no storage changes, zero redraws over half a second idle and no POSTs. The throttled phone took 25–40 ms from choice to second frame. At desktop this was 4–30 ms. The previous synthetic guest-to-clan, Den and raid outcome tests passed at four sizes.
- 8:30 PM. Checkpoint 15b3207. The Daily browser script used dev fixtures with two synthetic Chiefs, a locked Paw and a spectator. Confirmed low Glow, queue, unconfirmed and stale reads, rollover while away, both receipts, Howl with auto claim off, a paused Howl and a submission window. Cancelled the auto claim review. No order or preference changes. First openings through the second frame after sizing the art took 64, 66, 126 and 58 ms on the same phone profiles and a 1340×830 keyboard desktop. No report DOM mutations over 2.2 seconds idle per size. Phone results are emulated in Chrome. Physical devices and Safari remain unverified.
- Both TypeScript projects, all 33 test commands and the production build passed. Cold offline play used 98 assets, including the new rehearsal and first choice. Tested two local editions, interruption, update, data bypass, removal and multiple tabs. The 105 files in Furrency-Morning-Shift.zip matched the final build after extraction. Captures and logs are in round-five. No publish or live orders.
- 8:32 PM. All 88 checks passed across 22 places, on phone and desktop with public read-only data and simulated outage. The final copy and short-screen spacing adjustments were verified separately on the four Daily profiles.

## Round six · Cloud Ferry

Make a new guest feel they have arrived in a whole world. Put Comet Fox in charge of a small sky ferry that shows where to play, where to make things and where to meet the live pack. Keep the current quick routes, invite links and saves. Make the map worth visiting in its own right, including a tiny discovery for people who explore carefully. Use the baseline to choose the best entrances.

### Find a place to play

- [x] 251 Try to find the Nook, Lantern Night, Moonberry Cup, practice and Arcade from a fresh and returning guest on phone and desktop. Count actions and note dead ends.
- [x] 252 Offer an obvious way to see the whole world from a new or returning solo visit.
- [x] 253 Make the map reachable from an active game without a trip through the title or setup.
- [x] 254 Preserve an immediate return to a player's current room or live Den.
- [x] 255 Give someone looking for one activity a direct way there that skips introductions.
- [x] 256 Clearly separate solo activities, private links and the live world.
- [x] 257 Tell someone without a Paw what they can do right now.
- [x] 258 Leave the current title’s quick play, returning player choice and accessibility paths intact.
- [x] 259 Let a player leave the map and pick up where they were without losing their place.
- [x] 260 Make all paths to a place use that place’s recognizable name and picture.

### Give the world a face

- [x] 261 Draw a bespoke connected archipelago with depth, sky, travel routes and a little ferry.
- [x] 262 Give the home island a recognizable Nook and familiar pal.
- [x] 263 Give the creative district a wardrobe or studio and signs of a photo shoot.
- [x] 264 Draw the village glowing with lanterns and show an invitation on its way.
- [x] 265 Make the pastry arena look unmistakably like the Moonberry Cup.
- [x] 266 Let the Arcade spill some of its games onto its own island.
- [x] 267 Put the training grounds and the live frontier in recognizably different places.
- [x] 268 Give Comet Fox a personality and a short line about each stop.
- [x] 269 Arrange a phone composition with intentional touch targets and a separate desktop panorama.
- [x] 270 Give the ferry a satisfying response to picking a stop, with a calm reduced-motion version.

### More than a menu

- [x] 271 Hide a small illustrated discovery in the scenery. Hint at it with something Fox says.
- [x] 272 Let players find it by keyboard, touch or mouse without relying on a color difference.
- [x] 273 Give it a replayable payoff that doesn't delay anybody's journey.
- [x] 274 Give beginners a short suggested first trip whose stops they can try in any order.
- [x] 275 Point a returning guest to an unfinished errand, practice fight or Cup match when one exists.
- [x] 276 Reflect a completed lantern or trophy with a visible change to the destination.
- [x] 277 Use the player’s own chosen look or pal where it helps the journey feel personal.
- [x] 278 Preserve the map's selected stop on return, including a browser Back trip.
- [x] 279 Offer a readable directory alongside the illustrated path.
- [x] 280 Keep every stop available with saves unavailable, no countdown and no order required.

### Follow the paths all the way

- [x] 281 Reach the wardrobe, stickers and two-person photo studio without knowing where Post lives.
- [x] 282 Find comics, catch and a pal’s favor without first learning every Nook control.
- [x] 283 Enter Lantern Night and go back to an incomplete invitation.
- [x] 284 Enter the Cup and resume a partially played duel without rewriting it.
- [x] 285 Reach each of the five Arcade games directly and return to a friendly place.
- [x] 286 Offer both raid practice and a full Dig & Forge rehearsal to guests.
- [x] 287 Bring an owner home to the Den and make the Daily report easy to find.
- [x] 288 Find the bestiary, the searchable guide and a place to practice a matchup.
- [x] 289 Keep visitor, challenge, replay and camera links out of saved map state.
- [x] 290 Guarantee a Chief can explore without exposing anything private or issuing any live action.

### Travel light

- [x] 291 Load world art only when needed. Check the title, the Nook and a visitor link.
- [x] 292 Stop drawing idle scenery, stop work in hidden tabs and dispose listeners on departure.
- [x] 293 Verify selected island, buttons and any ongoing discovery survive a rotation.
- [x] 294 Test long names, blocked or corrupt storage, no progress, partial progress and completed keepsakes.
- [x] 295 Switch between two synthetic Chiefs and a guest. Check that the map reflects the right profile.
- [x] 296 Finish all map paths by keyboard with reduced motion, then with 320px portrait and short landscape touch.
- [x] 297 Launch the world cold offline, visit a solo destination and return with the connection still down.
- [x] 298 Measure opening, response, idle work and steps to a chosen activity on desktop and a throttled phone.
- [x] 299 Run the full project checks, public read-only and outage browser sweeps and a production build.
- [x] 300 Play a fresh guest journey again, compare with the baseline, fix the weakest transfer and archive evidence.

## Round six log

- 8:31 PM Toronto. Tested new and returning guests at 320×568 touch and 1280×780 keyboard. The first Nook opened in two taps, and Continue kept the heart. Only part of Lantern Night appeared on the phone. Moonberry Cup needed three taps and a well-aimed swipe from the title. Returning from the Cup reset that list. Arcade took four short swipes or two taps via More, which omitted both campaigns. Practice Dig & Forge needed ten Tabs through How to Play on desktop. Den and Lantern Night both labeled raid training “Practice”.
- Keep the fast paths. Put an Explore entrance where guests can see it in the Nook and on the title. Follow Lantern Night’s working arrow navigation and return behavior. Returning from Shard Rush left the same tower and pal selected. Evidence and the route notes are in round-six.
- 8:44 PM. First illustrated flight reached all seven islands in portrait and landscape. The first desktop capture showed softened outlines. Snapped the paintings to even sizes on whole pixels and moved the ferry away from the pal and Cup label. Tickle the snoring cloud to meet a whale. It spouts a heart and stars. Comet Fox has three reactions. Reduced motion keeps the picture and skips the flight and bounce.
- 8:47 PM. Replayed a fresh guest’s trip through Practice → Raid practice → first attack → Den → Dig & Forge → Hunt → More → Explore. Found an unrelated dead end in an outage. The smallest Hunt chart clipped Practice a raid under the list. Compacted the empty chart and put both ways out beside each other. Tested a real touch on Retry against an intercepted read and then into raid practice. Verified saved roster and delayed shard arrivals too.
- 8:49 PM. The longer label on Practice shifted the islands under the next tap, and 480×320 lost the ticket behind the nav. Changed the wording, preserved a stable map height and made a narrow landscape layout. Repeated all seven selections at 32 sizes from 320×480 and 512×291 to 1920×1080 with no cut-off actions, hidden targets or change in height.
- 8:50 PM. Cold production openings from the title to the second frame took 49 ms at 320×568, 179 ms at 568×320, 257 ms at 390×844 with double pixel density and 4× CPU slowdown, and 46 ms at 1280×780. The first and last profiles used reduced motion. Selection took 23–30 ms on the throttled phone and 15–31 ms on desktop. No canvas fills or ongoing animations on the settled map over 950 ms per size. The ferry JavaScript is 16.75 kB compressed and styles 3.21 kB. No ferry module loaded just to visit the title, Nook or someone’s room.
- 8:51 PM. Checked all 30 destinations and browser Back by keyboard at 1280×780 and with touch at 320×568 and 568×320. The throttled phone repeated four trips and the rotation test. Both Explore buttons left the first dig in progress. Checked that Shard Rush remained paused until Resume. A fresh guest can open the Cup in three taps with no scrolling. Dig & Forge is visible under Practice on desktop, or through Dig & more on phone. Catch waits for a throw. Returning to the Nook brings back the previous scroll position. Repeated the title, guest, synthetic arrival, raid summary and five-invitation journeys across four sizes.
- 8:52 PM. Checkpoint 4b8de3c. Typecheck, all 34 test suites, production build and all 92 public-read and outage checks passed. The smoke sweep used a nested path and started before final compact spacing and Hunt recovery adjustments. Rechecked both on the final build. Validated a guest and two synthetic Chiefs including profile changes, a paused match, every invitation subset, completed prizes, malformed and blocked storage. No wallet or game orders. The offline trial cached 101 files, opened the ferry cold, went to the Cup and back, updated across two editions and removed the cache. Verified all 108 build files against the extracted local archive. Devices are emulated in Chrome. Physical phones and Safari remain open checks.

## Round seven · True Colors

The world has places to go. Let people recognize themselves when they get there. Give a Chief signature markings, a pair of eyes that can be different colors, and an artist’s character sheet worth saving. Keep existing looks, printed art and old visits usable. Keep the curated set of art choices and the boundary between a look and a live identity.

### Start in the mirror

- [x] 301 Make a favorite character at 320×568 and with a desktop keyboard. Save it, switch species and return. Record the hard parts, frame costs and any lost choices.
- [x] 302 Save representative old-look, postcard, photo invite and challenge fixtures before changing any format.
- [x] 303 Put expressive choices where a new guest looking for color will discover them.
- [x] 304 Show both a useful portrait size and the next choice without a blind scroll.
- [x] 305 Make a preview of a tiny marking or pupil readable before committing.
- [x] 306 Tell the player which side they’re changing, using the same orientation as the mirror.
- [x] 307 Give a player a way to try two looks against one another without filling a saved slot.
- [x] 308 Preserve Undo and Redo across changes to more than one color.
- [x] 309 Make returning to a species’ original colors reversible.
- [x] 310 Keep the saved-here or temporary notice honest after a failed write.

### Looks with personality

- [x] 311 Give the two eyes independent color choices.
- [x] 312 Make matching the eyes again a single deliberate action.
- [x] 313 Let a player choose a marking color independently of their base coat.
- [x] 314 Offer at least one more separately colored feature with a clear silhouette.
- [x] 315 Add several illustrated markings with different shapes, including an asymmetric one.
- [x] 316 Check that custom patterns follow the face without painting over the eyes or mouth.
- [x] 317 Keep a pale-on-pale or dark-on-dark combination legible or show why the change is subtle.
- [x] 318 Test the new choices with wings, hats, horns, tall ears, no ears and no tail.
- [x] 319 Make color names available without relying on hue or hover.
- [x] 320 Let a player keep their favorite details during a random roll.

### A character sheet to keep

- [x] 321 Design a printable, illustrated character sheet for the current Chief.
- [x] 322 Feature a large hero pose with a clear view of the face.
- [x] 323 Include several expressions or gestures that are actually drawn in different poses.
- [x] 324 Give the sheet a legible coat, markings, eyes and outfit palette sampled from the renderer.
- [x] 325 Show the chosen nickname and species with room for the longest combinations.
- [x] 326 Give a Chief a choice of print treatments or backdrops.
- [x] 327 Make the sheet preview large enough to appreciate and easy to return from.
- [x] 328 Offer an actual high-resolution PNG without a sign-up or third-party service.
- [x] 329 Check the file dimensions, sampled colors and content using the downloaded file.
- [x] 330 Make it clear how to keep the picture if a save is blocked.

### Bring the look along

- [x] 331 Safely read previously saved Chiefs, locks and full wardrobes.
- [x] 332 Retain the old appearance when every new setting is at its default.
- [x] 333 Check that saving, wearing and borrowing preserve the intended parts only.
- [x] 334 Preserve the look through a reload, two profiles and a guest-to-first-Paw rehearsal.
- [x] 335 Check today’s and older postcard, pin and Double Take links, including one with an attached game.
- [x] 336 Reject malformed, oversized and unknown appearance inputs. No supplied text, paint instructions or remote assets.
- [x] 337 Show a customized Chief in the room, stickers and at least one story or celebration.
- [x] 338 Pose a custom Chief with a second player with different markings. Check both in the photo export.
- [x] 339 Keep a visitor read-only and a recipient’s own wardrobe intact.
- [x] 340 Keep appearance information and print options out of live orders and account recovery.

### Ship it beautifully

- [x] 341 Check the minimum, most ornate and most contrasting looks across every family.
- [x] 342 Exercise the editor and print preview at 320 portrait and 568 landscape with touch.
- [x] 343 Try tablet sizes and rotate a phone during editing and in the print preview.
- [x] 344 Complete creation, saving, comparison and printing by keyboard with reduced motion.
- [x] 345 Measure opening, changing colors and exporting on desktop and a throttled phone.
- [x] 346 Reduce redundant painting or unnecessary downloads and verify hidden or closed editors stay quiet.
- [x] 347 Open a new look offline and make a print while disconnected.
- [x] 348 Run the full project checks, production build and the desktop and phone public-read and outage sweeps.
- [x] 349 Replay the opening challenge, compare it to the baseline and fix the weakest moment.
- [x] 350 Archive the verified build and representative artwork, update the record and plan the next fifty.

## Round seven log

- 8:54 PM Toronto. Saved a Cocoa Fox, tried another species and restored the slot at 320×568, 568×320, 390×844 with 4× CPU slowdown and 1280×780. The appearance survived. The phone could only see unlabeled swatches, eyes were below every marking and comparing meant using a permanent slot. The forward-only keyboard walk took 106 Tabs. The throttled phone took 66 ms to show the old Coat panel and 27–28 ms to change a color. Captured legacy Chiefs, postcards, a replay visit, photo link and 258 reference illustrations before changing the format.
- 9:00 PM. Colors now opens directly to Fur, Marks, Eyes or Tail. Added Comet, Swoop, Constellation and Petals, separate eye colors with Match, dyed tails, a mark palette and reversible natural colors. Compare keeps one temporary look beside the one you’re wearing. The old eyes lock still protects both eyes. All 2,197 combinations of the three new color choices passed round trips. A full room, legacy pins, full wardrobes, old challenges and first-Paw handoff all passed against synthetic data.
- 9:03 PM. Checked 1,738 renders covering 221 species, 21 families, all 16 markings and the wing and tail combinations. All 258 old portraits were identical pixel for pixel. Widened dyed cheeks for large-eyed species and fixed the wing tips hiding some tails. The right sitter’s signature appeared on the wrong side in Double Take. Corrected the reflection and checked eye and pattern positions in an actual 2400×1600 print before and after swapping places. Revisited two Chiefs, the Nook, Stickers, the parade and read-only visits at 320 and 1280.
- 9:08 PM. A quick switch from Compare into the print shop left an empty box when the previous Close arrived late. Fixed it, along with the missing left edge on enlarged proofs, clipped short-landscape controls and focus after the last Redo. Confirmed readable fallback artwork when downloading is blocked, a useful message when encoding fails, no export after switching profiles, accurate temporary-save notices and recovery after a failed write. The 20-size check includes 320×480, 480×320, tablet and 1920×1080.
- 9:10 PM. Verified the pictured Chief, three expressions, dimensions, labeled swatches, proof edges and matching artwork in four downloaded 1920×2400 Daybreak and Midnight PNGs. Checked the cold offline editor, changed an eye, reloaded, printed again and upgraded from the previous build with two tabs. The cache held 102 files. All 34 suites, typecheck, build and the 92 public-read and outage checks passed. The browser sweep began before the final keyboard, thumbnail and compact screen refinements. Rechecked these in production.
- 9:12 PM. An overlapping browser run lost its debug connection. Gave each Chrome process a unique temporary profile and verified its listening address before attaching. Three simultaneous processes used distinct sockets, and closing the first left both others usable. Checkpoint af37eb1. Repeated the complete production journey independently. The Cocoa Fox now took 38 Tabs with the new shortcuts and bidirectional navigation. Opening from the title through the second frame took 141, 243, 529 and 71 ms at 320, 568, 390 and 1280. The throttled 390 phone took 28–31 ms to react to edits and 265 ms for the sheet PNG. Desktop took 22–32 and 109 ms. First opening includes the page transition on animated profiles. Paused previews made no extra portrait draws. Old appearances remained unchanged.
- Checkpoint 22684fc. Saved the verified production archive and compared all 109 files after extraction. Artwork, downloads, the before and after captures and the final browser logs are in round-seven. Tests used isolated Chrome with phone emulation. Physical devices, other browser engines and paper printing remain unverified. No real profiles or live game orders were used.

## Round eight · The Midnight Masquerade

Make getting dressed into a game. At the village theatre every costume trunk has gone to the wrong act. Take your Chief backstage, dress from a tiny rack, read three ridiculous requests from the cast and put on a show. Let the last bow be as fun as the first. The cast reacts to a performance, never to a person’s species, body or identity. A real wardrobe is personal. The stage borrows a copy.

### Opening night

- [x] 351 Take a new guest from the title to a customized portrait and look for a reason to play with that character. Test phone and desktop. Record what is fun and where the path ends.
- [x] 352 Give a player a visible, appealing way to play from My Chief.
- [x] 353 Get a new or returning guest into the theatre straight from Explore.
- [x] 354 Make the first request and the first playable choice visible together.
- [x] 355 Give the player’s own signature colors, species, nickname and features a starring role.
- [x] 356 Explain the difference between a costume and a saved outfit without interrupting the first choice.
- [x] 357 Make the first laugh or cast reaction happen before a tutorial could finish.
- [x] 358 Let a hesitant player see a sample or a useful hint while retaining control.
- [x] 359 Keep choices untimed and let a player change their mind for free.
- [x] 360 Give the theatre a clear exit and a reason to return.

### A puzzle in the dressing room

- [x] 361 Write at least six distinct shows with a shared comic story and a finale.
- [x] 362 Give three recognizable cast members per show different wishes and voices.
- [x] 363 Make the first show teach one rule by playing.
- [x] 364 Introduce a combination that helps two cast members at once.
- [x] 365 Make at least one role require an unexpected tradeoff between pieces.
- [x] 366 Give an advanced player a reason to try for a better result after the curtain call.
- [x] 367 Keep more than one excellent answer possible. Check the choices exhaustively.
- [x] 368 Show the player why each wish was fulfilled or missed.
- [x] 369 Make an unsuccessful performance an amusing moment with an immediate retry.
- [x] 370 Keep species, chosen colors of fur and eyes, anatomy and account status out of scoring.

### Put on a show

- [x] 371 Build an illustrated stage with a proscenium, real scenery and warm lighting.
- [x] 372 Give different productions different scenic details, props and visual jokes.
- [x] 373 Let players see actual pieces on their own Chief before settling on a choice.
- [x] 374 Let the cast react visibly as well as in words.
- [x] 375 Animate a short stage entrance, costume reveal or bow.
- [x] 376 Make the important poses readable without motion and let hurried players skip the wait.
- [x] 377 Give the final performance its own celebration.
- [x] 378 Make a collectible visual memento of a performance.
- [x] 379 Let a player keep a favorite stage look deliberately or return to their original look.
- [x] 380 Make the experience work in silence and respect existing sound preferences.

### Encore

- [x] 381 Let a returning player resume an unfinished costume.
- [x] 382 Remember the best performance for each act and never erase a good score after a worse run.
- [x] 383 Replay an earlier show without losing later progress.
- [x] 384 Make the progress display legible without relying on colored stars alone.
- [x] 385 Keep a guest’s production separate from existing Chiefs. Check the first-Paw handoff.
- [x] 386 Handle an unavailable save with an honest notice and a playable session.
- [x] 387 Reject corrupt costumes and recalculate scores from legitimate choices.
- [x] 388 Keep the wardrobe, pins, invites, raid records and live resources unchanged during play.
- [x] 389 Try the shortest and longest names and the most elaborate looks in all key scenes.
- [x] 390 Load the theatre only on entry. Keep it quiet at rest and clean up on departure.

### Dress rehearsal

- [x] 391 Finish the whole season by touch at 320×568.
- [x] 392 Finish it in short landscape and rotate a phone mid-show.
- [x] 393 Play by keyboard with reduced motion on desktop, including help, retry and the finale.
- [x] 394 Try a tablet and check the smallest available tap targets, line breaks and contrast.
- [x] 395 Verify a disconnected cold opening, a new costume and a saved performance.
- [x] 396 Measure first opening, repeated changes and the curtain call on desktop and a throttled phone.
- [x] 397 Replay the earlier studio, map, visitor and print flows after adding the new production.
- [x] 398 Run the full project checks, production build and public-read and outage browser sweeps.
- [x] 399 Revisit the first five minutes with fresh eyes, fix the weakest moment and repeat.
- [x] 400 Archive a verified build and the strongest shots, update the record and plan the next fifty.

## Round eight log

- 9:15 PM Toronto. Followed the title through My Chief with a new guest by touch at 320×568 and keyboard at 1280×780. Drew a Fox with Petals, Sky markings and a crown, saved the look, opened Export and visited the Nook. The pose and paints made a good portrait. The Chief’s choices stopped mattering as soon as we went to play. The direct links led to Stickers, Nook and Comics.
- 9:22 PM. Built Midnight Masquerade with six sets, 15 talking cast members and a runaway trunk. Enter from My Chief or Explore → Studio. A hat, outfit, fabric color and expression change the actual Chief on stage. Each cast member has a wish and a verdict. Two stars pass. Each show has two perfect solutions. All 486 combinations agreed with an independent reading of the wishes, including all eight possible cast reactions per act. Checked every hint, including five cases where getting to three stars means losing one temporarily. Personal traits and account state never enter the score.
- 9:26 PM. The first phone pass lost the opening joke on smaller screens. The keyboard focus ring covered a punchline, the stars depended on a system font and the Rose Ball wishes ran out of room at 480×320. Restored the story in the caption, moved focus into the result without a covering ring, drew the stars, tightened the line breaks and repeated the survey. Switched from twelve Tab stops to one per row with arrow keys. Replaced the vague first goal with “Match 2 wishes”. A regular album unlocks at six passes. A perfect season gets foil, a ribbon and a star seal. The player can print a single ticket at any score.
- 9:28 PM. Played from the title to 18 stars on five production profiles. Tried an initial flop, a two-star run, a new costume, an encore, a worse replay, an exit and a reload. Confirmed both actual 1800×1200 PNGs, cancelling Keep, explicitly saving one extra look and preventing a duplicate. The worn Chief stayed intact. Rotated the phone mid-edit and at the curtain call. The most compact control across 20 screen sizes was 24 CSS pixels tall. The smallest on the 390 phone was 36.9. Desktop and the smallest phone completed the season with reduced motion. No extra stage drawing occurred at rest or after leaving.
- 9:29 PM. Opening from the studio through two frames took 85, 233, 341, 248 and 75 ms at 320×568, 568×320, 390×844, 768×1024 and 1280×780. These include the page transition when enabled. On the 4× CPU phone at double density, median change and curtain call took 27 and 26 ms, with 32 and 55 ms maxima. On desktop the medians were 23.5 and 24 ms. The 390 phone encoded the poster in 60 ms and album in 56 ms. Measurements came from emulated Chrome profiles on one host, with other checks running.
- 9:30 PM. Entered again from Explore and followed just the on-screen hints through the first pass, then finished with 12 stars. Used Pip Fox and a full wardrobe on phone and desktop. Verified cancelled and failed export recovery, the regular album and reopening it. Tried Snowdrop Feathertail glider with wings, antlers, dyed tail and mismatched eyes on landscape and tablet. Reviewed 72 stage paintings, 12 poster renders and four albums. Storage tests covered all 486 choices, first Paw, two profiles, damaged drafts, interrupted writes and denied reads. A worse replay cannot replace a stronger performance, and a profile switch closes open proofs.
- 9:31 PM. Rechecked all 31 Explore destinations, earlier studio and print flows, inherited appearances, visits, stickers and photos. Cold offline play included picking Crown, performing and reloading into a one-star playbill. Checked 105 cached files, two builds and two tabs, a broken upgrade, recovery and removal. The feature chunk is 18.48 kB compressed with 3.45 kB of styles and loads on entry. Typechecking, all 36 suites and the production build passed. Local checkpoint 18f919a. The extracted production archive matched all 112 files. Saved the selected shots, sample albums and verification logs in round-eight. No real Paw, live orders, posted links or external print requests. Physical devices and other engines remain unverified.
- 9:33 PM. Repeated all six opening racks and curtain calls at every survey size. No clipped or hidden controls in 240 checks. The final nested production sweep passed all 96 online public-read and outage checks on desktop and phone. The next pass returns to first raids. A source review found two immediate Home actions in the Den, a Guard action during preview and gaps in how Prowl describes uncertain orders. Verify each with intercepted fixtures before changing it.

## Round nine · First prowl, out and home

Make the first real raid easier to read from the moment Sun Lion points to Hunt through the pack coming home. Give players an honest route to a shard, a useful decision during a wait and a story even if a rival’s hoard is empty. Keep all automated playtests in disposable profiles with intercepted orders, sample opponents and controlled receipts. Public reports can change. Only the live world can award loot.

### Find a promising trail

- [x] 401 Walk a new Chief through the Den guide, Hunt, Plan Raid and the journey back on a phone and a desktop. Record the confusing moments before changing anything.
- [x] 402 Follow the guide’s Scout Now to the shard search it describes without changing ordinary Hunt bookmarks.
- [x] 403 Recognize a trip already in progress and make a clear route back to it from home.
- [x] 404 Help a first-time scout distinguish an unknown report from a guarded, open or crowded Den.
- [x] 405 Let repeated Scout presses discover different suitable opponents before repeating the same two.
- [x] 406 Explain how to widen the search if a filter runs out. Keep the player in charge of relaxing it.
- [x] 407 Preserve the current opponent and filter through preview, back navigation and a roster refresh.
- [x] 408 Exclude the player and ineligible opponents. Never silently change an armed target.
- [x] 409 Make the age and source of a report understandable before the player commits.
- [x] 410 Check that a little direction does not turn into a burst of extra reads or an automatic order.

### Read the sky

- [x] 411 Give an open Den a clear lead that explains how to take a shard without a fight.
- [x] 412 Keep optional rival totems and combat forecasts from obscuring that route.
- [x] 413 Give a defended Den a clear lead about its king, any interception and the immediate risk.
- [x] 414 Tell a Chief exactly what to do when their own king is missing, napping or unable to reach the guard.
- [x] 415 Identify what the player risks leaving exposed at home, including a zero-shard Den.
- [x] 416 Explain Pulse costs, an actual shortage and the uncertainty of the next opportunity to strike.
- [x] 417 Let someone check Howl and claim preferences before sending, without changing settings.
- [x] 418 Keep a route to practice and a way back to the right report without a real order.
- [x] 419 Show the difference between a preview and a live choice with words, positioning and art.
- [x] 420 Check a rival leaving, a new defender arriving and a stale snapshot while the player is reading.

### The player calls the shots

- [x] 421 Review every Send, Pounce, Guard, Auto and Home control that can act on this trip.
- [x] 422 Make the cost and consequences of Guard clear before sending a defender.
- [x] 423 Explain what Auto can order, including risk to other Kin, and let the player stop it easily.
- [x] 424 Keep Auto off until the player opts in. Stop on a Chief or opponent switch and on departure.
- [x] 425 Cancel an armed attack or confirmation if its attacker, opponent or destination changes.
- [x] 426 Give the two Home controls in Den the same retreat safeguards as Prowl.
- [x] 427 Explain a retreat and let the player stay with the raid without spending anything.
- [x] 428 Block a conflicting move during a submitted claim and recheck conditions after each prompt.
- [x] 429 Guard against fast double taps, delayed callbacks and changing profiles during an order.
- [x] 430 Keep existing forecast, signing, queue and settlement rules intact. Confirm that browsing remains read-only.

### A wait that makes sense

- [x] 431 Distinguish waiting for the Paw, the current tab, a receipt, an update and a confirmed failure.
- [x] 432 Keep an order whose outcome is unknown visible until it is resolved.
- [x] 433 Prevent a second trip or hit from slipping through after a delayed or lost reply.
- [x] 434 Give a read-only way to check the report again. Explain when retrying a move is possible.
- [x] 435 Show what is holding up a snatch when the device has paused work or another tab is leading.
- [x] 436 Make an empty victory, a shard reward, a retreat and a loss four unambiguous endings.
- [x] 437 Keep the fight’s own history available through the return trip and leave earlier raids separate.
- [x] 438 Never credit an unrelated player’s receipt, a stale raid or a projection as a new win.
- [x] 439 Help a returning Chief follow an earned shard into Daily and see when it is exposed.
- [x] 440 Make the end of the adventure feel worth remembering even without loot.

### Back to the Den

- [x] 441 Test a guest and two independent Chiefs, including a change while an action is pending.
- [x] 442 Journey through a clear sky, a defended Den, a wait, a retreat and a successful return with intercepted orders.
- [x] 443 Exercise missed confirmations, late receipts, timeouts, duplicates, blocked work and locked controls.
- [x] 444 Play the route at 320×568 and in short landscape. Rotate a phone while reading the report.
- [x] 445 Finish a keyboard-only desktop pass, including the safer option on every confirmation.
- [x] 446 Check narrow labels, long rival names, focus, reduced motion and obscured controls on a tablet.
- [x] 447 Measure response under slowdown, idle behavior and cleanup when leaving the report.
- [x] 448 Repeat the affected Den, Hunt, tactics, practice, Daily, comic and offline checks.
- [x] 449 Run project checks, production build, nested public-read and outage sweeps. Resolve regressions.
- [x] 450 Repeat the first journey, archive the verified game and shots, update evidence and plan the next fifty.

## Round nine log

- 9:34 PM Toronto. Walked the guide and a sample raid from Juniper’s Den by touch at 320×568 and on a 1340×830 desktop. Scout Now arrived on All despite the Shard advice. The first plan pointed Sun Lion at a Dig Mole in an open Den, even though no attack was needed. Guard could issue a live order during a preview. Both Home buttons could end the raid without a question. Saved comparison pictures before changing the route.
- 9:42 PM. Scout Now opens Shard, respects the visible filter and cycles through eligible Dens. A report distinguishes a stale map, incomplete read, returning king, crowded sky and open target. Widening the search takes a choice. Replayed four rivals, a depleted list, a vanished Den, a refreshed roster, the village, practice and two Paws. The report and the Shard filter survived a trip through the preview and back. Each Scout watched one rival and a manual retry refreshed the chosen report. No queue activity.
- 9:46 PM. Illustrated the crossing between two floating islands. An open sky shows the hoard and explains the snatch. A defended sky shows the pair, interception, forecast and Pulse gap. A Chief can check Howl or compare Tactics before risking their king. Send, Guard and Auto open a live review. Both Home buttons and Retreat use the same safety check. The safer option receives focus. Switching Chief, target, king or destination withdraws a conflicting choice. Auto stops when leaving. Its guard and Pounce choices still pass through the ordinary queue.
- 9:50 PM. Kept unknown outcomes in view and blocked another move until the result and reports caught up. A recovered claim, attack or return now retains its successful receipt for the journal. Confirmed a late success never triggered a resend. The four illustrated endings distinguish a retreat, a loss, an empty chest and a shard win. Checked 24 endings across six sizes, including late and pruned claims, shuffled blows, unrelated events, duplicate notices, lost connection, changing profiles and a return to Daily. The log shows only this trip’s recorded attacks. If an outbound receipt or all the attacks have already been pruned, the log says it has no local record.
- 9:54 PM. Found an offscreen burst starting from the hidden canvas, tiny instructions at a turn, a cut-off decision at 568×320, a floating refusal over a newer result and the Hunt icon selected in Daily. Moved the feedback to its own panel, fit the decision to landscape, kept the arena asleep until opened and fixed the navigation highlight. Removed the global one-tap retry for choices needing a fresh battle review. An isolated test initially left a queue timer running against fake rows. Stopped the timer’s work for the fixture as well as intercepting new orders. No external requests or signing were possible.
- 9:57 PM. On the built game, Practice to the first selectable rival took 159, 173, 256, 159 and 170 ms at 320×568, 568×320, 390×844, 768×1024 and 1340×830. The 390 phone used 4× CPU slowdown. The second page and shard counts stayed deliberately unavailable until after selection. A slow local development server reached 2.76 seconds on the small phone. The production figures measure front-end time on this host with a synthetic first page. They exclude public map latency.
- 9:59 PM. Ran the entire guide again on all five sizes. Tried a refused guard, switched accounts with a dialog open, changed the rival between Auto beats, locked the Paw, paused work, lost the reply, blocked duplicate taps, cancelled a waiting hit and confirmed a four-shard return. Keyboard only on desktop. Touch on both short orientations, the rotating phone and a tablet with a long name. Each run reached Daily with five intercepted orders, including a guard chosen by Auto. Den’s own four-size pass also completed exactly one deliberate intercepted retreat per profile. Other checks covered guest arrival, Hunt, raid practice, Dig and Forge, Comics, PNG download, and offline relaunch.
- 10:01 PM. Two nested production sweeps passed all 96 public-read and outage checks each. The final cleanup releases a listener and its failure notice at settlement. Repeated the five journeys after that change and verified no listener growth. A changed report took 23, 30, 36, 18 and 18 ms through two frames in ascending test order. No additional preview or arena drawing or report reads occurred in a 420 ms idle sample. Typechecks, all 38 suites and the build passed. Cold offline tested 108 cached files, two builds, two tabs, a failed update, recovery and removal. Compared all 115 extracted files with the build and saved 39 pictures and logs in round-nine. Local checkpoint 6da0bce. All interactive runs used isolated Chromium profiles and controlled reports. No real orders were sent. Hardware phones, other engines and real receipt latency remain unverified.

## Round ten · Star Curling

Give two Chiefs something to accomplish together. A little comet has knocked the stars out of a winter sky. Slide it across the ice, bank it off the rails and light up a constellation. Aim and shoot yourself, pass the device after a shot or hand the next throw to a friend through a compact link. A partner gets to build on your actual play. The local rink has no stake in live resources.

### The first throw

- [x] 451 Try a visit, Yarn Toss and an existing challenge on a narrow phone and desktop. Identify what currently feels shared and what a friend can actually change.
- [x] 452 Put the new rink where a fresh guest and a returning Chief can find it.
- [x] 453 Show the Chief and a furry skating partner in the scene with their own looks intact.
- [x] 454 Tell the joke and show a reachable first star before asking anyone to read instructions.
- [x] 455 Make the first action obvious without autoplay or a mandatory tutorial.
- [x] 456 Aim with a thumb or pointer and show a useful path before a throw.
- [x] 457 Offer large aim and power controls that work without a drag or a steady hand.
- [x] 458 Provide keyboard aiming, power, launch and a safe way to undo.
- [x] 459 Let the player try a shot at their own pace, including a reduced motion option.
- [x] 460 Keep the next action within easy reach in portrait, landscape and wide desktop layouts.

### Make the ice fun

- [x] 461 Build a consistent rink in game units, independent of the phone shape or frame rate.
- [x] 462 Give the comet a believable push, glide, ricochet and stop.
- [x] 463 Prevent tunneling, corner escapes, jitter and perpetual motion even on a slow device.
- [x] 464 Make the aiming preview use the same physical rules as a shot.
- [x] 465 Let players discover a skillful bank or chain that a straight throw cannot match.
- [x] 466 Design at least six distinct hand-built constellations with varied approaches.
- [x] 467 Give each rink its own visual identity and a reason to try again.
- [x] 468 Reward a clear team goal. Make a narrow miss understandable and a perfect run memorable.
- [x] 469 Let a player undo their own mistake or restart a round without losing a previous best.
- [x] 470 Verify winnable routes with a deterministic replay and a second independent check on every rink.

### A friend can change the story

- [x] 471 Give the two skaters different turns and show who has the next throw.
- [x] 472 Make pass-and-play clear, with an equally complete solo game.
- [x] 473 Let a friend continue a partly played rink from an invitation.
- [x] 474 Preview the exact contents of an invitation before copying anything.
- [x] 475 Share curated appearances and legal throws only. Keep account and room details out.
- [x] 476 Restore the starting layout and replay the turns to calculate the score.
- [x] 477 Prevent editing a partner’s earlier throws while continuing the invitation.
- [x] 478 Let a second device finish and send back a completed highlight.
- [x] 479 Give malformed, out-of-range, incomplete and future links a kind way out.
- [x] 480 Test a full round trip between isolated players. Do not publish or send anything.

### Make it feel like home

- [x] 481 Draw original rink scenery with reflections, rails, stars and visible depth.
- [x] 482 Animate the two skaters’ reactions, a trailing comet and the constellation lighting up.
- [x] 483 Use symbols, readable text and position as well as color to describe the game.
- [x] 484 Make hit, near miss and bank feel different with the existing sound controls respected.
- [x] 485 Give every partner a little personality. Celebrate a joint achievement.
- [x] 486 Offer a replay or a shareable illustrated souvenir of a finished round.
- [x] 487 Remember personal progress across visits without crediting a spectator.
- [x] 488 Preserve a guest’s progress upon the first Paw and keep different players separate.
- [x] 489 Handle offline play, damaged saves and unavailable storage without losing the game in hand.
- [x] 490 Let someone resume the rink from Explore and return from a detour without exposing a private invite.

### Play it for real

- [x] 491 Play a full solo round on a 320×568 phone with one thumb.
- [x] 492 Complete a pass-and-play round in short landscape with no sideways scrolling.
- [x] 493 Play by keyboard on desktop from entry to a clear and a replay.
- [x] 494 Rotate a high-density phone during aim and during a shot. Open a menu during flight.
- [x] 495 Check a tablet, a long name, unusual ears or wings and reduced motion.
- [x] 496 Measure first use, time to react, speed on a slower CPU, idle drawing and cleanup.
- [x] 497 Stress simultaneous presses, pause and resume, stuck inputs, bad saves and switching profile.
- [x] 498 Check visits, existing Arcade games, Explore, old challenge links and an offline upgrade.
- [x] 499 Run types, unit suites, production build and nested public-read and outage checks.
- [x] 500 Repeat, repair anything frustrating, archive the verified build, update the evidence and plan the next fifty.

## Round ten log
- 10:04 PM. Played catch on a visit, opened a postcard and tried cave challenges at 320, 390, 568 and desktop widths. A visitor could pose with someone or try to beat them. There was no way to contribute the next move to a common win.
- 10:12 PM. Made six rinks with their own landscapes, obstacles, winter partners and constellation reveals. A straight throw lights four of the six stars in Star Kite. At 24° right, power two finds the last two. The preview and flight use the same path. Checked all 4,530 throws from clear ice, 163 near misses closer than one ice unit, 19 back-to-back banks, three pickups between samples and 1,432 reachable hint decisions. Independently scored the paths. Each rink needs at least two shots and has a two-shot solution.
- 10:16 PM. Found a 155 px rink on a small phone, a cropped name, a missing bat, a board that moved under the player and a confusing “No new stars” after picking up four. Added an expand control, bringing that board to about 280 px. Kept the aim, result and pause layouts steady. Switched Briar to Painted bat. Distinguished last-turn feedback from what the new aim will do. Corrected a blurry resize by watching the drawing surface directly.
- 10:19 PM. Snowdrop and Pumpkin passed a game between two isolated browsers. The first throw lit two, the reply reached four, and Snowdrop finished the set. Checked the last turn, a miss, Undo and the winning alternative. The owner and visitor kept their independent games. Replayed both results. Tried nine bad links, disabled clipboard access and a reload. Kept all copies inside the test. Shortened the share panel to show the copy button in landscape and moved the photo controls beside the preview.
- 10:21 PM. Verified all 221 species, every appearance choice, all 755 shot encodings, profile switches during a throw and a modal, handoff on first Paw, damaged records, competing tabs and unavailable or full storage. Corrected a case where an invalid short record could beat a real clear under quota pressure. Checked the full Explore directory at three sizes, the rotating map on a fourth, guest entry and return, all 24 pinned visits, Arcade and challenge replays. The production rink is a separate 21.48 kB gzipped script. The 3.97 kB print module waits until a photo is requested.
- 10:23 PM. Completed all six rinks on a 320×568 touch profile with reduced motion. Reached 18/18, lost the first rink in four throws, undid the last miss and won with one medal. The three-medal best survived. A second player took over on a 568×320 phone. On a rotating 390×844 phone, tried two fingers, changed orientation during aim and flight, paused with More and resumed. Also played a tablet and a keyboard-only desktop clear and replay. Verified 60 layout checks across twenty sizes and decoded three 2400×1600 PNGs. Cold offline play restored a throw and opened the team photo. Both editions, a broken upgrade, two tabs and removal passed with 112 cached files.
- 10:24 PM. In the final Chromium run, Arcade click to first rink draw took 46, 155, 269, 174 and 172 ms at 320×568, 568×320, 390×844, 768×1024 and 1340×830. The double-density 390 profile used 4× CPU slowdown. Longest observed aim input to draw there was 6.1 ms. Second-flight 95th percentile drawing intervals were 18.1–18.6 ms across the four animated profiles. The reduced-motion profile used two frames. Checked zero extra rink draws over 500 ms idle, released canvases and no response to H after leaving. These are emulations on one machine.
- 10:25 PM. Both type checks, all 40 unit suites and all 100 nested production public-read and outage checks passed. Reopened the ZIP and compared all 119 files with the build. Saved 42 captures and the checks with it. The next round brings earned progress together on one page. The ferry can already suggest one return trip, but it takes several visits to see which adventures a Chief has finished.

## Round eleven · Cloud Ferry Passport

A Chief can collect lanterns, medals, ribbons and stories, yet it takes several visits to find out how far they’ve come. Make one little book they’ll want to open, fill with stamps and keep. It should work on the first visit and after months away. The book reflects existing local play. No daily penalties, live orders, public profile or second record of earned progress.

### A reason to come back

- [x] 501 Try to pick up yesterday’s adventure on the ferry and in the Nook. Look for a way to tell what’s still out there.
- [x] 502 Give the map a clear way to open the Passport on desktop and phone.
- [x] 503 Make a second entrance from the owner’s Nook. Leave guest postcards and private visits alone.
- [x] 504 Make the first page feel like an illustrated travel book belonging to this Chief.
- [x] 505 Show all six destinations and how far the Chief has come.
- [x] 506 Give a brand new guest a small goal achievable without a Paw.
- [x] 507 Give a returning Chief a specific suggestion from unfinished collections.
- [x] 508 Put a paused duel or unfinished rink ahead of a fresh outing.
- [x] 509 Vary the suggested outing on different days. Never expire an achievement or take one away for missing a day.
- [x] 510 Let a player explore freely after earning everything.

### Make the stamps mean something

- [x] 511 Count saved friendship ribbons from all 15 pals.
- [x] 512 Count the five Lantern Night invitations.
- [x] 513 Count the six Moonberry rivals beaten using their actual winning moves.
- [x] 514 Count the six Star Curling constellations from verified local throws.
- [x] 515 Count a Masquerade act only when the saved costume meets its wishes.
- [x] 516 Count earned raid practice stars. Leave the live Den and its trophies alone.
- [x] 517 Give each collection a first stamp and a different finish for completing the set.
- [x] 518 Carry over past play automatically. Keep seasonal parcels and Comics intact.
- [x] 519 Keep the next step useful for partial progress and for someone with one missing piece.
- [x] 520 Return to the right activity from every page. Avoid surprise transactions, invite tokens and stale links.

### Worth keeping

- [x] 521 Draw six original stamps with different subjects, shapes and lettering.
- [x] 522 Make the unearned designs intriguing and readable.
- [x] 523 Give earned stamps a satisfying ink impression with a replayable reaction.
- [x] 524 Make gold editions easy to recognize in grayscale.
- [x] 525 Layer the player’s Chief, chosen colors and outfit into the artwork.
- [x] 526 Give each stop a small story, observation or joke from a local.
- [x] 527 Build a high resolution keepsake for a collection in progress.
- [x] 528 Give a full set a special illustrated finish.
- [x] 529 Show the print preview before saving. Keep the image free of identifiers and activity links.
- [x] 530 Decode a real PNG. Handle failure, cancellation and repeated visits to the print shop.

### Bring it everywhere

- [x] 531 Keep all six stamp actions operable by keyboard, touch and pointer.
- [x] 532 Label the stamps, progress and goals for a screen reader.
- [x] 533 Keep focus on the chosen stop and restore it after a dialog.
- [x] 534 Honor reduced motion and sound preferences.
- [x] 535 Fit small phones, landscape, tablets, laptop windows and large monitors.
- [x] 536 Keep the book responsive at high density on a slower CPU.
- [x] 537 Keep the title and map free of the book’s drawing and scoring code until requested.
- [x] 538 Stop animation when still or covered and release resources on exit.
- [x] 539 Re-read the right book after changing Paw, including during a preview.
- [x] 540 Handle disabled storage, broken records and changes from another tab.

### Travel on it

- [x] 541 Get a first stamp through actual play from a blank profile and come back to see it.
- [x] 542 Reopen as a returning guest, follow a suggestion and see progress change.
- [x] 543 Test an incomplete set, six first stamps, a fully gilded book and nearly complete collections.
- [x] 544 Check a long Chief name, tall ears and wide wings at phone and print sizes.
- [x] 545 Try keyboard-only play from the first entrance to a game and back.
- [x] 546 Rotate mid-visit, take a detour and come back without stale overlays.
- [x] 547 Check a cold offline book, an upgrade, browser history and old visit links.
- [x] 548 Retest the map, first arrival and any affected aspect of the Nook.
- [x] 549 Run types, unit suites, a production build and nested public-read and outage checks.
- [x] 550 Fix regressions, replay the affected journeys, document the evidence and prepare the final playable build.

## Round eleven log
- 10:27 PM. A fresh guest tossed a comet, returned by ferry, gave daisies to Boulder Boar and reopened the Nook. The ferry remembered the rink. There was nowhere to see both achievements and choose a third. Repeated this on a small phone, in landscape and on desktop.
- 10:33 PM. Added the Passport to Explore, All stops, the owner’s Nook and More. The six stamp designs use ink for the first win and a crown, stars and gold for a complete collection. The book reads the original saves. It never writes a second score. A newcomer gets a gift to choose. Later suggestions favor unfinished duels and throws. Someone who finishes every set can still play. Checked all 41 single gaps, 15 ribbons, five invitations, six Cup victories, six local rinks, six qualifying performances and nine practice stars. Tested local dates across daylight saving and the date line.
- 10:36 PM. The first 320×480 ticket was cut off and a short landscape portrait measured only 35 px. Reworked the spread, enlarged the portrait, distinguished Surprise me from Today’s pick and kept all six targets in reach. Fixed a tilted ferry title on tablet and a cut-off Studio destination. Checked 28 sizes × six stamp choices and 32 sizes × seven islands. Selection leaves the map in place.
- 10:40 PM. Tested 72 badge renders, every species, split eyes, long names and wings. Decoded four art proofs. Changing private state and suggestions left the printed pixels identical. In a second tab, moved from fresh to six first stamps, near-complete and all gold. Changed the active Paw during a print, closed the preview during a save, denied storage and retried a failed image. Two 2400×1600 downloads decoded in memory and matched the proofs. The reader and print shop load separately at 11.71 and 4.84 kB gzipped.
- 10:46 PM. Caught a long freeze hidden by quick menu rendering. In four unmuted-effects guest profiles, opening the first audio context took 25 to 2,684 ms. After fixing menu taps the first gift still blocked for 2,500 to 6,991 ms in seven more trials. Short cues now play from an in-memory waveform or the same effect rendered offline. Keep an already-running sound graph for people who turn it on. The seven repeat journeys showed no live audio context opens or long tasks between the map and first ribbon. Touch feedback waits for a committed click. Muting stops delayed starts, including a stalled player that had already accepted the sound.
- 10:53 PM. A delayed clan answer could assign the previous Chief to a replacement Paw at the same slot. Bound the continuation to the original address. Nine simulated changes now stop safely. An unchanged Paw signs once, retries the identical request and receives its guest inventory. The Auto review explains that opening the map leaves Auto running and leaving Prowl stops it. Replayed each review and an intercepted journey through the first shard at 320, 568, 390, 768 and 1340 widths. Verified the stop and cancellation controls, duplicate taps, uncertain receipts, retreat and four endings. No live orders.
- 10:55 PM. After a first win, finding More was an unnecessary extra puzzle. Trips out of the book now give you a yellow Stamps ticket. Glow stays in More. At 320×568, earned all six stamps through the controls, including a two-throw rink interrupted after throw one. Returned through the ticket, More and browser history. Reloaded all six. Earned two stamps each on landscape, a rotating double-density phone at 4× CPU slowdown, tablet and keyboard-only desktop. Opening took 39, 211, 299, 195 and 57 ms respectively including transitions. Selection through two frames took 19 to 33 ms. Checked idle paint counts, canvas release, dialog focus, printable PNGs and reduced motion. Replayed guest and visitor paths, the 33 destinations and Back, profile switches, all 24 pinned visits, title, Daily and the first arrival.
- 10:56 PM. The phone and desktop sound fixtures decoded twelve effects, exercised autoplay refusals, rapid input, stalled playback, mute during rendering, reload, cache eviction and an explicitly enabled sound graph. The nine gameplay calls took at most 1.6 ms of synchronous setup normally and 9.4 ms at 4× CPU slowdown. No long tasks in those runs. Measured playback requests in muted Chromium. Physical speakers, browser autoplay differences and latency at an explicit sound or music toggle remain unverified.
- 10:58 PM. Two cold offline tests timed out at the rink when using emulated GPU rendering. A frame trace showed a 4.47 s gap even with effects off. Native graphics took 2.63 and 1.44 seconds for the two throws, including flight. Added a CPU Canvas pass to exercise software drawing without the graphics emulator translating the 2D work. Both modes now pass the full installation, broken update, recovery, two tabs and removal at the original timeouts. Upgraded from the previous archive with 112 cached files to this edition with 119. Reopened offline to see the ribbon, invitation and rink stamps alongside the unfinished Cup. The graphics emulator can still stall under load.
- 10:59 PM. At 55d8d0f the server test compares every file in an unpacked release and checks all offline digests. The ZIP matched 126 production files. It served 5,168,304 bytes as 4,201,025 compressed bytes. Played directly from that extraction at all five sizes. On the throttled phone the largest aim-to-draw time was 7.2 ms and the 95th percentile frame interval was 18.1 ms. Saved 58 captures, logs and a separate Highlights gallery. Checked its filters and original-size views at 14 sizes, tested touch and verified the packaged gallery against its 13 source images.
- 11:02 PM. Both TypeScript projects, all 42 unit suites and two nested 104-case sweeps passed. The second sweep used the committed game and covered all 26 routes on desktop and phone with public reads and again with a simulated outage. Started closing verification. The archive is Furrency-Passport.zip. An independent build gets a new offline edition by design. With the same edition ID all 126 files matched the preview and extraction byte for byte.

## Round twelve · Final release checks

The last pass verifies the game a player would actually open. Treat these as checks, not a feature count. Start the full root smoke run early. The final fifteen minutes are for release verification, recording evidence and leaving a playable build. Keep every live order synthetic. Leave the two existing local servers and untracked editor settings alone.

### Take the game out of the box

- [x] 551 Confirm the sprint branch, base commit and clean tracked worktree.
- [x] 552 Recheck both TypeScript projects against the committed tree.
- [x] 553 Rerun the complete unit suite and verify the two new suites are included.
- [x] 554 Build in a separate directory and compare it against the playable release without disrupting the preview.
- [x] 555 Check the archive for unexpected files and compare every extracted file with the build.
- [x] 556 Verify the static host serves the entry point and matching modules under real HTTP.
- [x] 557 Recheck offline digests, icon paths and scope from the unpacked build.
- [x] 558 Confirm that assets revalidate appropriately and a missing script returns a real error.
- [x] 559 Record the final ZIP size, file count and checksum.
- [x] 560 Verify the local preview URL serves the current release.

### Exercise fresh and returning players

- [x] 561 Sweep all 26 routes on desktop under the root path with anonymous public reads.
- [x] 562 Do the same in a fresh phone profile.
- [x] 563 Repeat with the public node unavailable on desktop.
- [x] 564 Repeat the outage case on a phone. Watch for a false live indicator.
- [x] 565 Confirm the final project subpath sweep from the last round ran the same game code.
- [x] 566 Verify title choices, first guest, return and continuing a saved game.
- [x] 567 Follow every ferry destination from the shortest supported phone and return.
- [x] 568 Follow every ferry destination by keyboard at desktop size.
- [x] 569 Confirm a detour pauses a timed game, and see how the player can resume it.
- [x] 570 Check the owner and visitor versions of the Nook after the return ticket change.

### Give each adventure a turn

- [x] 571 Deliver a real first gift and revisit its ribbon from the newest release.
- [x] 572 Finish the five errands and show a saved lantern in its parade.
- [x] 573 Make a picture with a second Chief and decode an exported keepsake.
- [x] 574 Win all six bakery duels on one profile and check the championship result.
- [x] 575 Reverse a decision in the nine-day Dig & Forge rehearsal.
- [x] 576 Verify a split-eye look and a saved portrait or character sheet.
- [x] 577 Take a tailored outfit through the theatre and inspect the cast album.
- [x] 578 Exchange a Star Curling invitation between two isolated Chiefs.
- [x] 579 Verify a rotating, throttled rink from the release files and record the aim and flight timings.
- [x] 580 Inspect a six-stamp Passport from normal play and verify that real progress survives a reload.

### Trust the right report

- [x] 581 Verify a delayed clan reply cannot affect a replacement Paw.
- [x] 582 Confirm a normal synthetic retry uses one signature and preserves guest progress.
- [x] 583 Check the first arrival, wait and handoff with intercepted actions on phone and desktop.
- [x] 584 Verify the new Auto explanation and its safe default in the smallest Prowl review.
- [x] 585 Confirm a changed opponent stops Auto and old controls cannot cancel a newer move.
- [x] 586 Check the pause, unknown-receipt and retry paths against the recorded order counts.
- [x] 587 Check four possible endings and the scope of an individual Chief’s log.
- [x] 588 Verify the payout display follows the correct Chief, day and Kin.
- [x] 589 Confirm the public read sweep shows the game’s own vocabulary.
- [x] 590 Record which checks used live public data and which used synthetic fixtures.

### Leave a playable release

- [x] 591 Verify forward migration from the previous archive and that saved stamps appear while offline.
- [x] 592 Check recovery after a broken download, waiting updates with two tabs and removal.
- [x] 593 Review first-action timings in default and slowed settings. Record the distinction between playback request and audibility.
- [x] 594 Check the cold CPU Canvas and native graphics evidence and report any unresolved performance risk.
- [x] 595 Check the highlights gallery’s desktop and phone views, image references and sample captions.
- [x] 596 Put the final game, highlights, logs and repeatable QA commands within easy reach.
- [x] 597 Preserve the earlier archives alongside the final game.
- [x] 598 Verify no temporary profiles, local account data or editor settings entered the branch or game archive.
- [x] 599 Save the evidence on the local branch and run the full diff and status checks.
- [x] 600 Record remaining physical-device and network limitations for handoff.

## Final verification log
- 11:02–11:08 PM. Checked the local branch against 98b8037. Replayed the title as a new guest, returning Chief and visitor. Followed all 33 destinations and Back at 320×568, 568×320 and 1280×780. Checked four more trips on a rotating 390×844 phone. A map detour kept the Dig & Forge decision and paused Shard Rush. Played five hand deliveries and the lantern parade, exchanged Double Take photos, won six duels on the smallest phone, rewound the rehearsal and checked four 1920×2400 character sheets. Finished six shows and printed the album. Two Chiefs passed the comet back and forth. Nine bad invitations left the original saves intact.
- 11:03–11:10 PM. The first arrival used a fictional clan. Five Prowl profiles each intercepted exactly five orders, including the delayed receipt and cancellation exercises. Rechecked the explanation of Auto on a short review. Used the recorded four endings at six sizes and two-Chief Daily checks to trace the log and payout to the correct Chief, day and Kin. The signup suite stopped a late reply to a different Paw and retried a matching Paw with one signature. Only anonymous public reads reached the live test world. No live signup, raid or payout was attempted in this sprint.
- 11:08–11:12 PM. Firefox reported a resize loop at the rink. At cd84dc6 the rink waits for the next frame to redraw at the new size. Checked 60 viewport states, five playable sizes, pass and play, invites and highlights. Another cold start in WebKit stopped before the map appeared. At 6ed9b46 a rejected canvas pattern leaves the solid shadow in place. Forced that error at four sizes and repeated the map tour without an uncaught error. Other canvas exceptions still surface.
- 11:12–11:15 PM. Verified the final game in Firefox at 1360×820 and 320×568. Earned all six stamps, inspected both print previews and reloaded. No console errors or layout warnings. In macOS WebKit at 390×844, 1340×830, 568×320 and 320×568, chose each stamp, offered daisies, decoded a 2400×1600 PNG and reloaded with the ribbon. The offscreen panel suspended normal animation. A separate run with simulated foreground visibility and manually stepped frames finished two throws, won three medals and restored both stamps at all four sizes. These WebKit checks cover behavior only.
- 11:12–11:15 PM. Both TypeScript projects and all 42 suites passed on the committed game, including Passport and signup. The final Furrency.zip is 4,234,606 bytes. SHA-256 `b938857dee38adecfcc99cca5b639ea4df83073988ccc73d333fe95bc0dd33b9`. All 126 files matched the extracted game, running preview and independent build using the same offline edition. Verified 119 offline digests, icons, scope, MIME types, revalidation, missing scripts and compression. Served 5,168,471 bytes as 4,201,071 compressed bytes. Played from the extraction at five sizes. On a 390×844 double-density viewport at 4× CPU slowdown, the largest sampled aim-to-draw time was 6.1 ms and the 95th percentile frame interval was 17.6 ms.
- 11:15 PM. Both CPU Canvas and native graphics passed offline upgrades from the 112-file edition to 119 game files. Native graphics used the final ZIP. The ribbon, lantern and rink stamps appeared while disconnected. Checked a broken download, repair, two open tabs, activation and removal. The graphics emulator still sometimes stalls. The nine muted effect calls took at most 1.6 ms of setup normally and 9.4 ms at 4× CPU slowdown in the earlier runs. Audio request timing cannot tell us when a player hears a cue. Physical phones, audible output and explicit music startup still need device testing.
- 11:16 PM. Root and project-path sweeps each passed 104 cases after the Firefox fix. The final game at 6ed9b46 then passed all 104 project-path cases in four groups. Each group covered 26 routes. Desktop and phone showed public data when the node was available, dropped the live sign during an outage and kept the game’s own vocabulary. The tests blocked 19 third-party clan files. The phone checks used browser viewports and emulated input.
- 11:17 PM. Checked the gallery and all 13 images against the packaged copy. Saved the final ZIP, earlier builds, gallery, checksums, commands, logs, Firefox and WebKit captures together. START-HERE.md links to the game and the evidence in final-checks. The local preview serves the exact build at http://127.0.0.1:5298/. No browser profiles, local account data or editor files entered the branch or ZIP. The only untracked directory remains .idea/. The 600 checked items include engineering work and tests across eleven rounds plus this closing set of 50 checks. Main stays at 98b8037.
