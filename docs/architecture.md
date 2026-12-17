# How Padcall works

## The pieces

```mermaid
flowchart LR
    subgraph Home["Before launch day"]
        CM["Card maker<br/>(static page on GitHub Pages)"]
        PDF1["Printed card<br/>with QR code"]
        CM -->|PDF made in the browser| PDF1
    end

    subgraph Field["At the field: Raspberry Pi hotspot, no internet"]
        S["Padcall server<br/>SvelteKit + Node.js"]
        DB[("SQLite<br/>padcall.db")]
        S <--> DB
        Prep["Prep table<br/>/cards/new"]
        RSO["RSO tablet<br/>/rso"]
        LCO["LCO tablet<br/>/lco"]
        Disp["Range display<br/>/display"]
        Prep -->|card form| S
        RSO -->|scan, inspect, sign| S
        LCO -->|pad, call, outcome| S
        S -.->|Server-Sent Events| RSO
        S -.->|Server-Sent Events| LCO
        S -.->|Server-Sent Events| Disp
    end

    PDF1 -->|QR scanned at the RSO table| RSO
    S -->|after the launch, anonymous stats| Web["Club website"]
```

- **One process, one file.** The server is a SvelteKit app built with
  `@sveltejs/adapter-node` and started by `server.js`. All state is in one SQLite
  database opened with Node's built-in `node:sqlite`, so the build has no native
  modules and the same tarball runs on a Pi, a laptop or a container.
- **Live updates.** Every change publishes a small event; browsers listening on
  `/api/events` (Server-Sent Events) reload the data they show. If the stream
  drops, the page polls until it reconnects.
- **Offline-first.** A service worker caches the app shell. Pages are fetched
  fresh and the last good copy is shown when a device wanders out of Wi-Fi range.
  The card form keeps a draft in the browser, so a dropped connection loses
  nothing.

## A card's life

```mermaid
stateDiagram-v2
    [*] --> submitted: card filled in or QR scanned
    submitted --> approved: RSO passes and signs
    submitted --> rejected: RSO sends back
    rejected --> submitted: flyer fixes the card
    approved --> submitted: card edited
    approved --> racked: LCO assigns a pad
    racked --> approved: taken off the pad
    racked --> flown: launched, outcome recorded
    racked --> racked: misfire
    submitted --> scrubbed
    approved --> scrubbed
    racked --> scrubbed
    scrubbed --> approved: restored
    flown --> [*]
```

## Cards on paper and in QR codes

Every card has a six-character code in Crockford base32 (no `I`, `L`, `O` or `U`),
printed as `K7Q-4M2`. Typed codes are forgiving: lower case, dashes and the
look-alike letters are corrected.

The QR code on a card is a URL such as `http://padcall.local/s#1.<payload>`:

- `1.<payload>` is the whole card as compact JSON, encoded in upper-case base32
  so the QR encoder can use its dense alphanumeric mode. A card printed at home
  therefore reaches the field without any network between the two.
- `id.<CODE>` marks a pre-printed blank paper card. Scanning one opens a form to
  type in what the flyer wrote, keeping the printed code.

Scanning works three ways: the RSO tablet's live camera (HTTPS only), a photo of
the card (works on plain HTTP), or a phone's own camera app opening the URL.
Re-scanning a card is harmless.

## Safety rules

`src/lib/safety.ts` and `src/lib/pads.ts` hold the rules, with unit tests:

- **Motor classes** from the designation (`H128W-14A` is an H). Clusters add up.
  Without an exact impulse from the flyer, the class maximum is used, so distances
  err on the safe side.
- **Model rocket or high power** per NFPA 1122/1127: over 320 N·s installed, any
  motor over 160 N·s, or over 1,500 g at liftoff is high power.
- **Certification**: H–I needs Level 1, J–L Level 2, M–O Level 3. A certification
  attempt at the next level is allowed on a single motor. Juniors are limited to
  Level 1. The RSO can record the level seen on the flyer's membership card.
- **Minimum distances** from the NAR Model Rocket and High Power Safety Code
  tables, using the complex column for clusters and staged flights.
- **Thrust-to-weight** from the designation's average thrust: below 3:1 fails,
  below 5:1 warns.
- **Pad suggestions** keep only pads that are enabled, free, far enough out, with
  the right launcher and class limit, and in the away cell when the club's rule
  requires it. The rest are ranked so small rockets stay close to the flight line
  and away-cell pads are kept for the flights that need them.

Padcall advises. The RSO and LCO decide.

## Personal data

Personal fields (flyer name, membership number, rocket name, colors, notes, RSO
name and signature, outcome notes) live apart from flight data. A launch is purged
on the club's schedule, counted from when it closes:

1. personal fields are set to `NULL`,
2. the launch's random key is deleted, so the pseudonymous flyer keys used for
   counting distinct flyers can no longer be linked to anyone,
3. SQLite's `secure_delete` overwrites the freed pages and the write-ahead log is
   truncated.

Statistics, CSV exports without names and the club website sync keep working
after the purge.

## Code map

| Path                     | What it holds                                                 |
| ------------------------ | ------------------------------------------------------------- |
| `src/lib/motors.ts`      | Designation parsing, impulse classes, spoken motor names      |
| `src/lib/safety.ts`      | Certification, distances, thrust-to-weight, the safety report |
| `src/lib/pads.ts`        | Pad eligibility and ranking                                   |
| `src/lib/callout.ts`     | The LCO's PA call, for screen and speech                      |
| `src/lib/cardcode.ts`    | Card codes and QR payloads                                    |
| `src/lib/pdf.ts`         | Printable cards (browser and server)                          |
| `src/lib/stats.ts`       | Launch statistics                                             |
| `src/lib/server/db.ts`   | SQLite connection and migrations                              |
| `src/lib/server/repo.ts` | Every read and write, the card lifecycle and the purge        |
| `src/lib/server/auth.ts` | Officer PIN and sessions                                      |
| `src/routes/`            | Pages and endpoints                                           |
| `src/service-worker/`    | Offline caching                                               |
| `cardmaker/`             | The static at-home card maker                                 |
| `server.js`              | Production entry: HTTP, optional HTTPS                        |
