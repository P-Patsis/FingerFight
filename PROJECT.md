# Finger Fight

Finger Fight is a camera-input fighting game for Android and the web. The controller is in [js/main.js](js/main.js). Camera capture and MediaPipe are in [js/hands.js](js/hands.js). Round scoring is in [js/logic.js](js/logic.js). The Android shell bundles the web application with Capacitor.

Private live matches use the bundled PeerJS client for signalling and WebRTC data channels for gameplay and pictures. Cloudflare supplies temporary TURN credentials and handles accounts, friends, invitations, asynchronous games and confirmed result transcripts. Live rounds and private recovery checkpoints are client-owned. The deployed Worker cannot reconcile divergent live snapshots.

- [Handoff and fault matrix](HANDOFF.md)
- [Multiplayer architecture](MULTIPLAYER.md)
- [Project decisions](DECISIONS.md)
- [Android build and signing](ANDROID.md)

Run the application suite with `npm test`. See the handoff for the separately runnable native WebRTC campaign and deployed relay checks.

The 0.2.59 match preview composites the local video and puppet into the same canvas used by live tracking. Lightning uses a timed warning, illustrated challenge, chant, acquisition, reveal and combo presentation. The match still settles the result independently of images, audio and animations.

Quick Emotes are best-effort reactions in the lobby, fight and results. They use the authenticated peer channel with no effect on round timing or scoring. Practice can display local reactions.

The 0.2.61 presentation layer adds arena-themed viewfinder states, an electrical Lightning override, a one-pass chronological results replay, and selectable victory choreography. The fighter outcome and frame effects consume existing state transitions. Victory preferences use the fighter look payload and local cosmetic storage.

Pre-release Phase 1 findings and local evidence are in [PHASE_1_REPORT.md](PHASE_1_REPORT.md). The [release checklist](RELEASE_CHECKLIST.md) tracks the production gates. The 0.2.62 candidate uses drawn poses for network matches and retains local camera photos in CPU practice.

The 0.2.63 P02 candidate adds optional camera snapshots for signed-in, accepted friends in tracked live private matches. Sharing and receiving are separate, account-scoped preferences. The Worker switch defaults off. The public site and production Worker were not updated during P02. Random and asynchronous matches use synthetic hands. See [PHASE_2_REPORT.md](PHASE_2_REPORT.md) for the boundary, test coverage, and rollout order.

The 0.2.64 candidate adds an opt-in Worker/D1 live authority endpoint for isolated staging, bounds the PeerJS receive parser, and gates development features in release exports. The shipped game controller still uses the legacy live protocol. The new service and the release exports have not been deployed. See [PHASE_3_REPORT.md](PHASE_3_REPORT.md) and [SECURITY_THREAT_MODEL.md](SECURITY_THREAT_MODEL.md).

P03B retains peer-driven live play and the £0/month Cloudflare target. The 0.2.65 candidate adds negotiated peer commitments, match-bound reports and relay leases, and stops post-pair queue polling. P03 authority remains dormant. See [PHASE_3B_REPORT.md](PHASE_3B_REPORT.md) and [FREE_TIER_OPERATIONS.md](FREE_TIER_OPERATIONS.md).

### P04 distribution audit

Candidate 0.2.66-prototype, Android version code 77. Profile App settings now
contains About and offline third-party notices. See PHASE_4_REPORT.md,
PERSONAL_INFORMATION_AUDIT.md, SECRETS_AUDIT.md, THIRD_PARTY_INVENTORY.md,
ASSET_PROVENANCE.md and DATA_INVENTORY.md. The staged web export and Android
release bundle are separate from the existing hosted site. Live gameplay
continues to use the accepted peer architecture.

### Android playtest regression fixes

0.2.66 separates native report-dialog display from generic layout CSS, clears
the dialog on lifecycle and account changes, and makes the results fighter
viewport explicit inside the sticky player column. The two role labels now
identify the local and opposing player separately. The offensive gesture
text changed without changing recognition.

## P04 closure staging

0.2.67-prototype is the isolated staging candidate. Both browser and Android target the staging Worker and D1. The staging APK has a separate package and link scheme. See [STAGING_PLAYTEST.md](STAGING_PLAYTEST.md) for deployment, paired-device tests and diagnostics.

## Android feedback and staging 0.2.68

Results retain stable references to both fighter rigs while replacing round
cards. Victory and defeat have independent animation state and loser arms
settle down. Results link to the real fighter and puppet editors. CPU pause
uses the existing deadline queue and freezes input timing. Online play
continues on the peer clock. Combat roles follow the scoring rule: the
guesser attacks and the pointer defends. Lightning offers five seconds with
CPU and mutually capable peers, with three seconds for legacy peers.

Sound settings keep master volume and add separate local music, effects and
announcer levels. The app includes a new Lightning loop and 135 locally
generated Ogg voice clips. See assets/audio/CREDITS.md.

## Android staging 0.2.69

Setup separates the mixer, privacy, account and About views. The menu arena is
chosen once per launch and kept separate from the saved gameplay arena. The
combat HUD uses prominent role badges, a matching ground light and a round-start
callout. Lightning's SHOOT announcement clears before the timer is shown.
Audio diagnostics expose context state, mixer routing, suppression, decode and
schedule events. The candidate excludes rejected Flite assets. The announcer
stays off while the separately delivered recorded samples are reviewed.

## Android staging 0.2.70

The owner confirmed audible countdown ticks and combat impacts on 0.2.69.
Lightning now shows live recognition and accepts changes throughout its existing
five-second acquisition. Commitment is chosen at the shared deadline, using
finger-chain geometry and a short bounded recognition history. The game logs
aggregate classification diagnostics without retaining landmarks in the export.
The audio mixer and peer gameplay protocol are unchanged.

The staging-only announcer audition uses existing licensed samples. Selection is
stored locally in the audition page. Gameplay announcer playback stays off pending
owner approval.

## 0.2.71 input registration

Normal rounds and Lightning retain the last accepted selection for the current
acquisition. Camera uncertainty changes the feedback without clearing the selection.
Setup includes local Gesture practice with both input modes and a five-second test.

## 0.2.73 staging

RPS uses the normal extension states from image landmarks, with geometry as
supporting evidence and a short confirmation for opposite or weak changes.
Gesture Practice exposes same-frame diagnostics and explicitly recorded local
landmarks. Standalone live RPS uses existing peer commitments and is separated
from Finger Fight in the staging queue.

## 0.2.74 staging

The lobby exposes Game mode and Play mode above Settings. Active Games uses the
existing authenticated turn-based service. Turn-based RPS uses the same score
rules as Lightning and stores only hidden gameplay values and resolved outcomes.

## 0.2.75 staging

Lightning and standalone RPS use Mummy Wrap, Meteor Crush and Phantom Slice.
Final Combo is an optional five-second live victory challenge. Match scoring is
recorded before it opens. CPU uses the bundled camera pipeline and effects.

## 0.2.76 staging

Standalone RPS shares the Lightning gesture protocol and signature attacks
while using numbered rounds, arena lighting and arena music. Final Strike is
the new display name. Match defaults are local and stored by game mode.

## 0.2.77 staging

Lobby customisation tiles own their shortcut footers. Round numbers and role
instructions precede acquisition. Signature attacks own their fighter transforms,
and Final Strike has a separate preparation interval.

## 0.2.78 staging

The [Animation Review Studio](https://fingerfight-stage.fingerfight-ppatsis.workers.dev/animation-preview/) uses the game rigs, scenery and animation controllers without a match, account or camera. Reviews stay in the browser until exported. Menu soundtracks follow the session arena, independently from match music preferences.

## 0.2.79 staging

Wide desktop matches place the two hand viewers alongside the arena. Desktop results place Round 1 directly beside the sticky player identities. Computer matches select a validated fighter preset and personality once per match. Standalone RPS offers A (4s then 3s), B (4s then 2s), and a fixed timer under Match Rules.

## 0.2.80 staging candidate

Viewport-driven match presentation uses compact portrait, compact landscape, medium and wide profiles. The wide profile keeps equal camera panels beside the combat lane. Static Hand Appearance renders independently of camera permission. Camera diagnostics distinguish stream acquisition, playback, missing frame progress and inference failures.

## 0.2.81 gameplay recovery

Cold camera startup has its own bounded first-frame budget. Live RPS displays the current observation separately from the accepted input. Final Strike uses 1–5 for Finger Fight and named gestures for standalone RPS. Optional in-match diagnostics export recent numeric observations and rejection reasons.

## 0.2.83 staging

The title arena rotates when returning to the main menu and sets the menu soundtrack. The lobby action is inside the VS panel. The match tracker stays warm between matches and lobby permission probing overlaps tracker preparation while the existing rendered-camera readiness gate remains in force.

## 0.2.84 staging

Final Strike tolerates irregular inference and brief ambiguous reads while retaining fresh observations, a 250 ms hold and the six-second challenge. The results identity panel covers both rows and the finishing-move caption. Music selector volume shares the app mixer. The Arena selector can pin a concrete title-screen arena and its soundtrack independently of match settings. Title controls use a consistent viewport anchor, including in Space Station.

## 0.2.86 staging recovery

The recovered presentation candidate reuses the lobby mode button styling in random search, compacts the mobile lobby with Start Fight in the VS panel, and uses matching carousel and sticky identity colors with the existing edge fade. The source was pushed and released to staging, and the signed APK is in Android Downloads. The integration archive and verification evidence are tracked in HANDOFF.md.

## 0.2.87 staging animation release

Standalone RPS uses the approved gesture-specific attacks. Lightning keeps its three original signature moves with their approved choreography and cues. Final Strike selects from the approved finishers after the current challenge succeeds. The Animation Review Studio exposes the same playback code, with Piano Drop V5 and a local Ghost Hand camera preview available for acceptance. Staging and the signed Android APK are delivered. See HANDOFF.md for verification and the remaining physical checks.

## 0.2.88 staging combat presentation

Approved combat playback owns the rig's SVG pivots. The local camera shows observed input and any retained selection together in a compact strip. The viewfinder only shifts into available portrait clearance. Results name the presentation that ran. Final Strike challenges retain their interaction, then clear round previews and instructions before the finishing and victory animations. Staging and the signed Android APK are delivered.

## 0.2.89 staging

Embedded Lightning and standalone RPS share the approved gesture attack catalogue. Peer capability negotiation retains the previous embedded signatures for 0.2.88 peers. The existing native WebRTC harness can run one interactive staging opponent or a bounded four-client campaign. Random-search feedback identifies the admission or relay failure separately from a search with no assignment.

Staging 0.2.89 serves `eb51fb2`. Signed Android staging APK version code 100 is in Android Downloads. The four-account campaign findings and bounded rerun command are recorded in HANDOFF.md.

## 0.2.91 staging

The engineering opponent uses one synthetic hand observation for recognition and puppet capture. Its Final Strike modes exercise the normal camera challenge. Private room feedback distinguishes signalling problems, an interrupted link, and an inconclusive rejoin. The Arena toolbar, primary menu spacing, Hand Appearance sizing, navigation reachability and results carousel were corrected from the physical playtest findings.

## 0.2.92 staging

The title illustration stays below menu controls and pauses while the room-code input is focused and the visible viewport is reduced. Midnight Express projects the existing painted wagon roofs into the moving menu scene. Camera feedback emphasises the current observation and labels retained input separately. Standalone live RPS draws its rhythmic calls from the existing acquisition deadline and uses the effects mixer.

## 0.2.93 final combat presentation

Staging integrates the approved V9 sparring and V1 Finger Guess packages. The API and peer-driven gameplay continue to resolve rounds as before. Both staging peers derive presentation choices from existing shared state. A peer missing the paired-combat capability uses the established legacy presentation.

[Master roadmap](ROADMAP.md) tracks implementation, verification and physical release acceptance separately.

## 0.2.94 combat presentation

Midnight Express uses the shared menu exchange poses with train roof traversal. The existing acquisition schedule drives the Finger Fight introduction and the start of live sparring. Match fighters share a viewport-dependent size and the same sole-aligned rig across presentation controllers. Camera feedback separates current observations, retained selections, committed input and camera faults.

## 0.2.95 camera-priority combat presentation

The paired sparring renderer uses cached SVG geometry and adapts decorative cadence to browser and camera workload. Midnight Express uses the shared decorative knockout and challenger lifecycle while fitting motion to the moving wagons. Recorded announcer cues use a bounded event queue and the existing graphics. FF-089 visual design and Announcement Review Studio development are deferred to the Animation Agent for owner approval.

## 0.2.96 combat continuity and catalogue

Acquisition retains continuous paired motion under ordinary device pressure. A severe static fallback has a diagnostic reason and recovery path. Combat bags advance on resolved eligible outcomes and share the existing live candidate packet. The tall-portrait combat layout uses a larger common rig with a narrower starting stance and measured room for the Low Sweep. [Catalogue and eligibility](ANIMATION_CATALOGUE.md)

Staging 0.2.96 is deployed from `eb457be`. The signed staging APK is Android version code 107. See [the combat catalogue](ANIMATION_CATALOGUE.md) for the approved inventory and activation paths, and [the handoff](HANDOFF.md) for browser and native peer verification and the Android acceptance procedure.

## 0.2.97 approved arcade announcements

FF-089 V4.2 uses the approved vector renderer through a single match overlay and the existing effects and announcer buses. A negotiated preparation schedule puts Round, the local objective and Fight before input acquisition. Standalone RPS uses its existing acquisition deadline for the rhythm. [Inventory, event mappings and voice coverage](ANNOUNCEMENT_CATALOGUE.md)

The staging source is `f73fc5a` and the signed Android staging APK is version code 108. The verified sequence and performance reports are documented in [the handoff](HANDOFF.md).

## 0.2.98 presentation recovery

The staging candidate defers the cosmetics catalogue and announcement renderer, uses layered video for ordinary local previews, and negotiates the shorter introductions and deadline-aligned embedded Lightning calls. [Verification and handset acceptance](HANDOFF.md)

## 0.2.99 cross-platform performance gate

The candidate separates camera readiness from decorative preview rendering and gives round preparation explicit ownership. See [HANDOFF.md](HANDOFF.md) for desktop and Android profiling and reproduction steps. Physical acceptance remains open.

Staging serves `07afb73`. The signed comparison candidate is Android version code 110 in Downloads. Application, backend and supplied animation suites passed. The owner acceptance gate is unchanged.

## 0.3.00 camera pipeline diagnostics

The staging candidate records video-frame timing through MediaPipe, gesture acceptance and canvas submission, and provides an opt-in minimal match and local three-pane comparison. Physical latency attribution and acceptance remain open. See [HANDOFF.md](HANDOFF.md).

The 0.3.00 browser candidate is deployed from `4995ddc`. Android version code 111 is verified and available in Downloads. The cross-platform performance gate is still open.

## 0.3.02 guided tracking benchmark

Staging exposes a guided six-pass comparison and opt-in one-hand inference at up to 320 px. See [HANDOFF.md](HANDOFF.md) for the physical benchmark and the candidate selection gate.

## 0.3.03 Performance Lab

One browser and Android workflow compares tracking and runs local gameplay, then uploads an authorized aggregate report to staging. See [HANDOFF.md](HANDOFF.md) for owner and CLI steps.

## 0.3.04 device compatibility

Staging has local compatibility selection, two-hand tracking and explicit private reveal consent. The owner provisionally accepted desktop gameplay on hardware-backed ANGLE. Mobile and private crossplay acceptance remain open.

## 0.3.05 performance recovery

0.3.04 failed physical acceptance. Staging returns to the original synchronous GPU path with one hand and exposes explicit worker and Lite experiments. See [HANDOFF.md](HANDOFF.md) for the failure evidence and device comparison.

## 0.3.06 gameplay performance

Physical 0.3.05 results confirmed GPU execution on both devices. The A71 worker dropped from 11.8 FPS in isolation to 3.95 FPS in the gameplay run. The staging comparison now separates acquisition cadence, puppets, decorative scenery and 30 FPS sparring, with a cold reference and a repeated reference. See [HANDOFF.md](HANDOFF.md) for the measurements and physical acceptance steps.

## 0.3.07 controlled performance isolation

The A71 failed 0.3.06 acceptance. The reference repeat improved enough that the old alternating-match report cannot identify the dominant rendering bottleneck. The continuous lab keeps one one-hand MediaPipe GPU worker and camera alive across forward and reverse rendering passes. The P0 physical gate remains open. See [HANDOFF.md](HANDOFF.md) for protocol and metric definitions.

## 0.3.08 targeted performance recovery

The A71 controlled run identifies repeatable inference cost increases when sparring and puppet rendering are added. The short staging programme tests delivered camera cadence, the repaired native bridge, optional CameraX capture, and an opt-in WebView gameplay configuration without repeating the isolation suite. The physical performance gate remains open. See [HANDOFF.md](HANDOFF.md).

## 0.3.09 native CameraX gameplay

CameraX GPU and CameraX CPU are opt-in Android tracking options for CPU Finger Fight, CPU RPS and Gesture Practice. WebView recovery remains available and the desktop selection is unchanged. Native Preview and ImageAnalysis share one camera session. Analysis prefers 640 × 480 with supported fallback; 480 × 360 and 320 × 240 are developer comparison presets. Diagnostics record the resolution actually delivered. The analyzer keeps only the latest frame, passes landmarks and timing through the shared recognizer and leaves scoring and presentation clocks independent. Physical gameplay acceptance remains open.

## 0.3.10 native gameplay performance

The A71 ran both 0.3.09 modes at 8.9 tracking FPS and 19.2–20.1 animation updates per second. Median observation age was 280–284 ms and readiness improved to 1.06–2.29 seconds. CameraX remains opt-in. 0.3.10 adds analysis-only Puppet Only sessions, native timing breakdowns, corrected landmark orientation and cached rigid fighter artwork. The handset performance gate remains open.
