# Changelog

All notable changes to Padcall are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and Padcall uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-17

The first release: everything a club needs to run a launch day from flight cards
to statistics.

### Added

- **Flight cards.** Card form for the prep table with a live safety summary (motor
  class, installed impulse, certification needed, minimum distance, thrust-to-weight).
  Drafts are kept on the device so a dropped connection loses nothing.
- **Printable cards.** Two cards per US Letter page, each with a QR code that carries
  the whole card, a six-character card code, and paper boxes for the RSO and LCO so
  the range can fall back to paper. Blank cards with pre-printed codes for flyers
  without phones.
- **Card maker.** A static page, published to GitHub Pages, for filling in and
  printing a card at home. Works offline and sends nothing anywhere.
- **RSO table.** Scan a card by live camera (HTTPS), photo (any connection) or typed
  code; check certification against the motor, with an RSO override for the level
  seen on the membership card; eight-point inspection; on-screen signature; pass or
  send back with a reason.
- **Range safety rules.** Motor designation parsing including clusters and staging;
  model vs. high power per NFPA 1122/1127; Level 1–3 limits, certification attempts
  and junior limits; NAR Model Rocket and High Power Safety Code distance tables
  including the complex column; thrust-to-weight checks.
- **LCO pad board.** Racks with distances and away cells, pads with launcher type and
  class limit; ranked pad suggestions; one-tap placement; auto-written PA call read
  aloud with on-device speech; countdown; misfires; outcomes; scrubs; range hold.
- **Range display.** Read-only big-screen board with the current call and range status.
- **Live updates** between every screen over Server-Sent Events, with polling while
  reconnecting.
- **Statistics** per launch and across launches: flights, flyers, total impulse,
  classes, outcomes, hours, certifications, kits, busiest pad. CSV and JSON exports.
- **Club website sync** of anonymous launch statistics (`padcall.launch-stats/v1`).
- **Data retention.** Personal data purged on the club’s schedule with
  `secure_delete`; pseudonymous flyer counts survive the purge.
- **Officer PIN** for the RSO table, pad board and settings, with sign-in throttling.
- **Sun and Shade themes**, installable PWA with offline caching.
- **Deployment.** Release tarball that runs with only Node.js; Raspberry Pi installer
  with systemd unit, mDNS and a self-signed certificate; multi-arch Docker image
  (`linux/amd64`, `linux/arm64`, `linux/arm/v7`).
- **CI/CD.** Lint, type-check, unit and end-to-end tests, packaging smoke test, Docker
  build check, CodeQL, tagged releases with build numbers and provenance attestations,
  and GitHub Pages deployment of the card maker.

[Unreleased]: https://github.com/lobojoel2003/Padcall/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/lobojoel2003/Padcall/releases/tag/v1.0.0
