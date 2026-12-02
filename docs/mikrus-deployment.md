## Wybór projektu od 20 listopada 2026

Na ekranie projektów dostępne są **architekt 7.11** oraz **architekt 7.11 — bez okapów**. Oryginał ma r17, a osobna kopia r1. [Źródło i geometria wariantu](../project-data/architekt-7-11-bez-okapow/README.md).

# Oak lining visible through exterior glazing — 10 November 2026

The exterior renderer now shows the saved horizontal oak side-wall and cathedral-ceiling finishes, including Fast/mobile mode. Project data remains r17/shared v15. See the Architekt 7.11 record for validation and publication evidence.

# Full temporary hiding — 10 November 2026

The transparency tool now hides picked elements entirely. Restore brings them back; project data stays r17/shared v15. See the Architekt 7.11 release record for validation and capture provenance.

# Temporary transparency controls — 10 November 2026

Both exterior and interior views now support temporary per-element transparency, with Polish controls and a mobile layout clear of the save bar. Project data remains canonical r15/shared v14. Validation and capture provenance are recorded in project-data/architekt-7-11/README.md.

# Four-winder release — 10 November 2026

Architekt 7.11 r15 selects 19 × 17.1053 cm rises with four balanced winders, 28 cm straight goings and 397 × 200 cm footprint. The stair selector retains both existing 7.11 layouts and cabinet on/off. New-layout cabinet fronts reach 292 cm; the usable carcass is 240 cm high. See project-data/architekt-7-11/README.md for data provenance and geometry limitations.

The sections below retain previous release history.

# Current oak interior release — 10 November 2026

Architekt 7.11 now has horizontal natural-oak boards on its cathedral ceiling and both side walls. Code **463cc56c4ceb28ad50adcbdb419fcc31d03dba5c**, canonical **r14**, shared **v13**. Public desktop/mobile and existing-data replay checks pass, along with exact shared readback and 15 asset comparisons. Both retained stair choices and all archived projects remain intact. Recovery, geometry preservation and the independently reproduced pre-existing mobile furniture test limitation are recorded in project-data/architekt-7-11/README.md. Evidence: tmp/oak-release-20261110/.

# Current stair choices — 10 November 2026

Only **7.11 9+9** and **7.11 12+6** are offered, with cabinet on/off. Classic 9+9 has been removed from the selector at the user's request. Canonical project r12 and shared v12 are unchanged. Details: project-data/architekt-7-11/README.md.

# Active house release — 10 November 2026

Only **architekt 7.11** is active. Interior → **Schody** selects three stair layouts and cabinet on/off. The other five former active identities are archived with all data preserved.

Published and verified: code **927a7e8673c949c8fdce821edf583c8d8e19578e**, canonical 7.11 **r12**, shared **v12**. HTTP/HTTPS health and API passed; 14 live frontend files match exact local bytes. Public connected browser shows one project and the preferred 9+9/cabinet selection. All 18 local and 18 live combinations (fresh, captured-existing and mobile; three layouts x cabinet on/off) passed save/reload, undo/redo and archive-preservation checks with no page errors. Interaction tests used isolated local browser storage and blocked shared writes; separate live API readbacks verified canonical publication and exact preservation of all five archived shared workspaces. Unit suite: 712 passed; after the final partial-cabinet restore guard, all 25 affected tests passed, including its new regression. Frontend/API builds, TypeScript and secret scan passed.

A complete 3752974-byte off-host database backup was verified, SHA256 b3fff6aa2aef1e10ee72f10dc9bab6f10cf42b38bb3305c8004847fc00b5b2bc. Rollback: /root/house-web-mcp/furnished-zielonki/deploy/mikrus/compose.yaml.before-20261110T122743Z. Recovery snapshots and evidence: tmp/unified-stairs-20261110/; screenshots: output/unified-stairs-20261110/. Main/Pages are unchanged.

The sections below retain earlier release history.

## Current island layout — 10 November 2026

All six online projects use a 280 x 110 cm island with the sink at the window end (user-selected option A), a hob centred along its length, a 120 cm recess for two stools with 38 cm knee depth, and 160 cm of cabinet infill on the living-room side. The window-end gap is now 90 cm after an 18 cm shift towards the dining room. The working edge is preserved, retaining the 110 cm kitchen aisle; the secondary gap behind stools is 55–60 cm. Previous publications are preserved in each before-island-window-gap-90.json, alongside the earlier before-window-sink.json and before-island-layout.json; see individual project READMEs for provenance and verification.

## Current update: all six online projects — 10 November 2026

All six online project variants now specify a 320 x 220 cm main living-room L sofa and a 208 x 90 cm ground-floor shower. Five projects are updated independently; architekt 7.11 v2 already matches and remains r3/server v3. Each variant retains its house, garden, stairs and kitchen. See the individual project READMEs and before-family-dimensions.json snapshots for dimensions, provenance and validation.

## Current interior update — 10 November 2026

Architekt 7.11 wersja 2 canonical r3 retains the requested 320 × 220 cm sofa with its west return, adjusts the dining/coffee tables and lounge chair for access, and enlarges the ground-floor shower to 208 × 90 cm with its opening facing the room. See `project-data/architekt-7-11-v2/README.md` for precise clearances, the narrow stool route and fireplace limitations, recovery captures and release verification.

# Current house deployment

10 November 2026: **architekt 7.11 wersja 2** canonical r2 widens the island to 280 × 110 cm with 38 cm knee space and 65 cm stools. The kitchen working aisle stays 110 cm; appliances, building geometry and other projects are unchanged. Publication verification is recorded in [the project README](../project-data/architekt-7-11-v2/README.md).

The separate **architekt 7.11 wersja 2** (`project/architekt-7-11-v2`, canonical r1/shared version 1) is forked from architekt 7.11 r6 and removes the under-stair cabinet plus its connector. Published code: `26b6f6f06d8b584ae74c997cef21eb93c64e3f20`. It has an independent launcher entry and migration baseline; the parent remains unchanged. Fresh/mobile and captured-existing replay checks confirm live save/reload. See [variant provenance](../project-data/architekt-7-11-v2/README.md).

The active launcher contains **architekt**, **architekt 7.11**, **architekt 7.11 wersja 2**, **nowe mpzp** and **nowe mpzp — wariant 2**. The independent architekt 7.11 r1 follows the architect's 6 November revisions while preserving the original architekt garden and other buildings; see [project provenance and roof checks](../project-data/architekt-7-11/README.md). The five older designs named below are retired from those lists with recovery data preserved; see [project archive](../project-data/ARCHIVE.md). Their historical release descriptions are not the active project catalogue.

8 November 2026 release: code `6abe6af619011f97e34c2783e221cd9095757e5f`, architekt 7.11 canonical r1/shared version 1. HTTP/HTTPS health, API, asset hashes, fresh browser and captured-existing-profile reload checks passed; all three older shared projects are unchanged. Actual Chrome/IAB backups and release evidence are in `tmp/architekt-release-20261108/`. The project README records the pre-existing mobile furniture mesh-probe test failure separately from the successful new-house checks.

For the new runtime API, persistent server `.env`, database backups and manual synchronization, see [workspace-sync.md](workspace-sync.md). API-enabled releases use `--sync-api`; a static-only redeployment is rejected once sync is present.

The working house branch is `codex/deploy-furnished-zielonki`, previewed locally at `http://127.0.0.1:5173/`.
The published launcher features **Główny** (`project/zielonki-rear-bath-room`, r80), **architekt** (`project/architekt`, r10), its independent **nowe mpzp** study (`project/nowe-mpzp`, r19), and **paulinka poprawki** (`project/paulina-poprawki`, r15). The MPZP study retains its architect r7 source and draft boundary. House and camper garage now have dark metal roofs, natural and charred timber walls and nominal roof edges flush with the exterior wall faces. The grey floor band is replaced by the dark wall colour. All 12 room dimensions and storey heights match current architect r10, including its corrected 1.40 m living-void frontage. Main roof angles remain 38.8097° / 39.2352° for the house and 37° for the garage, with unchanged shared house ridge elevation. The two indicated ground-floor windows now reach the floor: office 1.50 × 2.35 m and kitchen 2.00 × 2.35 m, with unchanged positions and widths. Its unchanged 6.60 × 6.40 m two-car canopy remains attached at the end of the house. The camper garage is hypothetically 1.50 m from both adjoining property boundaries, parallel to the house. The relocated road gate aligns with the canopy; one straight 6.40 m wide driveway ends there, with no paved connection to the garage. The original emailed survey map was rechecked: tree 503A is restored at its original CAD position, conditionally 2.14 m from the house; the study retains 11 surveyed trees, including two on neighbouring land. Six omitted centres lie within the house footprint. Root/crown protection is not established by this centre-point audit. The living-room glazed gable has a 0.40 m black outer frame, black external side faces and a 1 m recessed timber-lined porch, projected outside the unchanged glazing plane; room geometry is unchanged. Its full 7.64 m² outline is conservatively counted as coverage and excluded from green area. The r14 garden adds a 6 m circular fire court, a conditional 4 × 3 m greenhouse in R3, six raised beds, pedestrian paths, ornamental grasses and 12 fruit-tree locations by the side boundary. The r16 layout moves the fire court slightly towards the house, closes the orchard into a continuous row of twelve trees at 3 m spacing, and compacts the six beds towards the greenhouse with 0.8 m row gaps and a 1 m central aisle. The r19 update replaces the twelve stepping stones and the small detached grass bed below the vegetable garden with lawn, preserving all other landscaping. The r18 enclosure extends to the end of the wide garden and encloses 3189.47 m²; the second 4 m gate retains its position on the left side; the primary 6.4 m gate remains aligned with the canopy. MU biologically active area is 59.57% with a conservative 0.20 m strip excluded under every fence, coverage 26.75%, intensity up to 0.403; the draft MU/R3 line is about 0.43 m beyond the new outline, not a legal setback confirmation. Fire requirements, the relocated road access and the existing covered-parking/window distance issue remain unresolved; the draft is not adopted. Architect r10 and other designs remain independent. Check fresh initialization, existing-workspace migration and shared versions separately from bundled revisions.
It includes the merged `codex/ikea-interior-mobile` editor and all 64 catalogue configurations.
Interior IDs use cryptographic UUID v4 generation on both HTTP and HTTPS. The browser regression fixture also exercises the HTTP case where `crypto.randomUUID` is absent.
The plot now includes [precise editing and measurement controls](precision-editing.md). Run `node scripts/audit-precision-editor.mjs --url <preview-or-public-url>` to verify the desktop/mobile editing and reload flows in isolated profiles.
House interior supports immediate mouse dragging of partitions, openings and furniture. On touch, select an object and choose **Przesuń (Move)** before dragging; ordinary swipes navigate the scene. Before release, run the direct-manipulation and interior browser tests documented in that guide; the scene uses native pointer capture to suspend camera gestures during object edits.
The deployed house is [Mikrus over HTTPS](https://natan203-20203.mikrus.cloud/).
The original [HTTP address on port 20203](http://natan203.mikrus.xyz:20203/) remains available for existing browser workspaces.
GitHub Pages/main remains the separately restored competition submission; deploying this branch does not change it.

## nowe mpzp — wariant 2, 2026-10-20

The launcher also includes the independent `project/nowe-mpzp-v2`, canonical r2, requested from the garden reference image. It preserves the parent r19 buildings and surveyed trees and adds the measured timber terrace, summer kitchen/pergola, pizza oven, round hot tub, sauna, greenhouse/vegetable area and orchard. Four new fixture models are included in the frontend and API schemas. See `project-data/nowe-mpzp-v2/README.md` for dimensions, conditional R3 locations and release verification.

Published code revision: `02e362214e002650048a560e865ae57366f8d867`; shared project version: 1. Public health, exact frontend artifact hash and existing-profile reload/IndexedDB readback passed. Remaining VPS free disk was 428 MB (99% used); preserve database and release backups when addressing capacity separately.

## HTTPS

Mikrus's [automatic subdomain proxy](https://wiki.mikr.us/darmowa_subdomena_dla_vps/) provides HTTPS and certificate renewal for `natan203-20203.mikrus.cloud`. It reaches the application's HTTP port over IPv6. Preserve both published bindings in the server-side Compose configuration:

```yaml
ports:
  - "0.0.0.0:20203:8080"
  - "[::]:20203:8080"
```

Do not install a certificate in the application container or redirect every backend HTTP request to HTTPS: the provider proxy uses HTTP to reach the origin. TLS terminates at the provider; the proxy-to-application connection is HTTP. The deployment script preserves these bindings when updating the existing Compose file.

HTTP and HTTPS are separate browser storage origins. Existing local edits and history do not automatically transfer between them. Keep the original address available for recovery/export; new HTTPS workspaces receive the published projects. Capture and compare actual browser data before a future redirect or storage migration.

HTTPS was enabled on 11 September 2026 without changing application code `8d334e5b8a9db11931a3902df2f6738f791f136f` or canonical project revisions (original r49, front r67, rear r88). The server rollback file is `/root/house-web-mcp/furnished-zielonki/deploy/mikrus/compose.yaml.before-https-20260911T104126Z`. Restoring it with the rollback command below removes the IPv6 binding and disables this HTTPS proxy route.

Validation passed: browser certificate trust and secure context, identical HTTP/HTTPS application HTML, healthy unchanged code revision, and `audit-house-studies.mjs` at 1440×1000, 360×640, 390×844 and 844×390. The audit covers all three projects, reload, fresh storage and migration preserving independent names and tree deletions. Evidence is in ignored `tmp/https-20260911-1243/`.

## Build and verify

Use Node 22.12+ (validated with Node 24). Run `npm ci` after merging dependencies, with the local Vite process stopped on Windows.
Run `npm test`, `npm run lint` and `npm run build` with `BASE_PATH=/` for Mikrus.
Start the normal preview with `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort`.
Vite ignores recovery files in `tmp/`, browser evidence in `output/` and `.playwright-mcp/`; locked browser databases must not stop the development watcher.
Set `APP_URL=http://127.0.0.1:5173` when running `npm run test:interior` against this checkout.
The original separate editor worktree can continue on 5187.

The Projects house icon opens the shared launcher for `Dom duży taras` (r53), `Garaz przód` (existing zielonki v2, r71), and the independent rear-carport design (r92). All three include the 17 emailed-map trees and the distant field outbuilding with its terrace and equipment. Both carport designs include the shortened and narrowed shell, enlarged bathroom/storage and moved guest-room door. The rear-carport design retains parking behind the house, with 4.00 m road clearance and a 0.15 m mapped construction/agricultural boundary margin. Each project is loaded from its own tracked `project-data/` directory and merged against its own immutable baseline. Include all three data/chunks in releases and run `node scripts/audit-house-studies.mjs --url <preview-or-public-url>` for desktop/mobile switching and reload, including migration from saved original r46 and v2 r49 with independent user edits and deletions. Revision numbers are project-local; the geometry worker must accept a lower revision when switching projects or undoing an edit.

The migration audit also seeds rear-carport r49 with an independent house rename and tree deletion before updating to r50. It verifies that both edits survive project switching and reload.

## Publish

The private, ignored `.env` contains VPS_HOST, VPS_PORT, VPS_USER, VPS_PASSWORD,
VPS_SSH_HOST_KEY (algorithm, bit count, SHA256 fingerprint), HOUSE_DEPLOY_PATH,
HOUSE_DEPLOY_PROJECT, HOUSE_DEPLOY_PUBLIC_PORT and HOUSE_DEPLOY_URL.
Never commit it or include it in an archive. Install Paramiko in the Python environment used for deployment.
The existing local copy in ignored `tmp/mikrus-python` can be supplied through `PYTHONPATH`.

```sh
python scripts/deploy-mikrus.py --help
python scripts/deploy-mikrus.py
python scripts/deploy-mikrus.py --revision <validated-commit-sha> --deploy
```

The default command only inspects the service. Publishing packages `dist/` only, verifies the uploaded SHA256,
builds an immutable revision-tagged Nginx image and probes its health and 64-entry catalogue in a separate container.
It then backs up Compose and replaces only the `house-web-mcp` service in the existing project.
If the new service fails its health/revision check, the script restores the previous Compose configuration.
Before uploading, it removes this app's frontend/sync images that no container uses, so the previous release stays available for rollback until the next deploy; build cache unused for 24 h is pruned (cache only); release directories and other services' images are untouched. Build with PowerShell, not Git Bash: Git Bash rewrites `BASE_PATH=/` to `/Program Files/Git/` and produces a blank page. Other VPS services are not restarted.
The script checks the pinned SSH fingerprint and does not log or upload the password.

Check `/health` for the deployed revision and use `scripts/audit-interior-production.mjs --url <public-url>`
to check all model/thumbnail paths and desktop/mobile production flows in isolated browser contexts.
Deployment records are written to the server's `deployment.json` / `deployment.txt` and locally to ignored `tmp/deployment-result.json`.

## Roll back

The deployment record names the exact Compose backup. On the VPS, restore that backup to
`$HOUSE_DEPLOY_PATH/deploy/mikrus/compose.yaml`, then run Docker Compose with the recorded project name:

```sh
docker compose -p house-web-mcp-furnished -f /root/house-web-mcp/furnished-zielonki/deploy/mikrus/compose.yaml up -d --no-build --no-deps house-web-mcp
```

Local and public origins have separate IndexedDB working copies. The published house is now tracked in
`project-data/zielonki/project.json` and included in the build. Before deploying, capture the user's current
workspace, merge its data changes with the tracked project, and follow `AGENTS.md` and
`project-data/zielonki/README.md`. A code merge alone does not capture browser edits.
On startup the application merges published data against each browser's last published baseline, backing
up changed workspaces. Conflicting local changes remain intact beside a separate published version.
Check the house contents (initial recovery: r40, six plants, six garden fixtures, ~40.13° gables)
as well as `/health`; a deployed code SHA alone is not evidence that the intended project was published.

The September 11 release includes the enclosed U-shaped stairs in the rear-carport design and aligned main-roof ridges in both compact designs. Their slopes are 44° and approximately 37.871038°, with eaves at 4.85 m; the original large-terrace design remains r49. Roof regression tests verify the shared ridge and absence of an internal roof sheet.

## WebGL release delivery — 2026-09-11

The renderer configuration is shared between local and production builds; see [rendering modes and reproducible browser checks](rendering-performance.md). Use Vite dev on 5173 for editing and a production preview on 5189 for comparable measurements. Mikrus runs only the built static files; no GPU, X server or Chromium process is needed there.

`deploy/mikrus/nginx.conf` and `deploy/mikrus/Dockerfile` are now tracked deployment inputs. The publisher validates Nginx in its isolated candidate container, precompresses JS/CSS/JSON/WASM/SVG, and retains the immediately preceding build's named asset chunks so an already-open tab can finish loading deferred editors. It preserves the existing resource limits and IPv4/IPv6 bindings.

Hashed `/assets/` files use immutable caching. Model and texture URLs receive a 16-hex content version computed by Vite from the asset directories; only successful versioned responses receive immutable caching. Unversioned model/texture URLs revalidate. Missing assets return 404 with `no-store`, not the SPA HTML. Root HTML and `/health` are never cached. Origin gzip also benefits the direct HTTP address; the provider HTTPS proxy may use Brotli. Rebuilding after asset changes updates the version automatically.

Before publishing, `node scripts/capture-browser-workspaces.mjs --source-profile <actual-profile-directory> --output tmp/<new-capture-directory>` copies known house IndexedDB stores into an ignored recovery directory, verifies source-file stability, and reads the copy without running app migrations. Capture each actual profile independently and compare extracted projects by reference against their own published baseline. A capture is not permission to overwrite a browser working copy.

Disk maintenance during this audit removed 19 redundant upload archives only after verifying every archived file byte against its extracted release. All extracted releases, Docker images, and current/previous upload archives were retained. It reclaimed 827,355,882 bytes; root usage fell from 95% to 93% (about 3 GB free). The remote deletion ledger is `deploy/mikrus/archive-cleanup-20260911.json`. Remaining host-wide disk use is outside this app's release cleanup; do not globally prune other services.

## Triangular garage windows — 2026-09-12

All three current projects use mirrored triangular upper glazing at the garage-facing front-barn gable. Narrow variants fit the glass to the available roof inset. Lower windows/doors and roof geometry are retained. Pre-change snapshots r50/r68/r89 are tracked as before-triangle-windows files; immutable migration baselines stay intact. Release checks cover all 416 unit tests, TypeScript, the production build and the documented browser flows. Actual localhost and Chrome HTTP-origin workspaces were captured and compared before publishing; historical conflicting records remain preserved. See project-data READMEs for provenance.


## Four-part front glazing and aligned kitchen-bedroom windows — 2026-09-12

Projects r53/r71/r92 contain the four front openings and aligned kitchen/bedroom glazing from the user reference photos. Previous canonical snapshots are retained as `before-facade-windows-r52/r70/r91.json` in their respective project directories. Host deletion, independent edits and save/reload are covered by the 429-test suite. Building placement and roof geometry are unchanged. See the project READMEs for browser capture, historical original-workspace conflicts and merge provenance.


## Recessed terrace release — 2026-09-14

User authorized commit, push and Mikrus deployment of the resized rear-carport study r98. Original/front remain r53/r71. The rear roof pitches are now 39.6686478301 and 37.8710376967 degrees with the shared 7.7856938754 m ridge. The carport boundary clearance is 3.01051 m; the separate parking-to-window constraint remains documented in the rear project README.

Pre-release capture: `tmp/recessed-terrace-release/` contains actual localhost and HTTPS IndexedDB exports, a stable capture of the actual Chrome Default HTTP-origin stores, and the comparison report. Local r99 matches canonical r98. Public r54/r72/r93 match the preceding r53/r71/r92 publication. Historical original-project conflicts and Chrome records are preserved, unchanged from the prior release. The two other canonical project files are unchanged. The 14 direct-manipulation/interior browser checks passed.

## Symmetric upper-floor rooms — 2026-09-14

Rear-carport r103 moves the U stair and slab opening against the left wall, narrows the living void by 1.2 m and adds two equal bedrooms with separate hall entrances and a shared bathroom. Original/front remain r53/r71. Previous rear publication r98 is retained in `before-symmetric-upper-r98.json`. Actual localhost, HTTPS and Chrome HTTP captures and comparison evidence are in `tmp/symmetric-upper-release/`. Unit tests (434), production build and the 14 browser manipulation/interior checks pass. User authorized this release on the house working branch only.

## Window-aligned upper-floor layout — 2026-09-14

Rear-carport r114 moves the stairs and opening 70 cm toward the shortened kitchen, aligns a northeast wardrobe beyond the marked bedroom window, places the bathroom beside the stairs with south entry, and gives each child 14.02 m2. Original/front remain r53/r71. Published r103 and local r110 snapshots are retained independently. User authorized commit, push and Mikrus redeployment after viewing the final plan. Actual localhost, HTTPS and Chrome HTTP captures and comparisons are retained in `tmp/stair-window-release/`. All 441 unit tests, TypeScript, production build and 14 direct-manipulation/interior browser tests pass. Public fresh/saved-project and asset audits accompany the deployment evidence in that directory.


## Joined floors and facade corrections — 2026-09-14

Authorized house-branch release: original r54, front r72, rear r119, bathroom alternative r7. All current house designs use a 0.50 m upper slab with preserved living/dining voids, 3.75 m upper-floor elevation and aligned compliant main ridges. Slab contour winding, roof-edge cladding and recessed facade lining are corrected. Three-origin backup/comparison evidence, browser regressions and live audits are retained under ignored `tmp/ceilings-release/`. Earlier project baselines remain immutable and historical conflicts remain recoverable.

## Exterior 2D dimensions — 2026-10-24

The desktop `2D · wymiary` button and mobile `2D` button open a read-only SVG site plan. The plan uses current saved geometry, adaptive measurement labels, zoom/pan and a searchable complete element list. Selection adds edge dimensions and height/diameter details. This is a code-only update: canonical nowe-mpzp-v2 stays r13 and shared version stays 11. Actual Chrome/IAB recovery and baseline-merge comparisons are retained under `tmp/site-plan-20261024/`; UI evidence is under `output/site-plan-20261024/`. Physical phone interaction and survey accuracy are not certified by browser emulation.

PV r14 release on 2026-10-24: deployed code 3e704d6fce60589c0210363c6129c2f12c9bf0ca, shared version12. The 60 × 500 W array moved 1.2 m right and 1.2 m rearward; closest right-boundary clearance is 3.827771 m because existing mature planting was preserved. SitePlan is included. Health/API, frontend and project asset hashes, fresh-origin r14 and existing HTTPS r15 migration/reload were verified. Evidence: tmp/pv-boundary-20261024; details in project-data/nowe-mpzp-v2/README.md. Main/Pages unchanged.

PV two-row release on 2026-10-24: code 38827834af088e2d6fe3b07428a666239f87ecb9, canonical nowe-mpzp-v2 r15, shared version13. Six tables of ten 500 W modules form two rows of three, retaining 30 kWp; gaps are 0.20 m within rows and 1.00 m between rows. New solar-table-10 is supported by the schema, tools, 3D renderer and 2D dimensions. 630 tests, build, API, secret scan, release hashes and fresh/existing browser migration and reload passed. Evidence: tmp/pv-two-rows-20261024; screenshot output/pv-two-rows-20261024/mikrus-two-rows-2d.png. Other shared projects and main/Pages unchanged.

## Side descriptions and dimension lines — 2026-10-24

Published code 30c7ae81df2c138db6a2c0df11d10eae0c80eafd moves the 2D plan descriptions into a separate right column on desktop and mobile. Dimension lines have endpoint ticks, outward offsets and upright values; selection isolates the chosen object's dimensions, with leader lines when text must move around a tight corner. The mobile Opisy button collapses the column. 633 tests, frontend/API builds, secret scan, desktop/mobile browser checks, production health/API and asset SHA256 checks passed. Canonical nowe-mpzp-v2 r15, shared version13 and the actual HTTPS workspace r16 remain unchanged. Fresh and existing workspaces survive reload unchanged. Evidence: tmp/site-plan-dimensions-20261024 and output/site-plan-dimensions-20261024. Physical phone interaction remains unverified; main/Pages untouched.

## Green MPZP boundaries in the 2D plan — 2026-10-26

Published code **b931b7b3e151f7e63fb93b3935a693a7942996c2** displays the existing 06.MNU.8 boundary as a solid dark-green line and the proposed 18.1.MU.1 boundary as a dashed green line. Both reuse the recorded planning geometry; the side legend identifies the road-facing buildable side, draft status and approximate trace. No project entities or migration baselines changed. Canonical nowe-mpzp-v2 remains r15, shared serverVersion13. Actual Chrome/IAB backups and baseline comparisons were retained before deployment. Live IndexedDB was r15 before and after deployment, while the profile export had r16 metadata with identical content.

635 tests, lint/TypeScript, frontend/API builds and secret scan passed. Fresh and existing workspaces match canonical and remain unchanged on reload. All three shared workspaces are unchanged. Public health/API, five frontend asset hashes and project asset match the release. Desktop 1024 × 900 and mobile 390 × 844 screenshots verify both green lines and the legend. Evidence: tmp/site-plan-zoning-20261026 and output/site-plan-zoning-20261026. Rollback Compose: compose.yaml.before-20261026T135823Z. Physical phone interaction and a geodetic survey were not checked; main/Pages untouched.

## 9 November 2026 — architekt 7.11 interior correction

Published code `119e7dbc6113703ce2ef08e567a155efa4e28221`; architekt 7.11 canonical r2/shared version 2. Open white/glass U stairs attach visually only to the pantry wall; the kitchen has black ceiling-height cabinetry, an island and a concealed pantry door flush with the fronts. HTTP/HTTPS health, API readiness, asset hashes, fresh desktop/mobile and saved-r1 migration/reload checks pass. The complete off-host database backup was verified by SHA256 after recovering from SFTP download failures. See `project-data/architekt-7-11/README.md` and ignored `tmp/interior-711-20261109/`. Other projects and garden data are unchanged; main/Pages remain separate.

## 9 November 2026 — architekt 7.11 stair direction and island sink

Published code `23957ab1c033f472d52b08ee8ce6c793f49f3600`; canonical r3/shared version 3. The lower stair flight starts towards the entrance, the upper flight is beside the kitchen, and the sink is on the island. The pantry wall stays at 2.92 m and the upper bedroom partition is preserved as requested. All 643 tests, TypeScript, frontend/API builds, HTTP/HTTPS health, API readiness, asset hashes and fresh desktop/mobile plus captured-project replay with r2 migration/reload passed. Live screenshots were inspected. The complete database backup was verified by size and SHA256 before switching the app. Evidence: `tmp/interior-711-r3-20261109/` and `output/interior-711-r3-20261109/`. Other shared projects, garden and main/Pages remain unchanged.

## 9 November 2026 — architekt 7.11 fitted stair connection and longer island

Published code `f35eaacba23ef54dd9adb6e5bcb841bd2005d42b`; canonical r5/shared version 5. Removed the projecting pantry-wall continuation, extended the flush black kitchen fronts 1.20 m under the upper stair flight, and lengthened the island to 2.45 x 0.90 m while retaining 0.90 m plan clearance to the stair edge at the requested 2.40 m level. The upper bedroom wall and concurrently published r4 window/fireplace changes are retained by a three-way ref merge. All 647 tests, TypeScript, frontend/API builds, secret scan, two editor browser tests, live health/assets and fresh/mobile/migrated browser save/reload checks pass. Live junction screenshots were inspected. A complete off-host database backup was verified before activation. Evidence: `tmp/interior-711-r4-20261110/` and `output/interior-711-r4-20261110/`. Other shared projects, garden and main/Pages are unchanged.

## 9 November 2026 — architekt 7.11 living room and 2.80 m island

Published code `073cd7d0cc649175951ecaf9544fbaaab3f96176`; canonical r6/shared version 6. The approved island is now 2.80 x 0.90 m, retaining a 1.10 m work aisle and 1.60 m to the lower stair flight. The lowest exposed upper-flight underside is 2.4477778 m. The living room follows the supplied architect-plan orientation with a round table, repositioned armchair and TV on a 1.80 m low console. The previous joinery, walls, bedroom partition, window/fireplace, garden and all other projects are preserved. All 649 tests, TypeScript, frontend/API builds, secret scan, live health/assets and fresh/mobile/migrated browser save/reload checks pass. Live screenshots were inspected. A complete 2,116,573-byte off-host database backup was verified by SHA256 before activation; recovery and rollback details are in the project README. Evidence: `tmp/interior-711-living-r6-20261109/` and `output/interior-711-living-r6-20261109/`. Main/Pages are unchanged.

## Independent 12 + 6 stair study — 9 November 2026

`project/architekt-7-11-stairs-12-6` is an independent fork of original architekt 7.11 r6 with its cabinetry retained. It redistributes 18 equal risers as 12 lower / 6 upper and fills only the upper-flight end of the slab opening. Original architekt 7.11, version 2 and other projects remain independent. See [variant geometry and preservation evidence](../project-data/architekt-7-11-stairs-12-6/README.md).

Published on Mikrus: code `73a9eef36d709832f936e11713c7a1a9c883ba2c`, new stair variant canonical r1/shared version 1. HTTP/HTTPS health, API, exact assets and fresh/mobile/captured-project replay with save/reload pass; all five prior shared projects are unchanged. A complete off-host database backup was verified by SHA256 before activation after a disconnected SFTP download was recovered through SSH chunks. Detailed recovery and final browser evidence are in the variant README. Main/Pages are unchanged.


## 10 November 2026 — option A sink towards the window, all six projects

User selected option A after confirming 280 x 110 cm islands in all six current online projects. Sink remains on each island and moves to its window end, x=-0.895 / z=-5.055; the hob stays centred, with 45 cm between the appliance envelopes. Two stools use a 120 cm recess with 38 cm knee depth; 160 cm is cabinet infill. Kitchen working aisle remains 110 cm and dining clearance approximately 94.5 cm. The secondary route behind stools is only 55–60 cm. Sofas, showers, all openings and building/roof geometry remain unchanged.

Canonical revisions: architekt r13; architekt 7.11 r9; stairs 12+6 r4; architekt 7.11 v2 r5; nowe mpzp r22; nowe mpzp v2 r18. Each previous publication is retained in before-window-sink.json. Actual Chrome Default/Profile 1 captures and independent shared snapshots, source https://natan203-20203.mikrus.cloud, are retained in tmp/window-sink-all-projects-20261110. Original browser stores are not overwritten. See each project README for exact dimensions and provenance.

Published option A release: code **9edd24c8227925aba89c028a049395d6c4a1523b**; architekt-7-11-v2 canonical r5/shared v5; architekt canonical r13/shared v9; architekt-7-11 canonical r9/shared v9; architekt-7-11-stairs-12-6 canonical r4/shared v4; nowe-mpzp canonical r22/shared v18; nowe-mpzp-v2 canonical r18/shared v16. All nine release assets and six shared projects match exact readback. 18 live fresh/existing/mobile checks pass, including reload and no page errors. Verified database backup SHA256 2366fe87d4d033df690710b0ea317f581a6a23aa16895ec1fee974a5255adb74; rollback /root/house-web-mcp/furnished-zielonki/deploy/mikrus/compose.yaml.before-20261110T100422Z. Full evidence is retained in tmp/window-sink-all-projects-20261110/.


## 90 cm island-to-window clearance — 10 November 2026

All six current projects move the island assembly 18 cm towards the dining room, preserving 280 x 110 cm and the A layout. The gap from the island end to the room-side window-wall face is 90 cm; kitchen working-side width stays 110 cm. The older architekt/nowe-mpzp/nowe-mpzp-v2 layouts have a constrained 45.8 cm diagonal gap to the first stair tread; this is not a comfortable passage. Sofa/dining clearance and all other furniture remain unchanged. Canonical revisions: nowe-mpzp-v2 r19; nowe-mpzp r23; architekt-7-11-stairs-12-6 r5; architekt-7-11 r10; architekt r14; architekt-7-11-v2 r6. Previous publications are preserved as before-island-window-gap-90.json; source origin, actual-profile recovery and independent merge decisions are documented in each project README and tmp/island-window-gap-90-20261110/.

Published 90 cm window-clearance release: code **d92241df5cd06dc30abfd0eca50f89aa8005b3b8**; nowe-mpzp-v2 canonical r19/shared v17; nowe-mpzp canonical r23/shared v19; architekt-7-11-stairs-12-6 canonical r5/shared v5; architekt-7-11 canonical r10/shared v10; architekt canonical r14/shared v10; architekt-7-11-v2 canonical r6/shared v6. All nine release assets and six shared projects match exact readback. 18 live fresh/existing/mobile checks pass, including reload and no page errors. Verified database backup SHA256 f8bd91f8ade59d2e14a001a50c56d1da0a065c38d8105231da82b340c311e662; rollback /root/house-web-mcp/furnished-zielonki/deploy/mikrus/compose.yaml.before-20261110T103845Z. Full evidence is retained in tmp/island-window-gap-90-20261110/.

The actual-profile merge audit covered 15 saved workspaces against their own published baselines across Chrome Default and Profile 1 origins. No independent content edits, missing baselines or conflicts were found; original browser storage remained untouched. Evidence: tmp/island-window-gap-90-20261110/browser-merge-audit.json.


## Common exterior from nowe mpzp — wariant 2 — 10 November 2026

All six current designs now use the selected v2 r19 exterior: site/landscape, garage at the road and larger carport. Each main house retains its complete local geometry, roof, stair and interior while its world anchor matches the selected plot layout. The identical parter footprints keep attached decks and accesses aligned. Five target projects change independently; source nowe-mpzp-v2 stays r19/shared v17. Canonical revisions: architekt-7-11-v2 r7; architekt r15; architekt-7-11 r11; architekt-7-11-stairs-12-6 r6; nowe-mpzp r24; nowe-mpzp-v2 r19. Each preceding publication is preserved in before-exterior-v2.json; immutable migration baselines remain unchanged. The selected source's omissions and draft-plan/conditional-location caveats remain. Actual-profile recovery, independent merge checks, geometry and release evidence: tmp/all-projects-exterior-20261110/. See individual project READMEs for exact translations and roof/junction calculations.

Published common-exterior release: code **5bdad43e7cb25b440c9e6ddee5c7814396e51c23**; architekt-7-11-v2 canonical r7/shared v7; architekt canonical r15/shared v11; architekt-7-11 canonical r11/shared v11; architekt-7-11-stairs-12-6 canonical r6/shared v6; nowe-mpzp canonical r24/shared v20; nowe-mpzp-v2 canonical r19/shared v17 (unchanged source). All nine release assets and all six shared workspaces match exact readback. 18 local and 18 live fresh/existing/mobile checks pass, including exterior rendering, reload and no page errors. The 15-workspace actual-profile merge audit found no independent edits or conflicts. Verified database backup SHA256 868083f15004aeb52662b23307ef84521842eecbf3f7b31f7e97c70641a96fde; rollback /root/house-web-mcp/furnished-zielonki/deploy/mikrus/compose.yaml.before-20261110T120252Z. Full evidence: tmp/all-projects-exterior-20261110/. Main/Pages were not changed.


## 10 November 2026 — consolidated 7.11 catalogue

Current launcher and shared list retain only project/architekt-7-11, canonical r12. Interior → Schody selects three layouts and the optional cabinet. Five previous active identities are reversibly archived without deleting their data; fresh launchers no longer initialize them. See project-data/architekt-7-11/README.md and project-data/ARCHIVE.md. Recovery/release evidence: tmp/unified-stairs-20261110/.

Verified release: code **438337720a425d3a56989dde852e4fc539d43415**. Canonical **r12** and shared **v12** remain unchanged. All six active/archived shared workspaces match their pre-release snapshots exactly. HTTP/HTTPS health, API and 14 exact frontend asset comparisons passed. All 711 unit tests, TypeScript, frontend/API builds and secret scan passed. Desktop, mobile and a saved-classic compatibility replay each show exactly two choices, no classic button, a working cabinet switch and stable save/reload, locally and on the public release. Browser interactions use isolated local storage with shared writes blocked; API snapshots are checked separately. Actual Chrome Default/Profile 1 captures were compared against their own baselines (15 saved projects, no independent edits).

Complete off-host database backup: 3828945 bytes, SHA256 b0f7abe86f42b43fdb9c7321615a52d958d6077749b87162e12f7e75b1c3df93. Rollback: /root/house-web-mcp/furnished-zielonki/deploy/mikrus/compose.yaml.before-20261110T132708Z. Evidence: tmp/remove-classic-stairs-20261110/; screenshots: output/remove-classic-stairs-20261110/.


## Verified four-winder publication — 10 November 2026

Published code **bfe5bab21e9e04b1828c4a2b8db89a633232bce7**, canonical **r15**, shared **v14**. HTTP/HTTPS health and sync API readiness passed. All 14 live frontend assets match the validated build byte-for-byte. Exact shared readback confirms the selected four-winder geometry, 240 cm carcass/292 cm fronts and preserved oak ceiling/side-wall finishes. Five archived shared projects remain byte-for-byte unchanged.

All **725 tests** in **131 files** pass on the final merged tree; TypeScript and frontend/API builds pass. Four local and four public browser scenarios pass: desktop, mobile, saved-r12 migration and saved-r14 migration. Checks cover three visible choices, no classic choice, cabinet off/on, layout switching, save/reload, desktop undo/redo, and no browser page errors. UI tests use isolated storage with shared writes blocked; separate API reads verify production data. Final actual-profile captures preserve the accessible historical browser records without modifying them; unavailable current browser UI is not claimed as directly tested.

Final geometry has no schema/domain validation errors. Recomputed main roof angles remain **40° / 40.4037944318°**, with common ridge **8.3515110708 m**; roof/storey geometry is unchanged. Lower slab-edge clearance is 2.235789 m from the nosing line. Fronts conceal the upper stair from the kitchen; the hall entrance remains open, as described in the design analysis.

Complete off-host database backup: **3905507 bytes**, SHA256 **b5fe3c950bfdae64d622bc5b173e54dfa575f38c0bd441d8f38f0b65eee80b8e**. Recovery copy: primary `tmp/winder-release-20261110/house-sync-20261110T142922Z.dump`. Rollback Compose: `/root/house-web-mcp/furnished-zielonki/deploy/mikrus/compose.yaml.before-20261110T142711Z`. Evidence and public screenshots: `tmp/winder-release-20261110/` and `output/winder-release-20261110/`; additional test/build logs remain in the isolated winder worktree. The house deployment branch contains the release; main/GitHub Pages are unchanged.

### Transparency publication verified, 10 November 2026

Published runtime: `f418db1eb28445a3e8f357fe905be10c19e7520e`. At publication both HTTP/HTTPS report this revision and a ready sync API; 15 frontend artifacts match the frozen release manifest. Public fresh desktop, mobile touch and captured-existing replay pass transparency/restore/reload checks; the independent furniture deletion and 24 historical project/baseline records survive. A separate browser with real API reads confirms published r15 without attempted shared writes. All six shared workspaces remain unchanged (active project r15/server v14), as do 64 original Chrome records. No browser errors were observed. The subsequent retained-tree changes in the shared checkout are independent of this runtime-only release.

Database recovery: `C:\Users\WBW\Documents\ChatGPT\Web_MCP\tmp\house-sync-20261110T152822Z.dump` (3981972 bytes; SHA-256 `c06a889e0dc8a4e704b325a375e3d4f9d5e354a57f712e16d1b07be410ac00e5`). Rollback compose: `/root/house-web-mcp/furnished-zielonki/deploy/mikrus/compose.yaml.before-20261110T152625Z`. Evidence: `tmp/transparency-release-20261110/`; screenshots: `output/transparency-release-20261110/`. GitHub Pages/main was not changed.

### Full hiding verified online

Published runtime `32189bb812160dc3d3e683ab94523766ec08483e` is verified on HTTP/HTTPS, with 15 frontend artifact hashes matching the frozen local build. Public fresh desktop, touch mobile and captured-existing replay all pass hiding/restore/reload checks; the independent deletion and historical records survive. Real API browser reads confirm the unchanged published r17 project (shared v15), with no attempted shared writes or page errors. All six shared workspaces and 64 original Chrome records remain unchanged.

Recovery: `C:\Users\WBW\Documents\ChatGPT\Web_MCP\tmp\house-sync-20261110T154655Z.dump`; SHA-256 `780db5cb3df4f11b809fee286bde270680543f3c5bb99f1a31ebc7f50c384897`. Rollback compose: `/root/house-web-mcp/furnished-zielonki/deploy/mikrus/compose.yaml.before-20261110T154502Z`. Evidence: `tmp/transparency-100-release-20261110/`; screenshots: `output/transparency-100-release-20261110/`. Main/Pages unchanged.

### Exterior oak publication verified

Runtime `78dbdf82a347cc0a26cc84848b9b629028c99860` is verified on HTTP/HTTPS; 15 frontend artifacts match the frozen release manifest. Fresh desktop, touch mobile and captured-existing replay pass public restore/reload checks with the independent deletion and archived records preserved. Four public exterior camera views (both sides, desktop/mobile Fast mode) show the horizontal oak wall and ceiling lining through the glazing. Real API reads confirm unchanged r17/shared v15, with no attempted shared writes or browser errors. All six shared workspaces and 64 original Chrome records remain unchanged. The 100% temporary-hiding feature remains included and verified.

Database recovery: `C:\Users\WBW\Documents\ChatGPT\Web_MCP\tmp\house-sync-20261110T160505Z.dump`; SHA-256 `b65d7d53285100bec9a1e9f4fc681f1348fbf6d451f5582e9bf5e476ab14d121`. Rollback compose: `/root/house-web-mcp/furnished-zielonki/deploy/mikrus/compose.yaml.before-20261110T160309Z`. Evidence: `tmp/oak-exterior-release-20261110/`; inline-viewable screenshots: `output/oak-exterior-release-20261110/`. Main/Pages unchanged.

## 2 December 2026 — separate Architekt 7.11 entrance recess

The launcher adds `project/architekt-7-11-wneka-wejsciowa` as an independent r1 from the approved local Architekt 7.11 r22. Its timber-lined entrance recess measures 0.600 × 12.010 m. The existing published parent and flush-eaves variant keep their identities. Source, captured browser origins and recovery details are in `project-data/architekt-7-11-wneka-wejsciowa/README.md`.
