# Art v2 preview

Production is unchanged. Source at 89a72e0 included 17 east and 17 euro portraits (300 or 384 px). Their Git blob hashes were checked and contact sheets inspected. Remaining at intake: 286 portraits, 9 day parks, 16 career scenes. Generated sheets are candidates until individually cropped and reviewed. Only accepted WebP files are tracked. The inventory checker reports current files. Release requires complete review hashes, save migration, browser checks and simulation tests.

## 92f493b

225 WebP portraits committed, 4,376,820 bytes. East 64, euro 33, black 64, latin 64. SHA-1 Git blob IDs matched local content. Contact sheets reviewed by AI. Role-specific portraits are available in the compatible manual picker, stable automatic choices use neutral portraits. Remaining 95 players and 25 scenes. Test with Node 22+ using node tools/test-save-art-v2.cjs /path/to/v09.45/index.html. The in-memory database test passed for 14,280 players, including old image removal and new face settings. Browser testing pending.
