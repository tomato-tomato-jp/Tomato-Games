# Diamond Legacy v09.47 artwork

The game uses individual, same-origin WebP files. Keep the path order in asset-plan.json in sync with the inline functions in index.html. The game does not load the manifest at startup. The earlier art-profile.js prototype is not used at runtime.

## Player identity

The world seed and permanent ID drive the fictional profile and neutral automatic portrait. Team, league and age are excluded. A manual choice is keyed by seed and permanent ID. Changing back to automatic removes the override. Only compatible choices appear. The any role is universal. Pitcher and batter photos are both available to two-way players. Only catchers can select protective equipment. No aging variants are applied.

Design groups are creative direction, not nationality predictions or demographic statistics. Regional weights in dlArtGroup are independent of the file counts. Existing names are preserved. Profile generation applies to new players.

## Storage

The service worker preloads the five shell files and caches WebP on demand. Uncached images have a fallback. Old atlas records are ignored, including during backup restoration. Version 2 face settings are independent of old atlas positions. Keep the top-level app version and worker cache namespace in sync on future releases.

## Checks

Run from diamond-legacy with Node 22 or newer.

- node tools/check-art-v2.cjs
- node tools/verify-art-v2.cjs
- node tools/test-art-v2.cjs
- node tools/test-art-cache.cjs
- node tools/test-save-art-v2.cjs /path/to/v09.45/index.html
- node tools/benchmark.cjs --count 1 --years 1 --out /path/to/new-directory

The browser test uses Python Playwright and Chrome. Run python tools/browser-art-v2.py /path/to/v09.45/diamond-legacy. The test creates a disposable origin and checks the upgrade before opening a clean browser context. The missing asset request at the end deliberately exercises the fallback.

Review records identify the exact WebP bytes inspected. Visual screening is by AI using contact sheets and targeted comparisons. No biometric identification or legal clearance is implied. Repeat visual review before updating a hash.

## v09.47 profile adjustments

JP automatic profile weights are 99% east, 0.5% euro, 0.25% pacific and 0.25% black. These are game settings. Existing stored profiles and compatible manual choices take precedence. A legacy record with no stored profile may receive a new default image.

In US, CA, AU and NZ player generation, some local given names are combined with a romanized family name from the generated JP, KR, TW or CN family profile. This uses deterministic hashes and preserves the appearance distribution for those countries. International substitute players follow the same logic. No existing player names are rewritten.
