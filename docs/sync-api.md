# Club website sync

After a launch an officer can send anonymous flight statistics to the club website
from **Stats → Sync to club website**. Padcall makes one HTTP request from the field
computer, so it must be online at that moment (for example, back home on Ethernet).

## Request

```
POST <endpoint URL from Settings>
Content-Type: application/json
Authorization: Bearer <access token from Settings>   (only when a token is set)
User-Agent: Padcall/<version>
```

Any `2xx` response counts as success and records the sync time. Anything else is
shown to the officer, who can try again later. The same document can be downloaded
from **Stats → JSON** (`/stats/<launch id>/stats.json`).

## Privacy

The payload never contains flyer names, membership numbers, rocket names, colors,
notes, RSO names or signatures, or the pseudonymous flyer keys, even before the
retention purge has run.

## Body: `padcall.launch-stats/v1`

```json
{
  "schema": "padcall.launch-stats/v1",
  "generatedAt": "2026-06-06T22:14:05.120Z",
  "app": { "name": "padcall", "version": "1.0.0", "build": "42" },
  "club": { "name": "Sagebrush Rocketry Club", "site": "Dry Lake Field" },
  "launch": {
    "id": 3,
    "name": "June Launch",
    "site": "Dry Lake Field",
    "date": "2026-06-06",
    "openedAt": "2026-06-06T15:02:11.000Z",
    "closedAt": "2026-06-06T22:01:40.000Z"
  },
  "stats": {
    "cards": 41,
    "flights": 37,
    "flyers": 19,
    "juniorFlights": 6,
    "rejections": 2,
    "misfires": 3,
    "firstFlights": 4,
    "impulse": 6123.5,
    "impulseExact": false,
    "highPowerFlights": 9,
    "byClass": [{ "motorClass": "C", "flights": 11 }],
    "byOutcome": { "nominal": 33, "recovery-issue": 2, "unstable": 1, "cato": 1, "lost": 0 },
    "byHour": [{ "hour": 10, "flights": 8 }],
    "busiestPad": { "label": "A2", "flights": 9 },
    "topKits": [{ "kit": "Classic 3FNC kit", "flights": 5 }],
    "certs": [{ "level": 1, "attempts": 2, "passes": 2 }],
    "biggest": { "motorClass": "K", "impulse": 1450 }
  },
  "flights": [
    {
      "motorClass": "H",
      "totalImpulse": 176,
      "impulseExact": true,
      "motorCount": 1,
      "stages": 1,
      "massG": 1100,
      "recovery": "parachute",
      "kit": "38mm minimum diameter",
      "pad": "B2",
      "launchedAt": "2026-06-06T17:31:00.000Z",
      "outcome": "nominal",
      "certAttempt": 0,
      "certResult": null,
      "junior": false,
      "firstFlight": false
    }
  ]
}
```

### Field notes

| Field                     | Meaning                                                                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `impulse`, `totalImpulse` | Installed total impulse in newton-seconds                                                                              |
| `impulseExact`            | `false` when a flyer did not give an exact impulse and Padcall used the class maximum, so the number is an upper bound |
| `flyers`                  | Distinct flyers, counted by a per-launch key that is deleted by the retention purge                                    |
| `outcome`                 | `nominal`, `recovery-issue`, `unstable`, `cato` or `lost`                                                              |
| `certAttempt`             | Level attempted on the flight, `0` for none; `certResult` is `pass`, `fail` or `null`                                  |
| `byHour[].hour`           | Hour of day on the field computer's clock                                                                              |

New fields may be added in later `v1` payloads; receivers should ignore fields they
do not know. A breaking change will use a new `schema` value.

## A minimal receiver

```js
// Node 22+, no dependencies. Stores each payload as a JSON file.
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';

createServer((req, res) => {
  if (req.method !== 'POST' || req.headers.authorization !== `Bearer ${process.env.TOKEN}`) {
    res.writeHead(401).end();
    return;
  }
  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    const payload = JSON.parse(body);
    writeFileSync(`launch-${payload.launch.date}-${payload.launch.id}.json`, body);
    res.writeHead(201).end();
  });
}).listen(8080);
```
