# v09.46 artwork delivery

| Set | Target | Accepted | GitHub WebP | Bytes |
| --- | ---: | ---: | ---: | ---: |
| Players | 320 | 320 | 320 | 6247340 |
| Stadiums | 9 | 9 | 9 | 2444366 |
| Events | 16 | 16 | 16 | 1730412 |
| Total | 345 | 345 | 345 | 10422118 |

34 existing photos retained. 19 new grids yielded 304 player candidates. 286 were used, including 12 replacements from the additional European sheet. All 25 wide scenes were generated individually. Player groups are east 64, euro 80, black 64, latin 64, south 16, west 16 and pacific 16. Player files are square at 300–384 pixels. All scenes are 1280×720.

## Verification

- Source inventory at 89a72e0. Player commits 99344aa, 92f493b and 23fb382. Scenes and review hashes at 5b450f4.
- Git blob SHA-1 compared with source during upload. WebP dimensions, SHA-256 review hashes, file sizes and exact uniqueness checked. Nearest perceptual hash pairs inspected visually.
- Chrome [preview test](https://github.com/tomato-tomato-jp/Tomato-Games/actions/runs/49581987281) passed. The old v09.45 checkout requested six absent legacy images. The new installation loaded one player WebP at first home display and decoded 345 images in the separate full inventory check.
- Save test using v09.45 at 10fb5b7 preserved the 14280-player test world. Old embedded photo ignored and chosen v2 face restored. The in-memory test compares player data, history, awards, transactions and game archive by SHA-256.
- One 2027 season simulated with the benchmark. Mobile coverage uses Chrome at 390×844. Physical iPhone testing remains outside this run.
- [Release Chrome test](https://github.com/tomato-tomato-jp/Tomato-Games/actions/runs/49582554963) passed at 13a9ac0. The worker activated the release cache, decoded all 345 files, restored the selected face offline, and rendered the team color, transfer, 16 scenes and 9 parks correctly. The forced missing player image produced the fallback. All 345 GitHub files were read back and matched their local blob IDs.

## v09.47

[Chrome upgrade check](https://github.com/tomato-tomato-jp/Tomato-Games/actions/runs/49585155120) passed from 09.46. The 14280-player save was preserved and all 345 WebPs decoded. Profile distribution and role checks, old backup compatibility and one simulated season also passed.
