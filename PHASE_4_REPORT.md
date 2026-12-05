===== FINGER FIGHT PHASE 4 REPORT BEGIN =====

A. BASELINE

- Starting version: 0.2.65-prototype, code 76.
- Starting commit: 14323b4.
- Final version: 0.2.66-prototype, code 77.
- Final commit: this report's containing commit. `git log -1 --format=%h -- PHASE_4_REPORT.md` identifies it.

B. DEVELOPER IDENTITY

- Personal information discovered: a legacy author address in reachable Git commit metadata, historical local paths and legacy GitHub/Worker namespace identifiers. No residential address, telephone number or personal photograph was confirmed by this scoped review.
- Public identity: Finger Fight, Phoenix Padzler Labs, phoenixpadzlerlabs@gmail.com.
- Removed information: the checked-in absolute Android tool path. About and the notices use the approved public identity.
- Remaining exposure: hosted files and legacy service namespaces are still publicly reachable. Build dependency email markers and upstream WASM build paths were observed. The history was preserved.
- Required owner decisions: approve dedicated hosting and eventual identity migration. A migration must preserve or update OAuth origins and redirects, WebAuthn RP scope, CORS, Android App Links and existing invitations. Required public legal contact disclosures are for P08.

C. SECRETS AUDIT

- Repository: redacted pattern scan of 610 tracked files, review of local release input categories and package allowlists. Local debug signing material and native Google client configuration are ignored.
- Git history: scoped scan of 2,157 reachable blobs before the P04 commit. Legacy developer metadata and machine paths are recorded separately from credentials.
- Android artifacts: inspected 856 entries in the debug APK and 857 in the unsigned AAB, including manifest, configuration, bundles, native code, images and audio. Android debug is intentional, cleartext is disabled, and no microphone permission was listed. Release has simulator entry points removed.
- Web exports: inspected the 158-file staging tree and sampled the hosted site read-only. The hosted site served backend source/schema, build files and developer-enabled JavaScript. The staged export uses an allowlist and has simulator code removed.
- Findings: no confirmed production secret in the scoped scan. Firebase public client configuration and service identifiers are tracked separately from secrets. No EXIF/XMP markers identified by the scoped raster check.
- Remediation: tightened ignore rules and artifact verification. Public hosting must move to the allowlisted export in an approved deployment.
- Required credential rotations: none identified by confirmed evidence. Revocation procedures are in SECRETS_AUDIT.md should an actual exposure be found.

D. DEPENDENCY LICENSING

- Components inspected: MediaPipe Tasks Vision 0.10.14, Google’s pinned full float16 hand model (separately), PeerJS 1.5.5 and bundled dependencies, Capacitor, AndroidX, Kotlin, Firebase, Play services, Worker auth/build libraries, upstream CDN assets and platform fonts. The inventory includes the npm locks and 96 external Gradle runtime coordinates.
- Verified licences: Apache-2.0, MIT, BSD-3-Clause and ISC among inspected upstream components. Google’s model-specific documentation and the pinned download identify the hand model separately from the software release.
- Attribution requirements: retain texts and copyright notices, document modifications to PeerJS, and retain asset attribution and licence evidence.
- Commercial-use restrictions: the reviewed permissive components allow use subject to their terms. Google SDK binaries and hosted services carry separate provider terms.
- Unresolved licences: exhaustive native/transitive and MediaPipe/WASM embedded notice coverage remains open. Distribution terms for assets flagged in the provenance audit still require review.

E. ASSET PROVENANCE

- Original assets: fighter and puppet recipes, skeleton styles, emotes, victory poses, interface and launcher art.
- Procedural assets: foreground geometry, particles, sound effects and nine arena tracks.
- AI-generated assets: arena art with prompt provenance in assets/arenas/README.md.
- Licensed third-party assets: five arena tracks credited to their OpenGameArt CC0 author entries. No bundled third-party font located.
- Unresolved assets: Matrix-inspired costume and likeness, recognisable toy/claw/gauntlet motifs, external promotional artwork and eventual product-name clearance.
- Replacements: no incompatibility established that warranted an asset replacement in P04.

F. LICENCE NOTICES

- Android implementation: Profile → App settings → About Finger Fight → Open-source licences. Text loads from the local package.
- Web implementation: the same view and standalone THIRD_PARTY_NOTICES.txt in the staged export, included in the offline shell.
- Required notices: licence texts, copyright and source attribution for identified distributed components and music. No Finger Fight source licence was assigned.
- Remaining issues: verify native/WASM notice completeness and replace the live public package only through an authorised deployment.

G. DATA INVENTORY

- Local data: camera frames, tracking landmarks, camera preferences, session/checkpoint data, cosmetics, statistics and diagnostics.
- Backend data: accounts, sessions, profiles, friends, invitations, blocks, admitted matches, confirmed results, notifications, reports, restrictions and relay accounting.
- Peer-transmitted data: match/gesture and pose data, cosmetic settings, emotes and per-match signalling. Private friend snapshots exist behind an approved directional permission protocol. Production photos stay disabled and random/async matches remain synthetic-only by policy.
- Third-party data: connection metadata, OAuth/passkey identity where applicable, push subscription/device details and TURN activity. No dedicated analytics SDK was identified in the scoped game shell.
- Retention: camera and snapshot buffers are transient. Backend and local retention/deletion mechanisms and gaps are mapped by category in DATA_INVENTORY.md.
- Deletion: clear app/site data for local records and use feature-level revocation or controlled backend procedures for hosted records. Policy and full account deletion review are open.
- Outstanding privacy concerns: complete P02 remote image tests, production switches and data retention verification before the P08 declaration.

H. FREE-TIER FOLLOW-UP

- TURN credential cap: 1,000 issuance reservations per configured monthly window in D1. Both relay routes share it. Failed mint attempts can consume reservations.
- Credential reuse: qualified same-match/same-account sessions can reuse credentials and live ICE configuration. A rematch can reuse it when the scope is still valid.
- Renewal behaviour: ten-minute TTL, reuse until one minute before expiry. Reload, expired credentials or a new admission can require a new issuance. The 700 GB application admission cutoff is independent.
- Owner dashboard instructions: use Cloudflare Billing → Subscriptions and Billable Usage, then Realtime → TURN for account-wide usage and active keys. FREE_TIER_OPERATIONS.md specifies the switches, verification and emergency procedures.
- Remaining financial exposure: the provider's shared 1,000 GB Realtime allowance and published post-allowance rate are separate from app caps. Existing allocations and stale analytics prevent a guaranteed zero-overage claim. Account-specific billing configuration was unavailable.

I. TEST RESULTS

- Application suite: 527 passed, 0 failed. Includes CPU, privacy, random matchmaking fixtures, Lightning, result replay, cosmetics and Quick Emotes.
- Backend suite: 71 passed, 0 failed. Includes isolated reporting/blocking, matchmaking and relay-budget fixtures. Backend source unchanged in P04.
- Release artifact inspection: signed debug APK, unsigned AAB, staged web export and redacted secret/PII scans. Packaged CPU smoke completed with a simulated camera, zero remote attempts and zero signalling peers.
- Regression tests: real Firefox at 500 × 786 CSS pixels checked rendered menu/lobby, CPU play, opposite player roles, rematch startup, Lightning, modal top layer, dismissal, report reason reset, simulated account change, lobby reset, About and notices, and two rendered results fighters with a sticky cast column. The moderation action used fixture players. Screenshots are in artifacts/p04. Local native WebRTC harness seed 73921 completed one normal match and one fault-injected rematch. A one-second countdown interruption recovered in 2.754 seconds in that run.
- Physical device coverage: the owner reported CPU, Lightning, camera startup/switching, missing hand, Chameleon/Ghost, Quick Emotes, victory animations, background/reopen and airplane-mode CPU passes on 0.2.65. This evidence predates the fixes.
- Unverified checks: installing/running 0.2.66 on Android hardware, live reporting between two phones, production TURN, physical privacy and crossplay. No new 200-match campaign was run because live networking was unchanged.

J. BUILD

- APK version: 0.2.66-prototype, code 77. Existing debug package and key. Android compile and target SDK 36, minimum SDK 24.
- APK location: /sdcard/Download/FingerFight-0.2.66-install.apk.
- Build result: Gradle debug APK, package verifier and signature verification passed. Unsigned AAB built for inspection with release tooling exclusions and without Firebase app configuration. Release package registration/signing is for P07.
- Documentation updated: PROJECT.md, HANDOFF.md, DECISIONS.md, RELEASE_CHECKLIST.md, ANDROID.md, FREE_TIER_OPERATIONS.md, this report and the five audit/inventory documents plus THIRD_PARTY_NOTICES.txt.
- Code changes: index.html, css/style.css, js/main.js, js/fighters.js, sw.js, Gradle config and export/verification scripts. Generic card CSS previously forced a closed dialog to display. The modal now uses explicit native modal visibility and account/navigation cleanup. Results art now uses an explicitly sized viewport in the sticky cast column. Role text explicitly identifies the opponent. “Offensive gesture detected” preserves the existing detection logic.

K. RELEASE CHECKLIST

- P01: IN PROGRESS. Keep the physical multiplayer and recovery matrix open.
- P02: IN PROGRESS. Keep production photos disabled and physical data-flow verification open.
- P03: IN PROGRESS. Peer-driven architecture retained. Staging, physical relay and moderated production service verification remain open.
- P04: IN PROGRESS. Locally built and tested candidate. Public hosting, transitive notices and asset rights clearance remain open.
- P05: IN PROGRESS. Local moderation implementation and rendered dialog verified. Physical moderation and policy gates remain.
- Outstanding release blockers: Android validation of 0.2.66, unresolved notices/rights, outdated public export, physical multiplayer/privacy checks, and the work tracked under P05/P07/P08.
- Recommended next phase: P05 alongside closure of the P04 release blockers.

L. HONEST LIMITATIONS

- What was not inspected: private Cloudflare and Firebase billing/settings, unfetched Git refs, external Play listing material, or absolute legal rights in inspired designs.
- What was not verified: real-device 0.2.66 modality, real camera or online moderation, active production quotas, crossplay and provider data retention. Browser tests used synthetic input.
- What requires owner approval: hosting rollout, account/domain migration, production signing/configuration, credential rotation if indicated, and any production or billing changes.
- Remaining risks: stale public files, unresolved rights and notices, relay budget exposure and physical multiplayer/privacy gaps. No production deployment, billing change, photo feature enablement, identity transfer or history rewrite was performed.

===== FINGER FIGHT PHASE 4 REPORT END =====

## Coordinated staging follow-up

The owner retained the repository, account, identifiers, subdomain and
peer-driven play. Version 0.2.67-prototype is on an isolated staging Worker with
its own D1, runtime asset allowlist and separate Android staging package. See
[STAGING_PLAYTEST.md](STAGING_PLAYTEST.md) for the browser URL, deployment
operations and physical matrix. Staging uses guest and passkey identities
without production Google or push configuration. Production was unchanged.

Extended native and WASM notices and recorded remaining build provenance
limitations. The former Matrix-labelled preset is now Circuit runner.
The paired SQLite fixture dropped from 44 to 40 changed rows. At 2,500 pairs
per day that models 100,000 logical changes before D1 index writes or other
traffic. Stage has a revised 160,000 monthly TURN issue ceiling with relay off.
School pilot conditions are recorded separately in SCHOOL_PILOT.md.
