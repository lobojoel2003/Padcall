<p align="center">
  <img src="docs/images/logo.svg" alt="" width="96" height="96" />
</p>

<h1 align="center">Padcall</h1>

<p align="center">
  <strong>Flight cards and a sun-readable pad board for club rocket launches.</strong><br />
  Paper where it works, digital after it. Runs offline on a Raspberry Pi hotspot.
</p>

<p align="center">
  <a href="https://github.com/lobojoel2003/Padcall/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/lobojoel2003/Padcall/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="https://github.com/lobojoel2003/Padcall/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/lobojoel2003/Padcall?sort=semver" /></a>
  <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-blue" /></a>
  <img alt="Node.js 22.17+" src="https://img.shields.io/badge/node-%E2%89%A522.17-339933?logo=node.js&logoColor=white" />
  <a href="https://github.com/lobojoel2003/Padcall/pkgs/container/padcall"><img alt="Docker image" src="https://img.shields.io/badge/docker-ghcr.io%2Flobojoel2003%2Fpadcall-2496ED?logo=docker&logoColor=white" /></a>
</p>

<p align="center">
  <img src="docs/images/pad-board.png" alt="The LCO pad board: a queue of flights ready for a pad on the left, with suggested pads; racks of pads on the right, the eligible pads outlined." width="900" />
</p>

---

## Why

At a club rocket launch every flight starts as a paper flight card. The flyer fills
it in, the range safety officer (RSO) inspects the rocket and initials the card, and
the launch control officer (LCO) reads it to assign a pad and call the flight
([a NAR section’s launch-day guide](https://www.nar.org/?p=27309)). Cards blow away,
handwriting is hard to read over a PA, and flight stats are typed up by hand
afterwards.

The National Association of Rocketry has more than 8,000 members in about 200 clubs
([Wikipedia](https://en.wikipedia.org/wiki/National_Association_of_Rocketry)).
Flyers have asked for [electronic flight cards](https://www.rocketryforum.com/goto/post?id=1999500)
and [flight card and pad management software](https://www.rocketryforum.com/threads/idea-ground-support-software.122318/),
and listed the constraints: weak Wi-Fi at the field, sun on screens, flyers without
phones, and clubs that destroy cards once stats are pulled. Existing rocketry apps log
one flyer’s own flights; none runs the range.

Padcall keeps paper where it works and makes everything after it digital.

## A launch day with Padcall

|                                                                                                                                                                                                                                                                                                                                                    |                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **1. Fill in a card.** At home with the [card maker](https://lobojoel2003.github.io/Padcall/), or at the prep table on any phone or tablet. The safety summary works out the motor class, the certification needed, the minimum distance and the thrust-to-weight ratio as you type. Every card carries a QR code and a short code like `K7Q-4M2`. | <img src="docs/images/card-form.png" alt="The flight card form with a live safety summary showing an I motor that needs Level 1." width="440" />                                                                   |
| **2. Check in at the RSO table.** Scan the QR code (live camera, or a photo on plain HTTP) or type the code. Padcall checks the motor against the flyer’s certification, the RSO works through an eight-point inspection and signs on the tablet.                                                                                                  | <img src="docs/images/rso.png" alt="The RSO inspection page with the safety summary, card details and a checklist." width="440" />                                                                                 |
| **3. Put it on a pad.** The LCO’s pad board suggests pads by motor size, launcher and away-cell rules, and only ever offers pads far enough out under the NAR safety code tables.                                                                                                                                                                  | <img src="docs/images/pad-board-shade.png" alt="The pad board in the dark Shade theme with rockets on several pads." width="440" />                                                                                |
| **4. Call it.** Padcall writes the PA call and can speak it with the device’s own voice, offline. Record how it flew with one tap.                                                                                                                                                                                                                 | <img src="docs/images/pad-call.png" alt="The call panel: 'On pad C2, Maya Chen with Copper Kettle, on a K550W-L. This is a first flight.' with buttons to call, count down and record the outcome." width="440" /> |
| **5. Keep the stats, not the names.** Flight counts, motor classes, outcomes and certifications per launch. Personal data is purged on the club’s schedule; anonymous stats can be synced to the club website.                                                                                                                                     | <img src="docs/images/stats.png" alt="Launch statistics: headline numbers and bar charts of flights by motor class, outcome and hour." width="440" />                                                              |

<p align="center">
  <img src="docs/images/display.png" alt="The range display: a big RANGE OPEN banner, the current call and every rack of pads." width="900" /><br />
  <em>The range display, for a screen at the flight line.</em>
</p>

## Features

- **Paper and QR together.** Printed cards carry the whole card in the QR code, so a
  card made at home is checked in with no network between home and field. Blank
  paper cards with pre-printed codes cover flyers without phones.
- **Range safety built in.** Motor designations parsed (`C6-5`, `1/2A6-2`,
  `H128W-14A`, clusters and staging), model vs. high power per NFPA 1122/1127,
  certification levels and attempts, junior limits, NAR minimum distances including
  the complex column, thrust-to-weight. _Padcall advises; the RSO decides._
- **Pad board.** Racks with distances, pads with launcher type and class limit,
  away cells, one-tap placement of the best pad, misfires, scrubs, a range hold that
  shows on every screen.
- **Sun-readable.** Paper-white “Sun” theme with pure black ink and thick rules,
  a dark “Shade” theme, big touch targets, and status that never relies on colour
  alone.
- **Offline-first.** Runs on a Raspberry Pi hotspot with no internet. Live updates
  between tablets over Server-Sent Events; a service worker and on-device drafts
  ride out weak Wi-Fi.
- **Privacy by design.** Names, membership numbers, rocket names, notes and
  signatures are purged on the club’s retention schedule; statistics stay.
  Pseudonymous flyer counts survive the purge without being linkable to anyone.
- **Exports and sync.** CSV (with or without names), JSON, and an optional
  [push to the club website](docs/sync-api.md).
- **Officer PIN.** Flyers fill in cards freely; RSO, LCO and settings need the PIN.
- **No native dependencies.** One Node.js process and one SQLite file
  (`node:sqlite`). The same release tarball runs on a Pi, a laptop or in Docker.

## Quick start

### On a Raspberry Pi (recommended)

```bash
VERSION=v1.0.0
curl -fsSLO https://github.com/lobojoel2003/Padcall/releases/download/$VERSION/padcall-$VERSION.tar.gz
```

```bash
tar -xzf padcall-$VERSION.tar.gz && sudo ./padcall-$VERSION/deploy/install.sh
```

Then follow the [field guide](docs/raspberry-pi.md) to turn the Pi into a Wi-Fi
hotspot, set the officer PIN and lay out your racks.

### With Docker

Images are published for `linux/amd64`, `linux/arm64` and `linux/arm/v7`.

```bash
docker run -d --name padcall --restart unless-stopped -p 80:3000 -v padcall-data:/data ghcr.io/lobojoel2003/padcall:latest
```

### From source

Requires Node.js 22.17 or newer.

```bash
git clone https://github.com/lobojoel2003/Padcall.git && cd Padcall
```

```bash
npm ci && npm run build && npm start
```

Open <http://localhost:3000>. For development with hot reload, run `npm run dev`.

## Configuration

Club settings, racks, pads and the retention period are set in the app under
**Settings**. The server reads these environment variables:

| Variable                              | Default           | Purpose                                                                |
| ------------------------------------- | ----------------- | ---------------------------------------------------------------------- |
| `PORT`                                | `3000`            | HTTP port                                                              |
| `HOST`                                | `0.0.0.0`         | Listen address                                                         |
| `PADCALL_DB`                          | `data/padcall.db` | SQLite database file                                                   |
| `PADCALL_TLS_CERT`, `PADCALL_TLS_KEY` | unset             | PEM files; when set, HTTPS is served as well, for live camera scanning |
| `PADCALL_HTTPS_PORT`                  | `3443`            | HTTPS port                                                             |
| `PADCALL_DISABLE_SCHEDULER`           | unset             | `1` turns off the hourly retention purge (tests)                       |

Health check: `GET /api/health` returns the version, build number, commit and
database state.

## The card maker

The card maker is a static page that flyers use at home. It shares the form, the
safety summary and the PDF layout with the field app, generates the PDF in the
browser and sends nothing anywhere. It is published to GitHub Pages on every change:
<https://lobojoel2003.github.io/Padcall/>.

Link to it from your club website with your club’s name and field address, for
example `https://lobojoel2003.github.io/Padcall/?club=Sagebrush%20Rocketry%20Club&field=http://padcall.local&units=imperial`.
**Print** in the field app builds this link for you.

## Privacy and data retention

- Personal data (flyer name, membership number, rocket name, colours, notes, RSO
  name and signature) is stored apart from flight data.
- Each launch is purged a set number of days after it closes (30 by default; 0
  purges at close; or keep until an officer purges by hand).
- The purge overwrites the data in the database file, not just the rows.
- Exports and the club website sync never include personal data unless an officer
  explicitly downloads the “CSV with names” before the purge.

## How it is built

SvelteKit 3 and Svelte 5, TypeScript, SQLite through Node’s built-in `node:sqlite`,
`pdf-lib` and `qrcode` for cards, `jsQR` or the browser’s `BarcodeDetector` for
scanning. See [docs/architecture.md](docs/architecture.md) for the data flow, the
card lifecycle, the QR payload format and the safety rules.

```
src/lib/          domain logic: motors, safety, pads, call text, card codes, PDF, stats
src/lib/server/   SQLite, repository, auth, live events, sync, retention
src/routes/       pages and endpoints
cardmaker/        the static at-home card maker
deploy/           systemd unit, installer and environment template
server.js         production entry (HTTP and optional HTTPS)
```

## Development

| Command               | What it does                                                              |
| --------------------- | ------------------------------------------------------------------------- |
| `npm run dev`         | Dev server with hot reload                                                |
| `npm run build`       | Build the field app (`build/`) and the card maker (`dist/cardmaker/`)     |
| `npm start`           | Run the built app                                                         |
| `npm run lint`        | Prettier and ESLint                                                       |
| `npm run check`       | Type-check with `svelte-check`                                            |
| `npm test`            | Unit tests (Vitest)                                                       |
| `npm run test:e2e`    | End-to-end launch day in Chromium (Playwright); run `npm run build` first |
| `npm run screenshots` | Regenerate the README screenshots from a seeded demo launch               |
| `npm run package`     | Build the release tarballs and checksums in `release/`                    |

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow.

## Versions, builds and releases

Padcall follows [Semantic Versioning](https://semver.org/). Every build is stamped
with its version, CI build number and commit, shown at the bottom of every page
(for example `v1.0.0 build 42 (abc1234)`) and returned by `/api/health`.

- **CI** (`.github/workflows/ci.yml`) runs on every push and pull request: lint,
  type-check and unit tests on Node 22 and 24, the end-to-end suite, a packaged
  release bundle with a smoke test, and a Docker build with a container health check.
- **Release** (`.github/workflows/release.yml`) runs when a `vX.Y.Z` tag is pushed.
  It checks the tag against `package.json` and `CHANGELOG.md`, runs every test,
  builds the release tarballs with build provenance attestations, publishes the
  multi-arch Docker image to GHCR, and creates the GitHub release with notes from
  the changelog.
- **Pages** (`.github/workflows/pages.yml`) publishes the card maker.

To cut a release:

```bash
npm version minor --no-git-tag-version
```

Move the “Unreleased” notes in `CHANGELOG.md` under the new version, commit, then tag
and push:

```bash
git tag -a v1.1.0 -m "Padcall v1.1.0" && git push origin main v1.1.0
```

Or publish a release with a new `v1.1.0` tag from the **Releases** page on GitHub;
the workflow fills in the notes and attaches the files.

## License

Padcall is free software under the [GNU Affero General Public License v3.0](LICENSE).
If you run a modified version for others, share your changes.
