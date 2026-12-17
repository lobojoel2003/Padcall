# Contributing to Padcall

Thanks for helping clubs run smoother launches. Bug reports from the field are as
valuable as code: please say which station you were at and which device you used.

## Getting started

```bash
npm ci
```

```bash
npm run dev
```

The dev server keeps its database in `data/padcall.db`. Delete the file to start over.

## Before you open a pull request

```bash
npm run lint && npm run check && npm test
```

```bash
npm run build && npm run test:e2e
```

- Keep safety logic in `src/lib/safety.ts` and `src/lib/pads.ts`, with unit tests
  for every rule. Cite the safety code table a rule comes from.
- Personal data belongs in the `personal` column family that the purge clears. Never
  write names into the activity log: it survives the purge.
- Add a line under **Unreleased** in `CHANGELOG.md` for anything a club would notice.
- UI changes should work in both the Sun and Shade themes and on a 10-inch tablet.
- Schema changes are new entries at the end of `MIGRATIONS` in `src/lib/server/db.ts`;
  never edit a released migration.

## Commit messages

Use the imperative mood (“Add away-cell rule for clusters”). Keep the first line
under 72 characters.

## Releases

Maintainers cut releases by bumping the version in `package.json`, moving the
changelog notes under the new version, and pushing a `vX.Y.Z` tag. The release
workflow does the rest.

By contributing you agree that your contributions are licensed under the AGPL-3.0.
