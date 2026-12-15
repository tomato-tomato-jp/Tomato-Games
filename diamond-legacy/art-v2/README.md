# Diamond Legacy art v2 — unreleased preview

Do not merge or deploy until all 345 assets pass verification and browser/save compatibility tests. Main remains on v09.45.

Implemented in this branch: 320 unique portrait paths, deterministic fictional profile and assignment, face picker, per-file WebP paths for stadiums and events, removal of image-import UI and legacy photo restoration, versioned face choice storage, and demand-based service worker cache. Role metadata is currently empty (all proposed portraits universal); review and add verified action-art roles before release.

Asset files are not yet present. First 16 East Asian portrait candidates were generated separately; later batches were rejected for visual similarity and/or insufficient resolution. No review entries have been fabricated.

Run `node tools/test-art-v2.cjs` for engine-level inventory, assignment and backup-choice tests. Run `node tools/verify-art-v2.cjs` for asset completeness, WebP dimensions, exact duplicates, file size and review hashes. This second check is expected to fail until the actual assets are uploaded. Neither test substitutes for visual checks, new-browser testing or actual old-save restoration.

The asset plan matches the stadium/event indexes in the original engine. Game-design root weights are not demographic estimates. Existing names, nationalities, simulation records and logos are intended to remain unchanged; full compatibility has not yet been verified.
