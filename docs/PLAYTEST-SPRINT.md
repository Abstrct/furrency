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

- [ ] 51 Build a playable Lantern Night route accessible from the Nook and the Arcade.
- [ ] 52 Illustrate a floating village with a bakery, flower cart, post office, mine and parade square.
- [ ] 53 Make the Chief and current pal recognizable on the village map.
- [ ] 54 Let the player move between lanterns by tap, arrow keys or a labeled itinerary.
- [ ] 55 Give Ferret a strong opening gag that explains the missing invitations in a few seconds.
- [ ] 56 Present the first playable choice immediately and let impatient players skip dialogue.
- [ ] 57 Let the player pick the next stop without a forced order or a daily lock.
- [ ] 58 Light a lantern in the actual scene after each completed errand.
- [ ] 59 Change the village sky and windows as dusk turns to night.
- [ ] 60 Keep the art legible at 320 pixels wide, in short landscape and with motion reduced.

### Five invitations

- [ ] 61 Catch the missing letter at the first stop on Ferret’s mail route.
- [ ] 62 Deliver food for the parade by stacking a small snack in Lunch.
- [ ] 63 Help Mole uncover a lost paper lantern without needing a perfect cave score.
- [ ] 64 Take Boar’s invitation to the shop by finishing one bouquet.
- [ ] 65 Recover the sparkling seal by catching a handful of gems with Comet Fox.
- [ ] 66 Show the errand and its progress unobtrusively inside each participating game.
- [ ] 67 Offer an obvious path back to the village after each success.
- [ ] 68 Let a player stay in the current game to finish a great run.
- [ ] 69 Give each invited friend a new line and a memorable entrance.
- [ ] 70 Let a player who finds a timed game difficult finish the errand through a quiet alternative.

### Make the parade yours

- [ ] 71 Pick a lantern shape with a silhouette that works at thumbnail size.
- [ ] 72 Choose a color and a hand-drawn emblem.
- [ ] 73 Preview the design glowing over the village.
- [ ] 74 Give the favorite pal a role in the closing scene.
- [ ] 75 Bring five guests to the square in a staged procession.
- [ ] 76 Reveal what Ferret really did with the missing invitations.
- [ ] 77 Offer a still celebration with the complete story for reduced motion.
- [ ] 78 Save a commemorative picture of the Chief, pal and lantern.
- [ ] 79 Let the player revisit their finished festival or replay the scenes.
- [ ] 80 Make the finished lantern appear naturally in the player's own room without consuming a decor slot.

### From village to live pack

- [ ] 81 Add a voluntary practice detour hosted by the parade marshals.
- [ ] 82 Remember earned stars between visits to the three rehearsals.
- [ ] 83 Make the next missing star’s condition easy to find.
- [ ] 84 Give a losing rehearsal a concrete recovery move that is legal for that encounter.
- [ ] 85 Tell a new scout which of their Kin can actually reach the rival king.
- [ ] 86 Surface the effect of sending the king away from home in the scout report.
- [ ] 87 Keep the route back to a selected rival after comparing Kin.
- [ ] 88 Explain a waiting live action in the language of the current place.
- [ ] 89 Keep stale or offline scouting observations visually distinct from current ones.
- [ ] 90 Return a new player to the village from a live place without any implied live action.

### Protect the whole adventure

- [ ] 91 Scope the story to the active guest or Paw and carry it through the first confirmed handoff.
- [ ] 92 Merge simultaneous progress and recover safely from interrupted saves.
- [ ] 93 Keep solo play independent from orders, account identifiers and server rewards.
- [ ] 94 Verify that a visitor’s postcard cannot award or reset the host’s story.
- [ ] 95 Cold-start the village and each errand offline after opt-in installation.
- [ ] 96 Test a complete festival on a fresh desktop and touch profile, including a reload.
- [ ] 97 Replay a partial festival after a viewport change and an interrupted mini-game.
- [ ] 98 Check screen-reader labels, focus return, keyboard-only play and reduced motion.
- [ ] 99 Measure frame rate, first interaction, asset bytes and any new browser warnings.
- [ ] 100 Review final captures, run the combined suite, package a separate build and refill the list.

## Round two log
