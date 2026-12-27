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

- [ ] 101 Test the title after a guest has only designed a Chief, collected a ribbon or played an errand. Find which progress the game overlooks.
- [ ] 102 Recognize returning solo guests without making them decide about a Paw again.
- [ ] 103 Offer a direct way to resume a half-lit village and show which friends remain.
- [ ] 104 Give a new visitor a clear route into their own room after playing with a friend.
- [ ] 105 Make the first playable choice and the purpose of a Paw clear at a glance.
- [ ] 106 Let a returning guest deliberately switch to the live path without losing their place.
- [ ] 107 Check title controls on narrow screens with sound, help and fullscreen available.
- [ ] 108 Ensure any welcome back text belongs to the current profile after switching.
- [ ] 109 Add an offline-friendly explanation of what can be played while the link is down.
- [ ] 110 Make a failed or expired deep link lead to a useful place with one tap.

### Two Chiefs, one photo

- [ ] 111 Open a shared portrait from a valid visit with the host and the local Chief immediately recognizable.
- [ ] 112 Compose a wide illustration with room for tall hats, horns, tails and wings.
- [ ] 113 Give both Chiefs a way to high-paw or strike a pose together.
- [ ] 114 Add an expressive reaction from the host to each shared pose.
- [ ] 115 Include both favorite pals and make identical companions easy to tell apart.
- [ ] 116 Let the photographer choose a backdrop from at least three distinct places in the game.
- [ ] 117 Offer a short curated caption, including an option to omit all lettering.
- [ ] 118 Swap sides to let the other Chief take the lead.
- [ ] 119 Make a single playful surprise button choose a coherent new scene without changing either saved look.
- [ ] 120 Save the photo at print-friendly resolution even on a small phone.

### A reply worth opening

- [ ] 121 Make a friend’s original visit easy to return to after posing together.
- [ ] 122 Create a pose invitation as a link that works with a fresh guest profile.
- [ ] 123 Preview exactly what another player will receive before copying a link.
- [ ] 124 Show which parts of the snapshot are shared and which stay on this device.
- [ ] 125 Give each response a tiny piece of character dialogue.
- [ ] 126 Let a reply carry the sender's curated pose choices without carrying a history of previous visitors.
- [ ] 127 Make a pinned visit’s portrait session one tap away on the shelf.
- [ ] 128 Show an empty shelf with a useful first action and a sample that cannot be mistaken for a real player.
- [ ] 129 Keep older postcard and cave challenge links playable.
- [ ] 130 Provide a useful manual copy path when clipboard access is unavailable.

### The first live outing

- [ ] 131 Play the route from a new guest through practice, clan selection and the first Den with a disposable profile or synthetic responses.
- [ ] 132 Identify moments when a player cannot tell whether their Paw or the world is still waiting.
- [ ] 133 Make an interrupted clan join understandable on returning to the game.
- [ ] 134 Explain the first useful Den action in the current Kin’s voice.
- [ ] 135 Tell players when the next action depends on a beat, a queue or their own decision.
- [ ] 136 Put an appropriate solo activity within reach during a long wait.
- [ ] 137 Return to the same Den after the detour and read the current state again.
- [ ] 138 Show a first-time raider how to inspect the cost of a choice before committing.
- [ ] 139 Give a confirmed empty raid a different ending from an unfinished or failed raid.
- [ ] 140 Make the next safe choice clear after a confirmed win or a retreat.

### Evidence for the next player

- [ ] 141 Round-trip the visit and reply through two separate disposable browser profiles.
- [ ] 142 Reject invalid, overlong or noncanonical photo options without applying partial state.
- [ ] 143 Check exported pixels and dimensions with both matching and contrasting Chiefs.
- [ ] 144 Test the photo booth in small portrait and landscape, including a rotation while editing.
- [ ] 145 Complete the visit by keyboard with visible focus and reduced motion.
- [ ] 146 Test the guest transition when saved storage is unavailable or fills up.
- [ ] 147 Cold-start the shared visit offline and confirm it needs no remote assets.
- [ ] 148 Measure opening the booth, repeated changes and the cost of saving a picture.
- [ ] 149 Replay the public read-only and outage browser checks and all local tests.
- [ ] 150 Review the strongest and weakest captures, fix the biggest remaining problem, package and refill.

## Round three log
