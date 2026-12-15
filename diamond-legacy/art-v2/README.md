# Diamond Legacy art v2 — staging preparation

Status: incomplete. Do not merge or deploy until all assets are placed, reviewed, and browser/save compatibility is tested. The live index.html and service worker are deliberately untouched.

- `asset-plan.json`: exact inventory of 320 portraits, 9 stadiums and 16 events. Stadium and event index order matches v09.45 `dlPhotoType` and `DL_LIFE_SCENE_LABELS`.
- `art-profile.js`: deterministic fictional-character profile / portrait selection helpers. Not yet connected to player creation or rendering. New NPC names should use the same profile's nameCulture; old names and nationality must remain unchanged. Weights are game-design choices, not demographic estimates.
- `../tools/verify-art-v2.cjs`: fail-closed check for all WebP files, dimensions, count, exact duplicates, review hash and role metadata. It does not detect likeness, visual duplicates, anatomy, equipment or trademark problems; each image needs visual review.
- Record each manually approved asset in `review.json` keyed by its relative file path: `{"players/east-001.webp":{"reviewed":true,"role":"any","sha256":"..."}}`. Do not mark uninspected assets as reviewed.
- The first 16 East Asian appearance portraits have been generated separately but are not yet in the repository. All other assets remain outstanding.

Integration still required: wire profile to final NPC nationality/name generation; version face-choice keys to avoid remapping old numerical indices; use per-file standard WebP URLs and preserve team tint; keep user face picker; remove import handlers and old image restore paths; ignore legacy backup photo records without discarding career records; preserve or deliberately migrate archived book covers; bump PWA cache and cache art on demand; run new-browser, old-save, backup and mobile tests. Do not delete save database or change simulation rules.
