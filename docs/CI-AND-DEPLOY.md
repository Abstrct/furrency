# CI and deploy: GitHub Actions → GitHub Pages

How Furrency is checked and shipped. There are two workflows in `.github/workflows/`, no secrets,
and no server of our own. The site is static files on GitHub Pages. The page talks to the chain,
GRASS and each clan directly, with no relay.

| Workflow | File | Runs on | Does |
|---|---|---|---|
| **CI** | `ci.yml` | every PR, push to `main`, manual | Typecheck, tests, two builds, then the smoke test |
| **Deploy to GitHub Pages** | `pages.yml` | push to `main`, manual | Typecheck, tests, build with the Pages address, publish `dist/` |

The two run on their own: **the deploy doesn't wait for CI**. It repeats typecheck and tests, so a
red unit test still blocks the release. A failing smoke job does **not**, because smoke depends on
the public testnet being up.

```
push to main ──┬─► CI ── check ──► smoke   (every place in headless Chrome vs. live testnet, and with it down)
               │
               └─► Pages ── build (typecheck, test, vite build) ──► deploy-pages
```

---

## 1. Toolchain (the same in every job)

```yaml
- uses: actions/checkout@v7
- uses: pnpm/action-setup@v6        # pnpm version comes from package.json "packageManager" (pnpm@9.15.9)
- uses: actions/setup-node@v7
  with: { node-version: 24, cache: pnpm }
- run: pnpm install --frozen-lockfile
```

- Node 24, pnpm pinned through `packageManager`, and a lockfile-exact install.
- Runtime dependencies are only the noble/scure crypto libraries. The game is a 2D canvas with no
  engine.
- Everything runs on `ubuntu-latest`. There's no Docker in CI.

## 2. What `pnpm build` is

```
tsc --noEmit  &&  vite build
```

- **One page, hash routes.** Every place in the game (`#/den`, `#/hunt`, `#/prowl`…) is the same
  `index.html`, so there's nothing to prerender.
- **Relative build.** `vite.config.ts` sets `base: './'`, so the same `dist/` works at a domain's root
  and under a project path (`/furrency/`). The manifest, icons and worker URLs are relative too.
- **`site.plugin.mjs`** fills in `%SITE_URL%` in `index.html`: canonical, Open Graph, Twitter card
  and JSON-LD. It also writes:
  - `robots.txt`: everything allowed, plus the sitemap.
  - `sitemap.xml`
  - `404.html`: a small LOST page that sends any stray path home. Pages serves it for paths it
    doesn't have.
- **`SITE_URL` (or `VITE_SITE_URL`) must be the whole public address**, path included
  (`https://<owner>.github.io/furrency`). Social scrapers need absolute image URLs. Without it, the
  build still works, but it drops canonical and `og:url` and leaves image paths relative.

### Build-time settings

These are baked into the bundle. They can't be changed at runtime without a rebuild. An unset or
empty value means the default.

| Variable | Default | Purpose |
|---|---|---|
| `SITE_URL` / `VITE_SITE_URL` | none (relative tags); on Pages, the Pages address | Canonical, OG/Twitter, sitemap, 404 home |
| `VITE_LCD_URL` | `https://public.testnet.structs.network` | Chain REST |
| `VITE_RPC_WS_URL` | `wss://public.testnet.structs.network:26657/websocket` | Live blocks |
| `VITE_RPC_URL` | the `VITE_RPC_WS_URL` host over https | Reads pinned to one block (`abci_query`): spend planning and proving a dropped tx |
| `VITE_GRASS_URL` | `wss://beta.playstructs.com:1443` | Clan event stream (`off` disables it) |
| `VITE_DEFAULT_GUILD` | `0-5` | The clan whose infrastructure backs the client by default |
| `VITE_GUILD_DATA` | on | `off` stops reading the clan Guild API (chain only) |
| `VITE_RELAY_URL` | unset (direct) | Opt-in relay. Not used on Pages, which can't run one. |

---

## 3. CI workflow (`ci.yml`)

```yaml
on: { push: { branches: [main] }, pull_request: {}, workflow_dispatch: {} }
permissions: { contents: read }
concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }   # a new push cancels the old run
```

### `check` (15 min): the gate smoke waits for

| Step | What |
|---|---|
| `pnpm typecheck` | `tsc` for the app, then for the app plus `tests/` (`tsconfig.tests.json`) |
| `pnpm test` | Ten `tsx` suites in plain Node |
| `pnpm build` | Root build. Asserts `404.html`, `robots.txt` and `og.png` are in `dist/` |
| Build under a project path | `SITE_URL=https://example.github.io/furrency pnpm build`, then asserts absolute `og:image` and sitemap URLs and no leftover `%SITE_URL%` |

| Suite | Checks |
|---|---|
| `tests/pow.test.ts` | structsd v0.24.0's own wire proofs, limits, timed targets, openings and raid ranges; the 40-byte hasher against `@noble/hashes` across the nonce's seams; every kin's target against the plain definition; the GPU kernel's CPU mirror; the chain's job and credit JSON |
| `tests/wallet.test.ts` | Re-encodes real signed testnet transactions (`tests/fixtures/signed-txs.json`, including v0.22.0 vault sends and vault-first reactor legs with `timeout_height`) byte for byte, verifies their signatures over our SignDoc, derives addresses, checks the clan sign-in message, 256-bit Coin amounts. Nothing is broadcast. |
| `tests/funds.test.ts` | Spending from the vault against an in-memory chain: only the shortfall is gathered (in the same tx, ahead of the spend), foreign addresses never count, rights are checked, pulls go vault first, and every read for one spend is pinned to one height (over the RPC's `abci_query`), and an answer for another block is refused |
| `tests/queue.test.ts` | A tx the chain has no record of: pending until its `timeout_height` passes, then dropped only with its account sequence unmoved (a game move goes again, an alpha move never on its own), and never re-sent when the sequence moved or nothing can prove it; unknown fates are re-checked 10→600 blocks and never pruned, cleared or retried; unreadable records are quarantined; deeds from an earlier ledger are never signed |
| `tests/war.test.ts` | A blow read back from an `EventAttack`: every shot in order, counters, answers and bursts kept on the row that fells the mark, recoil, and the attacker's fall told last |
| `tests/clan.test.ts` | A clan's snapshot meta, judged as the reference client's `validateReadSnapshot` judges it (structs-webapp `33b1d619`: chain, contract and cache epoch, protocol, inventory authority, readiness, model list, consistent heights, not past our tip). Each case's verdict was taken from the reference run on the same meta. Includes a real readiness row read from a live v0.24.0 guild stack. An older server is judged by lag alone |
| `tests/words.test.ts` | Live struct-type numbers override the bundle (names kept). Every struct type has its own fur name, chain refusals become short signs (never sentences), "guild" never shows, time and pace words |
| `tests/den-layout.test.ts` | Slot placement and spacing across desktop and phone layouts |
| `tests/site.test.ts` | Share tags, install metadata, game identity, robots, sitemap and 404 with and without a project path |
| `tests/rush.test.ts` | Lane limits, scoring, timing, streaks, thorns and consistent results at different frame rates |

### `smoke` (30 min, after `check`): end-to-end against the live testnet

```yaml
env: { CI: true }
- run: sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0   # let Chrome's sandbox start on Ubuntu 24.04
- run: pnpm smoke                       # SMOKE_SHOTS=smoke-shots
- run: pnpm smoke                       # SMOKE_QUICK=1, SITE_URL=https://example.github.io/furrency
- uses: actions/upload-artifact@v7      # if: always() → smoke-shots, 7 days
```

`scripts/smoke.mjs` builds into its own temp directory and serves it the way a static host would.
The CDP driver in `qa/lib/cdp.mjs` opens 26 routes in headless Chrome. It tests the title, Cloud Ferry, Passport, Chief, Midnight Masquerade, Sticker Studio, raid practice, Dig & Forge rehearsal,
Nook, Double Take, Moonberry Cup, Lantern Night, Comics, Arcade and its six games, Hunt, Den, Prowl, Glow, Kin and Glyphs at desktop and phone sizes,
first against the live testnet and again with the testnet unresolvable.
The full run covers 104 cases. The quick run covers the 26 live desktop cases.
Canvas checks sample actual painted colors, and the arcade cover sheet must decode.

For deeper checks, run the following commands against a local build or dev server. The title, arrival, pair art,
comic and storage fixtures use the dev server to load synthetic state. The arrival check replaces the Paw
and queue in each disposable tab and fails if an order is attempted. Use a production preview on port 5298
for timings. Set `CUP_SHOTS`, `PAIR_SHOTS`, `GATE_SHOTS`, `ARRIVAL_SHOTS`, `SHIFT_SHOTS` or `REHEARSAL_SHOTS` to an existing directory to save captures.
The four raid fixtures run on the dev server. Hunt rotates through eligible rivals. First Prowl plays the trip
from a guest through the first shard and back to Daily with locked, interrupted and changed reports.
Raid Home checks the retreat prompts and Raid Ending checks all four outcomes and a scoped journal.
They use isolated profiles, local reports, intercepted orders and synthetic receipts. Set `HUNT_SHOTS`,
`PROWL_SHOTS`, `RAID_HOME_SHOTS` or `RAID_SHOTS` to a directory to save the relevant screens.
The Daily check uses the dev server with synthetic Chiefs, trapped orders and a controlled clock.
The rehearsal runs against a production preview and verifies all nine steps, both choices on the outing,
the storage boundary, touch rotation and a keyboard run. Both scripts block outside requests.
The ferry checks cover guest entry and return, all 33 destinations, keyboard and touch controls,
the mid-game overlay, idle drawing, profile changes and unavailable storage. The save fixtures need
the dev server. Use `FERRY_SHOTS`, `FERRY_ENTRY_SHOTS` or `FERRY_SAVE_SHOTS` for captures.
Run `FERRY_SIZES=1 node qa/ferry.mjs http://127.0.0.1:5298/` to check all seven island selections at 32 sizes.
The Passport tour earns six stamps through play on a small phone, checks the book after a reload,
uses a keyboard on desktop and tests a rotating, throttled phone. Set `PASSPORT_SIZES=1` to check
each stop at 28 sizes. Use `PASSPORT_SHOTS` to save the tour or the two-tab save fixtures.
The art, profile and sound checks use the dev server. The sound check uses muted Chrome and a
silent output for the live graph. It leaves the computer’s audio settings alone.
The studio tests cover both eye colors, custom markings, comparison, keyboard controls, recoverable saves,
legacy visits, mirrored photo poses and downloaded character sheets. The art, visit and recovery fixtures
use the dev server. Use `COLOR_SHOTS`, `CHIEF_SHEET_SHOTS`, `TRUE_ART_SHOTS` or `TRUE_VISIT_SHOTS`
for captures. Set `COLOR_SIZES=1` with the 320 profile to survey 20 viewports.
The Masquerade playtest goes from a guest portrait through all six shows, two kinds of print and an encore.
It measures input to two frames on five viewports, including a throttled phone that rotates mid-show.
Set `MASQUE_SHOTS` to save pictures. The art and storage checks use local Vite modules and synthetic profiles.
Star Curling covers a keyboard clear, touch, two players on one device, a rotating phone, all six rinks,
a replay and a decoded victory print. Set `CURL_SHOTS` to save pictures and `CURL_SIZES=1` to test
twenty viewports during play. The other three fixtures use the dev server. The link check hands
a rink back and forth between isolated Chiefs and intercepts clipboard writes. The saves check covers
guest adoption, profile switches and failed storage. The art check measures painting under CPU throttling.
The full Cup playtest wins all six duels using real inputs in disposable profiles. It checks a champion PNG,
replay scrubbing, the response to a challenge and an exact tie. Use `CUP_WIDTH` to isolate 320, 568, 390 or 1440.
The offline harness creates its own local server and
exercises interrupted installation, updates and removal. Give it two builds to check a real upgrade.
Set `OFFLINE_GPU=1` to use native graphics for a second run alongside CPU Canvas rendering.
To check a release archive, unpack it into a fresh directory. Pass that directory to
`node qa/release.mjs` in place of `dist`. The check starts the container’s static server on a free
loopback port with the relay off. It compares the responses with each original file, verifies the
worker’s offline digests and checks MIME types, caching, install icons and compression. Add
`--play` to earn stamps through the served game and skate on a rotating phone profile.

```bash
node qa/gate.mjs http://127.0.0.1:5193/
node qa/arrival.mjs http://127.0.0.1:5193/
node qa/first-hunt.mjs http://127.0.0.1:5193/
node qa/first-prowl.mjs http://127.0.0.1:5193/
node qa/raid-home.mjs http://127.0.0.1:5193/
node qa/raid-ending.mjs http://127.0.0.1:5193/
node qa/shift.mjs http://127.0.0.1:5193/
node qa/rehearsal.mjs http://127.0.0.1:5298/
node qa/ferry.mjs http://127.0.0.1:5298/
node --import tsx qa/ferry-entry.mjs http://127.0.0.1:5298/
node qa/ferry-saves.mjs http://127.0.0.1:5193/
PASSPORT_SIZES=1 node qa/passport.mjs http://127.0.0.1:5298/
node qa/passport-saves.mjs http://127.0.0.1:5193/
node qa/passport-art.mjs http://127.0.0.1:5193/
node qa/taps.mjs http://127.0.0.1:5193/
node qa/colors.mjs http://127.0.0.1:5298/
COLOR_SIZES=1 node qa/colors.mjs http://127.0.0.1:5298/ 320
node --import tsx qa/chief-sheet.mjs http://127.0.0.1:5298/
node qa/color-recovery.mjs http://127.0.0.1:5193/
node qa/true-art.mjs http://127.0.0.1:5193/
node --import tsx qa/true-visits.mjs http://127.0.0.1:5193/
node --import tsx qa/masquerade.mjs http://127.0.0.1:5298/
MASQUE_SIZES=1 node --import tsx qa/masquerade.mjs http://127.0.0.1:5298/ 320
MASQUE_ENCORE=1 node --import tsx qa/masquerade.mjs http://127.0.0.1:5298/ 320
node --import tsx qa/masque-saves.mjs http://127.0.0.1:5193/
node qa/masque-art.mjs http://127.0.0.1:5193/
node qa/pair-art.mjs http://127.0.0.1:5193/
node --import tsx qa/pairs.mjs http://127.0.0.1:5298/
node --import tsx qa/cup-shelf.mjs http://127.0.0.1:5193/
node --import tsx qa/cup.mjs http://127.0.0.1:5298/
node qa/nook.mjs http://127.0.0.1:5193/
node --import tsx qa/lantern.mjs http://127.0.0.1:5193/
node --import tsx qa/lantern-session.mjs http://127.0.0.1:5298/
node --import tsx qa/errands.mjs http://127.0.0.1:5193/
node qa/practice.mjs http://127.0.0.1:5193/
node qa/curling.mjs http://127.0.0.1:5298/
node qa/curling-art.mjs http://127.0.0.1:5193/
node --import tsx qa/curling-saves.mjs http://127.0.0.1:5193/
node --import tsx qa/curling-links.mjs http://127.0.0.1:5193/
node --import tsx qa/arcade.mjs http://127.0.0.1:5193/
node --import tsx qa/visits.mjs http://127.0.0.1:5193/
node qa/bouquet.mjs http://127.0.0.1:5193/
node --import tsx qa/flight-rush.mjs http://127.0.0.1:5193/
node qa/book.mjs http://127.0.0.1:5193/
node qa/storage.mjs http://127.0.0.1:5193/
node qa/offline.mjs dist
node qa/release.mjs dist --play
```

A check fails on:

- an uncaught exception, a `console.error` or a resource error from the site itself,
- a place that never mounts, or a boot screen that never lifts,
- anything running past the right edge,
- a blank stage canvas,
- missing beat, den count, sun data or LIVE sign while connected,
- claiming LIVE while offline,
- showing the network name in game copy,
- a join button or the arcade start button failing to open its destination.

Some errors belong to someone else and don't fail a check:

- the testnet's own errors (that outage is what's under test),
- a clan host refusing this origin its `guild.json` (CORS).

Each clan's `guild.json` is blocked during the run so a rate-limited host isn't hammered.

The second run serves the site under `/furrency/`, and **any request outside that path 404s and fails
the check**. That catches root-absolute URLs.

It depends on the public testnet, so it can go red when the testnet is down. That's why it doesn't
block the deploy. Without Chrome or Node 22+ it skips, and with `CI` set a skip counts as a failure.
Screenshots of every check are kept under **Artifacts → smoke-shots**.

To test a slow first visit without the live service, start the game locally and run
`node qa/hunt-loading.mjs http://127.0.0.1:5193/`. It holds the last page and shard
totals back, searches the partial map, releases the remaining data and reloads offline.
The test checks that only the complete roster was saved.

---

## 4. Deploy workflow (`pages.yml`)

```yaml
on: { push: { branches: [main] }, workflow_dispatch: {} }
permissions: { contents: read, pages: write, id-token: write }   # id-token: OIDC for deploy-pages
concurrency: { group: pages, cancel-in-progress: false }         # queue, never cancel a publish mid-way
```

**`build` job:**

1. Install the toolchain.
2. `actions/configure-pages@v6` reads the Pages address: the custom domain, or
   `https://<owner>.github.io/<repo>`.
3. `pnpm typecheck && pnpm test`.
4. `pnpm build`, with:

   ```yaml
   SITE_URL: ${{ vars.VITE_SITE_URL || steps.pages.outputs.base_url }}
   VITE_LCD_URL / VITE_RPC_WS_URL / VITE_GRASS_URL / VITE_DEFAULT_GUILD / VITE_GUILD_DATA: ${{ vars.* }}
   ```

   Unset variables become empty strings, and the code falls back to the public-testnet defaults.
5. `actions/upload-pages-artifact@v5` with `path: dist`.

**`deploy` job:** `actions/deploy-pages@v5` into the `github-pages` environment. The run page links
to the live URL.

### One-time repository setup

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.** Not "Deploy from a branch".
2. Optional custom domain: **Settings → Pages → Custom domain**. Add DNS for it (`CNAME` to
   `<owner>.github.io`, or the apex A/AAAA records) and enable **Enforce HTTPS**. With Actions
   deploys the domain lives in the Pages settings, and no `CNAME` file is needed.
3. Optional variables: **Settings → Secrets and variables → Actions → Variables**, for any of the
   settings above. Use them to point a fork at a devnet or another clan, or to force `VITE_SITE_URL`.
4. No secrets are needed. The deploy authenticates with the workflow's OIDC token.

A fork with no custom domain deploys to `https://<owner>.github.io/<repo>/`. The share card, sitemap
and 404 follow the address automatically, and CI has already proven that layout works.

### Joining a clan from Pages

Pages has no relay, so clan sign-up and sign-in go **straight from the browser** to each clan's Guild
API.

- That works when the clan answers this origin with CORS and lets its session cookie travel
  cross-site.
- A clan that doesn't still shows up in the game from the chain and GRASS, but its private Guild API
  reads (roster, sign-in) stay closed.
- To route those reads through a relay, host the container instead (§5) with `VITE_RELAY_URL=/` and
  `RELAY=1`.

---

## 5. The other way to ship: the container

```bash
docker build -t furrency --build-arg VITE_SITE_URL=https://play.example.org .
docker run --rm -p 8080:8080 furrency
```

- A two-stage `Dockerfile`: `node:24-slim` runs `pnpm build`, then `node:24-alpine` runs `serve.mjs`
  as user `node`.
- Every setting above is a `--build-arg`, because they're baked in at build time.
- `serve.mjs` serves `dist/`. With `-e RELAY=1` it also mounts the relay at `/__relay/` (pair it with
  `--build-arg VITE_RELAY_URL=/`).
- Locally: `pnpm build && pnpm start`, which listens on `http://localhost:8080`.

CI doesn't build or push the image.

---

## 6. What isn't in CI

| Thing | Where it runs | Why |
|---|---|---|
| Share card and icons (`public/og.png`, `icon-*.png`, `favicon-32.png`) | Locally: `node scripts/brand/render.mjs http://localhost:5193` with `pnpm dev` running; results are committed | Drawn by the game's own ink in a real browser |
| Playtest lab and the ten playtesters (`qa/lab.mjs`, `qa/PLAYTEST.md`) | Locally, against a private devnet | Needs a `structsd` binary, and it signs real transactions |
| Devnet end-to-end (join, call, dig, forge, prowl) | Locally | Needs a private chain |

### v0.24.0 on a local chain

Played through the den itself on a single-node chain built from structsd `0cc3a0b` (v0.24.0), with one-minute days, 20 M work a step and three forges to an alpha:

| Deed | What the chain shows |
|---|---|
| CALL a mole and a badger | Built from proofs over the chain's own challenge, found on the GPU. The badger's landed in block 448, the first its gate allowed |
| WAKE the mole from the banner | Step 1/3 credited, the mole asleep again and DONE TODAY |
| Prowlers arrive mid-dig | The proof is found and kept, held as UNDER PROWL. After a page reload and the prowlers leaving, that same proof is credited with no new hashing |
| Three days' digs, then three forges | A shard on the third dig, 1 α in the vault on the third forge. The last steps were found by CPU workers |
| A missed day | The run starts over at 0/3 |
| SNATCH, their king asleep | Taken in block 295, the first its gate allowed (range 25) |
| A proof sent 60 blocks early | Refused (`not_open`). The job is read again from a later block and the same proof lands at its gate |
| SEND from a vault the chain knows no owner for | `fromOwnerId` provisions it in the same tx |

### The v0.22.0 money paths, on a local chain

The vault, gathering and expiry paths were checked end to end on a single-node chain built from structsd `96cea3a` (v0.22.0), with the `furrency-devnet` preview signing through the real paw and deed queue. A plain `staking delegate` creates the test chief and leaves its stake at the primary address, and faucet alpha stays there too: exactly the retained alpha and retained stake the public testnet no longer has.

| Deed | What the chain shows |
|---|---|
| FEED 3 α, empty vault | One tx: `MsgPlayerSend` 3 α primary → vault, then `MsgReactorInfuse` `ownerId`. The vault is provisioned in the tx, primary 40 → 37 α, vault stake 3 α, `timeout_height` = signed height + 60 |
| SEND 1 α to a chief, 0.4 α in the vault | Gathers exactly 0.6 α, then `MsgVaultSend`. The recipient's vault gains 1 α |
| SEND 0.5 α to an address | Gathers 0.5 α, then `MsgPlayerSend` from the vault. The address gains 0.5 α |
| PULL 4 α (vault 3, primary 10) | One tx, two legs: vault 3 α by `ownerId`, then primary 1 α by `delegator_address`. A cooldown entry appears on each |
| A tx signed to lapse next block, never sent | Pending before expiry. After it, with the sequence unmoved, the game move re-queues and the alpha move fails as "nothing moved". The stale bytes are refused with code 30 (LAPSED) |
| FEED 2.5 α through the GLOW dialog | ALPHA 35.90 → 33.40, YOURS 9.00 → 11.50, and the same gather-then-infuse tx |
| CALL a Glow Stone (type 20), then the howl | The howl task is anchored on the chain's own build start (block 370, range 700). The engine sends `MsgStructBuildComplete` with an 8-zero proof once the integer difficulty is within reach, and the stone is built and online |
| FEED 2 α to the Glow Stone, empty vault | One tx: `MsgPlayerSend` 2 α primary → vault, then `MsgStructGeneratorInfuse`, which burns it from the vault. The vault's infusion holds 2 α fuel and 4 power (rate 2), and the chief's capacity rises by exactly 4,000,000 |
| Register the soulstone's second key to the chief (play and howl rights only) | The proof is signed over `CHAIN…|REGISTERADDRESSPLAYER…ADDRESS…NONCE0`. The address becomes the chief's with exactly those bits, its nonce goes 0 → 1, and its 1 α is swept into the chief's vault |
| The second key acts | It can nap and wake its kin. A vault send is refused (no transfer right) |
| Revoke it, then replay the first proof | The revoke clears the association but the nonce stays 1, so the old proof is refused (signature verification failure, SIGN AGAIN) |
| Register it again, fresh proof | Accepted, nonce 1 → 2. Registering it a third time is refused before signing |
| Grant more than the signing key holds | Refused by the client (no right to grant) and by the chain alike |
| Revoke the primary address | Refused by the client and by the chain (`primary_address`) |
| Change the second key's rights: add token-infuse and an unknown bit, then remove hash-raid | Each change is applied as current, plus these, minus those. 15728641 → 32505889 → 24117281: every bit not named is kept, the unknown bit included |
| The second key raises its own rights | Refused by the client (no right to change all of that) and by the chain |
| Narrow the primary address | Refused by the client and by the chain ("must keep full access"). The primary keeps 33554431 |
| Two tabs: the non-signing tab queues two moves | They go through the inbox to the signing tab: two distinct hashes, the sequence +2, both tabs see both settle. A dependent move simulated a block early is refused before broadcast, never sent twice |
| Close the signing tab | The other tab takes the signer's lock and signs the next move once, its history intact |

A live v0.22.0 clan backend (structs-pg `400e1c1` with `sync-state`, indexing `structstestnet-111` at the tip) reports readiness through `structs.api_readiness()`, and the webapp's `meta` is that row. Read once, read-only, it is accepted by Furrency's check and by the reference `validateReadSnapshot` alike at the public tip. The same row is refused by both when the client's tip is behind it, when it names another chain, or when the writer isn't ready. That row is kept as `tests/fixtures/live-readiness.json`.

From a public HTTPS origin (as the Pages build is served), the public testnet answers every route the page uses with `Access-Control-Allow-Origin: *`: LCD reads, the simulate and broadcast preflights, RPC `abci_query` and `/status`. The WSS socket upgrades (101).

| Performance probe (`node qa/perf.mjs --join --cpu-canvas --dpr 2`) | Locally, against a devnet dev server | Frame rate, main-thread time and DOM churn per place. `--cpu-canvas` paints canvases the way Firefox does when its canvas acceleration is off; `--gpu` times the real GPU |
| Firefox probe (`node qa/perf-firefox.mjs --join --headed`) | Locally, with Firefox installed | The same places in real Firefox over WebDriver BiDi (`qa/lib/bidi.mjs`): frame rate, frame pacing (p95) and the resolution each place settled at. `--canvas cpu` forces Firefox's software canvas; `--pin 2` turns the governor off for a baseline |

## 7. Reproducing CI on your machine

```bash
pnpm install --frozen-lockfile
pnpm typecheck && pnpm test && pnpm build
SITE_URL=https://example.github.io/furrency pnpm build          # project-page build
pnpm smoke                                                      # needs Chrome and the testnet
SMOKE_QUICK=1 SITE_URL=https://example.github.io/furrency pnpm smoke
```

Smoke builds for you, so run it on its own, not against the dev server.
