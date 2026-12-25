# Multiplayer handoff — 0.2.57

## Findings and fixes

| Symptom | First failed operation or incorrect transition | Fix |
|---|---|---|
| Join falls through to relay | The old join gave the first PeerJS attempt 15 seconds even when TURN was available. The reported phone session has no surviving ICE trace, so its direct-route failure is unidentified. The new deployed experiment deliberately suppresses the first offer and reproduces the fallback path. | Give the automatic ICE attempt 6.5 seconds when relay credentials are available, close it before the 12-second relay-only retry, and report per-attempt duration and selected candidate types. No concurrent attempts compete for the seat. |
| Missing first-round capture | At input lock the controller detached the camera and replaced the camera window with a hardcoded label. It did this for later rounds too. The first usable inference still gates the countdown. | Show the local locked pose or permitted image, independently of transmission. Keep the opponent preview hidden until round resolution. |
| Broken opponent image in history | A JPEG-prefix check succeeds even for undecodable bytes, such as the synthetic JPEG in the controller fixture. The old renderer inserted an image immediately and had no decode-error path. The original playtest bytes were unavailable for inspection. | Draw the puppet first, reveal a photo only on successful decode, discard unsupported photo payloads while retaining valid input, and reconstruct from the number when only the count is available. Private reload checkpoints retain the latest 60 round poses without photos. |
| Forfeit text conflicts with the score | The generic score line used remaining health as landed hits. The inactivity branch returned directly to lobby and skipped the history screen. | Route inactivity forfeits through results with their own label, compute normal hits from damage inflicted, and count inactivity and disconnection reasons in local stats. Health and win/loss totals retain their existing mechanics. |
| Rematch starts on one client | The native campaign stopped at match 64. A repeated settings packet cleared the guest Ready state after the host moved to start. | Identical normalized settings are idempotent. A changed setting still clears Ready. |
| Reconnect timers can overlap | Both a dial timeout and its connection-close handler scheduled the next attempt. | Track a single guest redial and retry timer, and clear them on success, expiry or exit. |
| Long reveal wait lacks status | The existing watchdog was invisible to the player after the brief message. | Show remaining confirmation time beside the locked camera. |

## Reproduction

```sh
npm test
npm install --prefix /tmp/ff-rtc @roamhq/wrtc@0.10.0 ws@8
FF_RTC_MODULES=/tmp/ff-rtc node tools/two-client-playtest.mjs
FF_RTC_MODULES=/tmp/ff-rtc FF_NORMAL_MATCHES=1 FF_FAULT_MATCHES=0 node tools/two-client-playtest.mjs --deployed
```

The campaign uses two independent Node processes that load the real game controller, bundled PeerJS, native libwebrtc and BinaryPack. Synthetic hands and a lightweight DOM replace Android hardware and browser presentation. The local signalling broker routes PeerJS messages and permits controlled signalling outages. The deployed mode uses the public signalling service and Worker-issued TURN credentials. It uses isolated guest sessions and creates no tracked friend match or leaderboard result. The campaign's virtual clock controls application deadlines and synthetic input. Native ICE, SCTP, signalling and reconnect attempt timers run on real time.

The seed is **73921**. Failures report the match index, seed and both sampled states. Optional controls include `FF_RELOAD_SIDE=host|guest|both`, `FF_RELOAD_PHASE=locked|result`, `FF_DROP_SIDE=host|guest|both`, `FF_DROP_PHASE=lobby|armed|countdown|one-locked|result|over`, `FF_DROP_DURATIONS=1000,3000,5000,10000,30000`, `FF_SIGNAL_ONLY=1`, `FF_EXPIRE_GRACE=1`, and deployed options `FF_RELAY_ONLY=1` and `FF_FORCE_FALLBACK=1`. Set `FF_NORMAL_MATCHES` and `FF_FAULT_MATCHES` for short focused cases. Use one match for a reload or grace-expiry check. No production backend mutation or deployment is required by the app changes.

## Fault matrix

| Capability or phase | Coverage |
|---|---|
| Normal, duplicate input, missing input, health and round agreement, repeated rematches, statistics once, fighter and puppet association | Two-client native endurance. Two independently computed transcripts are compared. |
| Countdown disconnect, 1/3/5/10/30-second signalling holds, host and guest alternating | Two-client native endurance. The hold times are injected signalling delays. Recovery elapsed also includes detection, ICE and PeerJS retry. |
| Lobby, one input locked, result, end screen | Separate two-client data-channel closure cases. |
| Drop acknowledgement, late and stale round tickets, artificial latency, watchdog at production grace | Scripted-controller tests. They do not use native WebRTC. |
| Initial direct route, forced bidirectional relay, failed first offer then actual relay, same room membership | Deployed two-client trials. |
| Result checkpoint and mid-round process replacement | Native WebRTC with fresh independent controller process and local checkpoint, using synthetic input. |
| Slow detector startup, first frame, full six-second input, camera re-use, switch and app minimisation | Automated camera/controller fixtures. They do not use Android hardware or actual MediaPipe. |
| Captured preview, bad JPEG, invalid external URL, puppet fallback, carousel and forfeits | Application DOM tests. Visual composition and photo decoding on a real Android device are open. |
| Invite acceptance, matchmaking, result API and old transcript compatibility | Existing backend tests. No deployment-level invitation delivery or result-saving failure was injected in this campaign. |
| Android radio switching, physical screen lock, OS process kill and camera permissions | Untested on a physical device in this campaign. |
| Full host/guest × phase × outage-duration cross-product, true packet-level jitter/loss, in-flight invitation/ready/result-save interruptions, relay interruption and direct-to-relay migration mid-fight | Untested. A new join fallback is a separate check from migrating an active fight. |
| Divergent checkpoints, both clients purging their storage, random-match reload | No server-owned replay or live snapshot. These remain release gaps. |

## Waiting state ownership

| State | Owner and advance | Bound and recovery |
|---|---|---|
| Join | Guest PeerJS data channel opens. The host adopts the channel and waits for hello. | 6.5 seconds automatic when TURN is available or 15 seconds without it, then a separate 12-second relay-only attempt. Old attempt closes before the second. Host releases a channel that opens without a hello after 8 seconds. |
| Lobby and Ready | Host approval, both current Ready flags and camera preparation. | Human choice has no timer. Repeated unchanged settings leave Ready intact. Connection loss uses transport grace. |
| Camera preparation and scheduled start | Local usable inference, remote ready, scheduled start and armed acknowledgement. | 15-second preparation watchdog, bounded retry for a repeated schedule. On confirmed pre-countdown failure the app can still go to lobby. |
| Countdown | Local deadline mapped from the host schedule. | Configured round duration. No hand submits a missed input. During a compatible confirmed transport outage, the existing deadline and lock are retained. |
| Locked input or lost acknowledgement | First valid peer input for the ticket, plus acknowledgement of the immutable local input. | Retries once per second; 5-minute confirmation watchdog. A detected live link outage can supply its remaining grace once. A terminal timeout ends the round without scoring it again. |
| Result and next round | Both clients derive the result once. The host schedules the next round after presentation and acknowledgement. | Presentation runs on a timer, independent of whether a picture decodes. Same-round checkpoints can restore it; divergent snapshots remain unresolved by design. |
| Result persistence | Worker compares submitted transcripts where a match is tracked. | Request is bounded. Missing confirmation is shown separately from the completed local result. Online confirmation of a five-miss transcript still requires the pending Worker compatibility update. |
| Reconnect | Guest redials and presents the existing seat token. | Five minutes. One redial and one retry timer per link. Expiry terminates the attempt. Private host can keep the room, and random outcomes still rely on existing peer rules. |

Diagnostics are available in the development match menu. Entries include session and round identifiers, timing, candidate types, capture availability, skin/mode, result reason and transport events. They exclude raw camera pixels and credentials. There is no cross-device authoritative revision or server-side match-state trace for peer-owned live rounds.

## Measured campaign results

| Run | Result |
|---|---|
| Local native endurance, seed 73921 | **100 normal and 100 fault-injected completions, 0 failures, 199 consecutive rematches**. Ten real data-channel closures combined with signalling holds, with the rest of the fault cases exercising missing or duplicate input. Both clients agreed on each resolved score and local match count. |
| Local repeat after redial cleanup | **100 normal and 100 fault-injected completions, 0 failures, 199 rematches**, with ten reconnects. Recovery 10.36–31.02 seconds, median 10.46 seconds, measured from channel closure through both clients reporting open. |
| Production signalling, direct | One match completed. Guest attempt 916 ms; whole setup 4,589 ms. Both selected host candidates. |
| Deployed forced relay | One match completed. Guest attempt 1,444 ms; whole setup 4,750 ms. Both selected relay candidates. |
| Deployed join fallback | One match completed after the first offer was suppressed. Automatic attempt 6,502 ms; relay-only attempt 1,701 ms; whole setup 10,991 ms. The guest selected a relay candidate. |
| Deployed relay data-channel closure | One fault-injected match completed. Guest-side channel closure recovered in 2,076 ms. This did not disable the deployed TURN service. |
| Additional local phase cases | Two simultaneous closures while one side was locked passed, as did one case each in lobby, armed, resolved result and end screen. |
| Signalling-only interruption | The first run failed because the guest tore down a healthy data channel on a PeerJS signalling error. On rerun the 1-second signalling hold left the channel open, and the match completed. |
| Grace expiry | Both attempts terminated after 1,371 ms with a 1,200 ms test grace and no fabricated score. The host kept its private lobby and the guest returned to the menu. The production five-minute round watchdog is also covered by the virtual-time controller test. |
| Process reload | Host after result 18.47 s, host after lock 18.42 s, guest after result 2.38 s, guest before its own lock 2.71 s, both after result 5.06 s. Each listed run finished. An unlocked input on reload can become a miss. Earlier host-after-lock and guest-after-result trials failed to reconcile; both passed targeted reruns after tightening connection-error ownership and giving resume candidates a bounded post-open authentication window. |

The campaign verified reconnection on selected phases and durations. It did not execute every phase × role × outage combination. A passing rerun does not establish the failure rate on phones. The narrowed scope is a playtest milestone, and server-authoritative recovery remains open.

# 0.2.58 — Rock Paper Scissors Lightning Round

## Match and presentation

- The default-on lobby setting inserts one live/CPU lightning round before the first actual progressive limit decrease. Games without a decrease insert it after regular round two. The event has its own ticket and does not increment the regular counter or alter choosing/guessing order.
- The shared camera-ready and armed handshake gates a 2.4-second "rock, paper, scissors" chant and a 2.6-second capture window. The 1.2-second intro runs while preparing the camera. A camera preparation failure skips the event without damage. A genuinely missing gesture after the window loses to a valid gesture, and two misses draw.
- Recognition uses the existing per-finger geometry on one 21-landmark hand. It rejects low-confidence handedness when a score is provided and requires at least three consecutive matching frames spanning 150 ms. Scissors require index and middle up, with thumb, ring and pinky folded. The camera captures the matching sample and retains its puppet representation if photo capture fails.
- Rock uses a heavy strike and overhead landing, paper uses repeated strikes and a spinning finish, scissors uses a jumping cross strike, and a draw uses a central clash. Animation offsets derive from the existing fighter positions. Health is updated in match state at resolution and the HUD flashes at the finishing impact. The next scheduled transition is independent of animation and audio success.
- The normal results carousel includes a Lightning Round column in chronological order. Local resume history keeps pose and cosmetic metadata and omits photos. Match-ending events use the normal knockout/results flow.

## Wire protocol and availability

Both peers advertise support through the existing capability messages. Legacy clients play regular rounds. The live host schedules the event and the two clients exchange `rps-commit` and `rps-reveal` for the current round ticket. A salted SHA-256 digest commits the gesture or a deliberate null. The reveal, pose and optional photo only travel after both commitments exist. A verified peer reveal is acknowledged using the existing ticket-scoped input acknowledgement. Replayed messages can receive an acknowledgement but cannot apply damage twice. The regular configurable reconnection grace and confirmation watchdog still apply.

The Worker still has no authoritative live snapshot. Private checkpoints retain the active event, locked values, damage and completion flags for matching-ticket restore. Random-match reload and divergent private snapshots remain outside reliable recovery. Turn-based mode does not schedule the event. A lightning hit is counted locally. The deployed transcript API cannot verify a lightning hit, so those matches are not submitted for leaderboard confirmation or continued asynchronously. Draws preserve the existing regular transcript format. No Worker changes are required for the playtest APK.

## Verification

- The unit suite covers all nine gesture pairs, one/both missing, single-hit and match-ending rules, gesture geometry including mirror images, stability and scheduling.
- The CPU controller fixture verifies a complete event, lock window, retained regular role and progression despite an injected audio failure.
- Two independent native WebRTC clients tested the three winning moves, draw, both players missing, one missing, a dropped commitment, stale and duplicate reveals, a guest link break after local capture, and a host link break after damage. The completed runs converged on the same history and health. Measured reconnects were about 12.0 and 10.5 seconds under the local signalling fault.
- A separate two-client test completed on deployed signalling using Worker-issued TURN configuration. The inputs were synthetic, with no tracked public leaderboard match.
- No physical-device camera or Android animation validation was performed. Camera orientation variation beyond the synthetic fixtures and the full cross-product of reloads, backgrounding and network failures remain open.

Run the native test with `FF_RTC_MODULES=/tmp/ff-rtc FF_LIGHTNING=1 FF_NORMAL_MATCHES=1 FF_FAULT_MATCHES=0 node tools/two-client-playtest.mjs`. Set `FF_RPS_HOST` and `FF_RPS_GUEST` to rock, paper, scissors or none. `FF_RPS_MESSAGE_FAULT=1` drops the first commitment and sends a stale and duplicated reveal. The existing reload and drop options can also select lightning phases.

The guest process reloaded after capturing a gesture in 1.60 seconds. The host process reloaded after a match-ending lightning hit in 17.95 seconds. Both matches completed with the same score on both clients. Separate native runs passed with the feature disabled and with an injected camera preparation abort. The first exploratory network run timed out reconnecting; the later targeted guest drop recovered in 11.99 seconds. The successful reruns establish behavior for those cases without establishing a device failure rate.

## 0.2.59 camera and Lightning rework

The previous live preview relied on separate video and transparent puppet layers. Published frames and snapshots already had a separate compositing path, explaining how captures could remain available with a blank live view. The match view now paints both layers into one canvas with explicit, contained bounds. The exact Android WebView failure has yet to be reproduced here.

A stable RPS gesture could expire while its capture was being generated. The acquisition now records the lock timestamp and value first, tolerates brief unclassified frames, and retains the lock through tracking loss and phase changes. Diagnostics distinguish classification, stability, lock, submission and resolution, without saving raw images. Focused controller coverage deliberately crosses the deadline during capture and checks that scissors is retained.

Presentation timings are about 2 s of warning during preparation, 2 s of illustrated challenge, a 2.4 s chant and a 3 s acquisition. Reveal holds for 1.25 s before independently timed combo or clash choreography. The first progressive reduction still applies to the next regular round. Native WebRTC on a local signalling broker resolved Rock versus Scissors for both clients with a single hit. The signed debug APK is version 0.2.59-prototype, code 70. Physical Android preview, audio and performance still require verification.

A headless portrait replay with a synthetic camera stream also reproduced “SCISSORS DETECTED” without a lock under slow inference. The stability gate now permits up to 700 ms between matching samples. It still requires three samples, at least 150 ms of stability, and a fresh matching frame within the acquisition window. The native WebRTC harness additionally passed a draw with a dropped commitment and duplicated/stale reveal, and Scissors versus Paper with a host transport interruption after resolution. Both clients retained the same result.

For reproducible portrait recordings, start Firefox headless with Marionette listening on port 18260 and run `node tools/record-lightning.mjs`. `FF_RECORD_DIR` sets the output folder. The recorder uses synthetic video and landmarks with the actual UI. Its AVI files are silent and its screenshots and timing traces do not stand in for a physical Android check.

Validation on this candidate passed all 513 Node tests with concurrency limited to four. The uncapped run encountered a libuv polling assertion in the host environment. Three local native WebRTC scenarios passed, including a scored disconnect and recovery. Portrait Firefox recordings cover Rock, Paper, Scissors and a draw using deterministic inputs. Frame review found and corrected hidden announcements, a guide overlapping the HUD, a stale camera badge and a redundant finger-count readout during RPS. The recorder dropped short animation beats under load. Smooth motion, live landmarks, Android WebView compositing and audio playback remain physical-device checks.

## 0.2.60 Quick Emotes

Tap your fighter or the speech-bubble button to open the 12-reaction picker. Private and random live rooms support reactions in the lobby, fight and results. Practice supports local reactions. The match menu has a persistent Mute opponent emotes switch. Reduced motion keeps the art and text with movement disabled.

Reactions use `quick-emote` on the existing adopted peer channel. The receiver checks the room, scene and occupied opposing seat. It enforces a two-second expiry and per-sender cooldown with bounded duplicate tracking. Hand events carry validated cosmetic settings with authored poses supplied exclusively by each client. No photos, tracked landmarks or chat text are sent. Events have no retry, replay, matchmaking effects or scoring authority. Normal banners take presentation priority, and Lightning is given exclusive use of the arena effects layer.

Run the transport campaign with `FF_RTC_MODULES=/tmp/ff-rtc FF_EMOTES=1 FF_NORMAL_MATCHES=1 FF_FAULT_MATCHES=0 node tools/two-client-playtest.mjs`. It checks attribution from both seats, equipped hand configuration, duplicate and wrong-room rejection, cooldown, mute, expiry across transport recovery and results delivery. Browser checks use a synthetic camera. Touch accessibility and rendering performance still need a physical Android check.

Separate multiplayer stability work remains open for divergent live checkpoints, random-match reload, and physical Android network switching and suspension. These issues do not gate cosmetic reactions.

## 0.2.61 visual polish and results replay

Viewfinders derive their palette from the existing arena catalogue. Lightning applies an electrical override and restores the underlying palette on exit. Loading, first usable frame, detection, commitment, sealed hand, reveal, winner, interruption and unavailable states use the existing controller hooks. CSS animations do not call camera lifecycle or scoring code. Round announcements use distinct anticipation, impact and directional movement. Camera-side instructions are short after the first two guided rounds.

A results visit resets to its first card, uses 1.5-second regular and 2.5-second Lightning holds, and stops on the last card. Manual interaction cancels autoplay for that visit. Rerenders and photo decode preserve the visit and fixed player-label column. Forfeit and disconnection results omit finishing-blow treatment. Victory selections persist in the existing fighter profile and sync with the opponent look. The seven animations reuse the existing limb groups, while result expressions show winner and loser moods. Quick Emotes retain their existing transport and use Friendly, Reactions and Taunts sections.

The full Node suite passed all 521 tests before the final motion and scroll-indicator polish. Local native WebRTC passed the emote and equipped-victory checks with a forced reconnect, and separately passed a scored Lightning reconnect with no extra damage. Firefox portrait recordings used synthetic video and landmarks. All four Lightning outcomes were recorded and reviewed from observed frames and timing traces. The recorder is silent and can sample sparsely on this host. Native Android WebView camera behavior, speaker audio and device performance still require a physical check.

## Phase 1 release audit

The 0.2.62 candidate disables network photo generation and strips older private photo payloads before display or history storage, while keeping valid gameplay fields. Random mode keeps its safe view validation. Private checkpoints preserve a settled normal knockout as well as a Lightning knockout. A failure in local stats or results presentation leaves the end-of-match controls usable. See RELEASE_CHECKLIST.md and PHASE_1_REPORT.md for evidence and remaining release gates.

An independent native host reload exposed asymmetric resume status after a settled normal round. The guest now retransmits resume on the same connection within the join attempt. The authenticated host repeats confirmation without re-running recovery. A duplicate acknowledgement regression covers that boundary.

## P02 local candidate

See [PHASE_2_REPORT.md](PHASE_2_REPORT.md) for the 40-scenario evidence matrix and the release gates. Version 0.2.63-prototype uses a separate snapshot protocol for tracked live private matches. Apply the photo_permissions schema before deploying the new Worker. Keep PHOTO_SHARING_ENABLED unset for the initial rollout, then use a staging Worker and isolated accounts for device verification. Photos require signed-in accepted friends, separate sending and receiving preferences, and fresh authorization on both ends. Current production has not changed. P01 stability work remains in progress.

## P03 local candidate

Version 0.2.64-prototype. See [PHASE_3_REPORT.md](PHASE_3_REPORT.md), [SECURITY_FINDINGS.md](SECURITY_FINDINGS.md) and [BACKEND_COST_MODEL.md](BACKEND_COST_MODEL.md). Apply `backend/p03-live-authority.sql` to isolated D1 before testing the Worker. Keep `LIVE_AUTHORITY_ENABLED` and `DISABLE_LEGACY_RESULTS` off wherever existing clients are still used. Next migrate the controller's readiness, commit/reveal, synchronized presentation and private/random recovery to the revisioned endpoint. Keep production photos off. P01, P02 and P03 are still in progress.

## P03B — Peer multiplayer and zero-cost operations

The P03 recommendation to migrate live clients to server authority is superseded. Keep the authority and production photo switches off. Use [FREE_TIER_OPERATIONS.md](FREE_TIER_OPERATIONS.md), [MODERATION_OPERATIONS.md](MODERATION_OPERATIONS.md) and [PHASE_3B_REPORT.md](PHASE_3B_REPORT.md). The signed debug candidate is 0.2.65-prototype. Match-bound relay requests and snapshot v2 need coordinated client/Worker deployment, with the additive `backend/p03b.sql` migration applied first. Code-only private rooms now connect directly. Validate tracked private relay, random relay, recovery and photography on isolated staging before enabling anything in production.

## P04 handoff

Use `PHASE_4_REPORT.md` for candidate build and verification evidence. The public
Pages site currently serves source outside the allowlisted export and enables
the dev-tools module. Approved deployment of `dist/public-web` remains a
separate owner action. Keep protocol/deployment and physical-device checks for
P01–P03 open, production photo sharing disabled, and ensure P05/P08 review
uses the data inventory. Review native/WASM transitive notices, named likeness
references and public site publishing scope before release.

The owner reported physical passes on 0.2.65 for CPU gameplay, Lightning,
camera startup and switching, missing-hand behaviour, Chameleon and Ghost,
Quick Emotes, victory animations, backgrounding and reopening, and offline CPU
play in airplane mode. These observations are limited to that candidate and
those paths. Multiplayer, remote camera privacy, production TURN, and physical
validation of the 0.2.66 fixes remain open.

Run `node tools/p04-rendered-check.mjs` with a local headless Firefox
Marionette session and `FF_MARIONETTE_PORT` as needed. The harness uses
synthetic camera frames and local fixture identities.

## Coordinated staging

Use [STAGING_PLAYTEST.md](STAGING_PLAYTEST.md) and [SCHOOL_PILOT.md](SCHOOL_PILOT.md). Staging uses passkeys and guest identities. Start with direct rooms, a small adult cohort and disabled snapshots/relay. The setup records the bounded adult snapshot window and owner approvals needed for a real relay test. Release checks still require physical evidence.

## Owner-reported Android 0.2.66

PASS: clean lobby without the moderation dialog, CPU reporting/blocking hidden,
regular and Lightning rounds, and an equipped winner animation observed.

FAIL / INTERMITTENT: consistent presence of both results fighters and correct
local losing posture. UNVERIFIED: sticky fighter placement while manually
scrolling on Android and physical display of the offensive-gesture wording.

0.2.68 fixes the renderer lifecycle and adds practice pause, role badges,
and the new local audio mix. The rendered harness covers repeated results,
but Android visuals, audio focus and speaker balance need device testing.

0.2.68 local evidence: 528 application tests passed. Firefox at 500 × 786
validated 20 alternating terminal-render fixtures (normal and Lightning),
both customisation routes and practice pause. One live-code CPU match also
completed in that harness. A separate local-only Web Audio run decoded and
started the Dojo and Lightning loops and five voice previews. Native WebRTC
completed a normal and fault-injected Lightning campaign match in the same
room. Staging HTTP smoke passed and the signed APK archive was checked for
all 135 voice clips. There was no physical 0.2.68 test.

## Owner-reported Android 0.2.68

PASS: both results fighters after wins, losses and consecutive rematches,
correct losing posture, fixed fighter placement during replay scrolling,
CPU pause/resume, outside-tap closing, role switching, five-second Lightning
acquisition, offensive-gesture wording and sound stopping on match exit.

FAIL: role badge clarity, Dojo balance, audible ticks and synchronised impacts,
distinct Lightning music and electrical/special effects, and announcer quality.
Audio effects and speech were inaudible on a subsequent launch. Staging 0.2.69
addresses stale browser focus and suspended-context recovery. The reported
Android failure has not been reproduced on its original device.

PENDING: fighter and puppet navigation, independent sliders, offline Android
playback, physical multiplayer/crossplay and camera privacy. Audition sources
and limitations are in assets/audio/CREDITS.md. Export diagnostics from About
or the results Diagnostics foldout after any silent launch.

## 0.2.70 staging follow-up

The early auto-lock and the handedness confidence gate were removed from the
Lightning input path. Use `lightning-recognition-summary` from Copy diagnostics to
compare processed frames, detected hands, rejection categories, classification
confidence and capture-to-classification delay. Run the physical gesture matrix
with both cameras, varied palm orientations and lighting, and late changes.
Fixture tests cannot establish physical recognition accuracy. Normal impact sound
variation, electrical Lightning cues and gesture-specific finish effects use the
existing audio and animation lifecycle. The audition page is separate from the
game and Android package.

Recognition uses a 170 ms corroboration window and expires readings after 340 ms.
A sufficiently confident single frame can replace the choice just before expiry.
A 70 ms settlement interval allows pending classification of pre-deadline frames.
It does not extend the capture deadline. On synthetic fixtures, classifier-only
execution measured approximately 0.010 ms median and 0.020 ms p95 per frame.
This timing excludes camera delivery and MediaPipe inference.

## 0.2.71 owner-reported regression

0.2.70 normal HUD displayed a raw frame while final snapshot aggregation required
additional recent matching frames. Lightning could show a candidate rejected at
commitment or expire the last reliable choice after 340 ms. Both modes now commit
the last accepted frame; a stale visual capture falls back to a puppet. Practice
reports inference-start-to-selection time. Physical measurements remain pending.

Staging auditions include original Dragon and Mr. Happy clips from VoiceBosch’s
itch.io packs. Dragon Fight also has two labelled derivatives under CC BY-SA 4.0.
The audition files are excluded from the Android package.

## 0.2.72 Gesture Practice

Owner Android result for 0.2.71: preview visible, no inference or puppet, status
stuck at camera startup, timed test committed None in both modes. Practice called
HandCam.run without first loading its landmarker; run exits silently in that
state. Practice now loads the same model as a match, gates the timed test on
the first processed frame and releases its stream, loop and detector on close.
Offline browser fixture served the bundled runtime, WASM and model. Headless
WebGL could not create the context needed for completed inference on this host,
so rendered recognition and offline Android operation remain unverified.

## 0.2.73 recognition and lobby

Owner 0.2.72 report: practice runs physically, but fists sometimes classify as
Paper and Scissors flickers to Paper. The RPS classifier previously preferred
world landmarks and scored chain straightness while normal counting used image
landmarks and checked wrist-relative extension. The original recordings did
not supply labelled landmarks; collect independent fixtures through the new
diagnostic export. No physical accuracy percentage or confusion matrix is
established. Random RPS is covered by Worker fixture tests; staging TURN remains
off. Turn-based RPS is unavailable. Saved fighters and favourites are local.

## 0.2.74 lobby and persistent games

Test Active Games with two signed-in devices. First submission remains private;
the second resolves and records the round. Existing games retain their state;
new full history starts with the next resolved round. Verify cold-launch push on
physical hardware. Favourites and presets remain local, and opponent fighter
previews use the existing cached appearance where available.

## 0.2.75 Final Combo

Validate winning-hit transitions on two physical clients. Final Combo packets
are optional cosmetic events scoped to the terminal round ticket. Older peers,
forfeits, camera errors, disconnects and expiry let normal results continue.
Turn-based matches remain asynchronous and do not open a combo challenge.

## 0.2.76 physical follow-up

CPU Photo + Puppet was lost when finalisation ran after the accepted frame was
no longer the newest frame. CPU now caches a bounded local snapshot at acceptance
and uses it for reveal and replay. Validate physical camera alignment and
tracking loss, inline try-on, standalone RPS, all Final Strike payoffs and the
approved voices on Android. See ANNOUNCER_CREDITS.md for coverage.

## 0.2.77 presentation

Owner confirmed standalone CPU RPS, audible approved voices, Final Strike and
a visible CPU Photo + Puppet reveal on 0.2.76. Keep multiplayer, privacy and
crossplay checks open. Oversized catalogue stars inherited descendant button
flex and height rules intended for arena selection. The stars now use explicit
icon dimensions and the preview stars derive from saved appearance data.

## 0.2.78 staging candidate

Use Animation Review Studio to review the shared combat animations. The catalogue has 58 entries, with 49 playable entries and nine explicitly outstanding arena moves. Before/after variants were not archived. Firefox exercised the catalogue and captured intermediate frames for the three signature attacks and Final Strike.

Final Strike now reveals one target at a time, with a six-second challenge, 250 ms of continuous recognition per step and a 150 ms gap after a confirmation. CPU defeats proceed through knockout to results. A CPU defeat previously waited through the spectator branch. Match diagnostics include the decisive hit and results transitions. Staging still needs physical camera switching, audio, Final Strike, online recovery, crossplay and camera privacy verification.

## 0.2.78 baseline recovery

The [regression recovery record](REGRESSION_RECOVERY.md) compares all 17 failures against 0.2.77 and documents the corrections. The staging source is on the dedicated development branch `staging/baseline-recovery`. Experimental animations remain external and were excluded from this assignment.

## 0.2.79 desktop, Computer and RPS

Use staging/desktop-cpu-rps. Test both RPS profiles on real cameras, including the two-second window. The existing camera-ready handshake sets the shared start. Mixed client builds use the configured fixed timer. The Computer rig carries through combat and results, and reactions are local presentation. Browser fixtures and clock tests cannot establish physical camera behaviour or live crossplay.

## 0.2.80 responsive presentation and tracking

The frozen-overlay failure path was reproducible with a stalled synthetic video clock. The precise cause of the owner's MediaPipe runtime abort remains unconfirmed. Camera telemetry records bounded stage, error category, delegate, video readiness, dimensions and elapsed time. It includes no imagery, landmarks or device identifiers.

For physical acceptance, open a narrow desktop window, enter a CPU round, resize it during tracking and confirm that the puppet follows the hand without a camera restart. Repeat with a second camera application, suspend/resume and switch cameras. Photograph reveals should remain frozen. If tracking stops, confirm the old puppet clears and Retry camera restores a fresh live view. Copy match diagnostics after the failure. Test saved Photo + Puppet on a cold launch, first with camera permission denied and then granted. Verify iOS Safari and Android orientation separately.

## 0.2.81 physical acceptance

Cold-launch and start Computer practice on the first attempt, then repeat several matches. Check counts 0–5 and hold Rock, Paper and Scissors. Switch from Rock to Paper and Scissors before expiry and compare the observation, selection and commitment. Complete numerical and RPS Final Strikes, including a correct third target near expiry. Repeat after a rematch and after backgrounding. In the match menu enable Gesture diagnostics, reproduce the failure, then Copy diagnostics from the match or results menu. The export records the frame timing, finger geometry ratios, candidate, selection, and Final Strike rejection reason. Observe the footer and App Settings on portrait, landscape and desktop.

The short running-stream watchdog could previously classify the first delayed video frame as a stall and send first-round preparation back to the lobby. Accepted RPS values could be labelled DETECTED even while the current frame disagreed. Contradictory reads now survive a brief ambiguous frame and use a bounded 350 ms confirmation window. The reported physical third-step failure remains unconfirmed. Its trace distinguishes unclassified or wrong gestures, missing frame cadence, transitions and deadline expiry.

## 0.2.82 critical regression recovery

The 0.2.77–0.2.81 readiness code accepted the first tracker callback even if composing the camera image onto the match canvas had failed. It also did not recheck the stream at the scheduled start. Readiness now requires the current live stream, valid dimensions, fresh inference and successful preview composition. An empty hand observation is valid. A failed preparation returns to Retry camera without a missed round or progressive difficulty advance.

The lobby was explicitly rendering the launch arena instead of the match arena. Host soundtrack selection only updated match settings, and Profile arena selection overwrote the track. Both screens now preview their arena selections, soundtrack choices preview immediately, and explicit Profile changes update existing saved defaults without replacing unrelated settings. The title still uses its own launch arena and track. Random arena and fighter actions use compact dice controls, and the lobby footer keeps only the screen's safe-area padding.

## 0.2.83 startup and lobby

The lobby ran tracker construction and the camera permission probe in sequence. It also discarded the match tracker when leaving a match. The probe and tracker construction now overlap, the probe releases its stream as soon as permission is checked, and the tracker can survive between matches with the camera off. Frame freshness, current stream generation, successful inference, rendered preview and the round introduction still gate acquisition. The exported match trace now records lobby entry, vision setup, tracker construction, stream acquisition, video playback, first frame, first inference, first preview, round introduction and countdown.

In a same-device controller fixture with simulated 300 ms model construction, 200 ms camera acquisition and a 100 ms first rendered inference, initial model/probe work finished 526 ms after model start in 0.2.82 and 303 ms after model start in 0.2.83. In the second match it finished after 502 ms and 202 ms respectively. The fixture constructed two trackers across two matches in 0.2.82 and one in 0.2.83. Live camera preparation took about 310–325 ms in both builds. The existing introduction remained the limiting stage after the preview rendered. These measurements cover scheduling with injected latency; Android WebView and physical camera timings are still required.

Start Fight and the matching multiplayer readiness action now appear beneath the fighters in the VS panel. Returning to the title selects a different available arena and plays its soundtrack independently of match preferences. On Android, verify installation over an existing staging build, cold and warm launches, rematches, returning from the background, and switching cameras. Export Copy diagnostics after the first round starts to compare durations.

## 0.2.84 Final Strike and presentation

A gap over 180 ms or a single unclassified frame discarded the 250 ms Final Strike hold. At a steady 200 ms between inferences the hold therefore never completed. Final Strike now uses the ordinary RPS observation accumulator for both target types, allows up to 700 ms between correct observations and retains a sample through ambiguous reads up to 350 ms after the last confident frame. A wrong classified gesture clears the hold. Two or more distinct correct frames spanning at least 250 ms are required. Each new target still enforces a 150 ms transition, and the challenge still ends after six seconds.

The application suite passed 550 tests and the backend suite passed 73. The focused Final Strike cases exercised 50–350 ms intervals, including ambiguous frames, all three steps and deadline handling. Firefox checks at 390 × 844 and 1280 × 720 covered all 13 title arena positions and a scrolled results panel with a finishing-move caption. Evidence is in Android Downloads under FingerFight-0.2.84. Physical acceptance remains open. Try numerical and RPS Final Strike on Android, including a slow or briefly ambiguous final gesture. Scroll the carousel with CPU photos, check title arena pinning across launches, and listen for live music preview volume changes before assessing device acceptance.

## 0.2.85 targeted UI and gesture investigation

Profile sections prevent flex shrink from allowing their contents to overflow their allocated height. App Settings houses the existing audio, privacy and notification controls. Fighter preview shortcuts share one container, and Saved fighters follows Reset in document flow. The random-search button opens a compact mode chooser when the queue service is configured. The last mode is highlighted and persists locally. Queue admission and relay budgets retain their existing limits.

The RPS controller displays Show your hand when an observation has no usable hand; a present but rejected gesture displays Gesture unclear. Visible video can continue even when the tracker has no landmarks or a callback fails. The supplied description did not establish which path occurred. For the next incident, enable Gesture diagnostics before the round and copy diagnostics immediately after it. Compare modelHands with usableHands, then check capture and inference timestamps, previewRendered, rejection reason and the camera trace. Model hands with zero usable hands indicate filtering; no model hands on fresh frames indicate a detection miss; missing callbacks with camera errors indicate a pipeline issue. No gesture thresholds changed.

## 0.2.86 session recovery

The interrupted session left the three presentation corrections and version bump in the working tree based on `18cc05d83e4c465df9e1b74cf4fed6a74eac8ae5` (0.2.85). It assembled a staging web export. The application and backend Node processes aborted in libuv, and Gradle aborted with a futex error. The last delivered APK at recovery was `/sdcard/Download/FingerFight-0.2.85-staging.apk`. Resume release verification from the existing 0.2.86 edits.

The approved archive is `/sdcard/Download/FingerFight_Complete_Animation_Integration.zip` (19,552,599 bytes), also visible under `/storage/emulated/0/Download`. Android shared storage is mounted in PRoot, but opening this file returns Permission denied. The Termux Downloads path is absent. No extraction or integration is recorded. After 0.2.86 delivery, verify the archive and read its approval and integration files before applying gameplay changes.

Recovery verification uses `UV_USE_IO_URING=0 node --test --test-concurrency=1` to avoid the observed libuv crash. The backend suite passed 73/73 and the focused service-worker and Android packaging tests passed 9/9. Both staging web and Worker builds succeeded. At this checkpoint the remote staging branch still matched 0.2.85 and the staging URL still served 0.2.85.

The signed 0.2.86 staging APK is available at `/sdcard/Download/FingerFight-0.2.86-staging.apk`. Its package is `io.github.ppatsis.fingerfight.staging`, version code 97, and its SHA-256 is `14144cddfaa663b83dc53cadf5c89073a5c4c3570e0b9a33ae6e98d0ce841728`. APK contents and APK Signature Scheme v2 verification passed.

The full application suite passed 550/550. The staging APK signature matches the 0.2.85 staging certificate, and the Downloads copy matches the built artifact byte for byte. The existing modified `artifacts/startup-review.png` is a local startup artwork artifact outside the presentation package and has been preserved separately.

Package A shipped from `68b617e1917e6c04fc679506aad1fddddce9e8c7` on `staging/desktop-cpu-rps`. The staging-only deployment and live smoke passed. Firefox at 390 and 1280 px verified dark chooser buttons, Start Fight in the VS panel, and a full-height sticky identity column over the scrolled results. Physical Android and crossplay checks remain open.

The archive later became readable. ZIP integrity passed. Its SHA-256 is `53028cb045a075d49959c9a5428754e662244a0b621d33ff4f47510341b84f94`. It is extracted under `/tmp/fingerfight-approved.KGQdz5/FingerFight_Complete_Animation_Integration`. The manifest approves 37 entries for integration, with Piano Drop V5 conditional on a staging layer check and Ghost Hand Slap pending live camera acceptance. Package B gameplay integration starts after this delivery checkpoint.

## 0.2.87 animation integration checkpoint

The 20 archive tests passed on the verified source package. The working tree now has the two approved renderer namespaces and thin adapters for the game and Animation Review Studio. The host supplies the three eligible RPS animation IDs with the round ticket, and the Final Strike winner supplies the finisher ID in the existing result presentation packet. A peer without animation capability keeps the 0.2.86 presentation. The game uses procedural cues on its existing effects bus. Piano V5 and Ghost Hand are restricted to Studio, with Ghost Hand's live camera entry attaching to the existing HandCam callback. Staging and the delivered APK remain on 0.2.86 until verification and delivery of this candidate.

The imported modules passed all 20 package tests, including source checks for the locked RPS renderers and the original cue waveforms. A local native WebRTC fixture with synthetic hands confirmed that two capable peers received the same approved Lightning signature ID and that a mixed-version pair used the legacy presentation. The Firefox Studio exercised 78 renderer mounts across the mobile and desktop winner positions. The live-camera Ghost Hand and physical Android audio and latency still require device acceptance.

### 0.2.87 delivered to staging

Source commit `59fea23c1d0cf49ecc355db3a431f48e79a593c2` was pushed to `staging/desktop-cpu-rps`. The staging Worker serves `0.2.87-prototype` and its Studio reports that source commit. Live smoke passed, including the animation module MIME type. Firefox confirmed Earthquake scenery transforms restore after stop and Piano Drop V5 keeps the winner at z-index 6, front canvas at 5, and flattened loser at 2 on both sides. Both moves use the integrated renderer. Piano remains a Studio entry pending final visual acceptance. Ghost Hand remains a local camera preview pending physical and multiplayer acceptance.

Application coverage passed 553/553 across the full run and the seven-test camera file rerun. The concurrent camera process stalled after four checks and was stopped, and the isolated rerun passed all seven. Backend passed 73/73 and the imported package passed 20/20. The signed staging APK is `/sdcard/Download/FingerFight-0.2.87-staging.apk`, package `io.github.ppatsis.fingerfight.staging`, version code 98. Its SHA-256 is `049272ff81cd0d36c052230af86256aacc92eda3c031b7de2cf932333f312358`. The APK signature matches 0.2.86 staging and the packaged animation modules match the committed source byte for byte. Main and production were untouched.

## 0.2.88 combat presentation checkpoint

Baseline is source `59fea23`, branch `d9bee74`. The owner confirmed working gameplay, recognition, Final Strike and music on physical Android 0.2.87. The approved package's Tornado and Orchestra choreography matched the imported code. The shared live stylesheet forced a nonzero shoulder transform origin onto arms whose SVG rotate attributes already encode a pivot. This displaced both the rig arms and the fist coordinates used by Orchestra's baton. Suppress that game-only origin and competing CSS poses during approved playback. Preserve the approved transforms, effects and cue data.

The camera strip separates the current observation from any retained selection, carries recovery feedback, and adds a locked caption to the frozen local reveal. A 12 px portrait shift extended past the available clearance in the browser fixture. The offset is capped at the available space above the safe area, with a 12 px maximum. Paste Code and Join align at the top and include the button's 5 px raised shadow in the bottom alignment. The results carousel uses the recorded executed ID and display name, with a legacy fallback. Terminal presentation clears the old previews and instructions while the active Final Strike challenge retains its own camera and targets.

At this checkpoint the archive tests passed 20/20. Firefox sampled all 37 approved moves at seven intermediate times on each side and checked transform and stage-layer cleanup. The Tornado and Orchestra matrix probe reproduced the old displacement and verified the corrected attribute pivots. The 0.2.88 staging delivery and final APK are pending.

### 0.2.88 delivered to staging

Source `fb368f1d8ca067798f81c8f5134c6acde0f1fc75` was pushed to `staging/desktop-cpu-rps` and deployed to the staging Worker. The live Studio reports that commit and the staging smoke passed. The application suite passed 554/554, backend 73/73 and the approved archive 20/20. The mixer fixture checked Tornado and Orchestra cue start times, effects bus routing, master and effects gain, mute and cancellation. Android audible quality was not measured.

Firefox checked 518 intermediate animation frames across both fighter sides, using the approved move list. It checked arm matrices, matching hand overlays, and restoration of rig attributes, geometry count and stage layers. Before/after pivot probes measured up to 149 SVG units of Tornado displacement and 223 for Orchestra with the old rule, and less than 0.001 SVG units with the fix. Rendered evidence is in `/sdcard/Download/FingerFight-0.2.88/`. The 390 px fixture kept the frame and switch visible by using 4 px of the available bottom clearance. Menu controls aligned including the 5 px shadow. The result fixture showed Newspaper Attack for the new renderer and Mummy Wrap for legacy playback. The finisher fixture confirmed both round preview panels and contexts were hidden.

The native WebRTC fixture agreed on the selected standalone RPS and embedded Lightning IDs, and the mixed-version standalone pair retained legacy selection. Physical peer playback, Android viewport and camera recovery, and audible effects still require acceptance. Main and production were untouched.

The signed Android APK is `/sdcard/Download/FingerFight-0.2.88-staging.apk`, package `io.github.ppatsis.fingerfight.staging`, version code 99. APK Signature Scheme v2 verified with the existing staging certificate. SHA-256 is `dc563cf507742393a4500bdb6f4693112f4e8ff911bef71a64c3a9f68edbde6f`.

## FF-072 expanded Lightning selection

Standalone RPS and expanded Lightning use the same shuffled gesture bags. The host chooses IDs and validates gesture and family on receipt. The additive expanded-Lightning capability preserves the original three embedded signatures with 0.2.88 peers and the pre-registry fallback with older peers. Existing result presentation records name the chosen renderer. Selection and Lightning practice tests passed 8/8.

## FF-073 interactive staging opponent

Launch the existing native PeerJS/WebRTC harness in interactive mode with `node tools/public-web.mjs --staging`, then `UV_USE_IO_URING=0 FF_RTC_MODULES=/tmp/ff-rtc-retry node tools/two-client-playtest.mjs --opponent`. Its input adapter supplies synthetic camera observations to the staging controller. It samples each round independently, uses the existing commitment flow, and exports only redacted diagnostics. The public staging signalling test opened a direct native data channel between two CLI fixtures, completed and disclosed a standalone RPS round, recovered from a local channel close, and reached results after concession. Physical Android interoperability is still untested.

## FF-074 random matchmaking diagnosis

A controlled staging request to POST /queue/join returned HTTP 503 with Matchmaking unavailable and Retry-After 60 while /health returned 200. The staging Worker has queue admission disabled and TURN disabled, with no billing window or TURN credentials configured. Staging D1 had zero active and expired tickets, pairs, occupied credential slots, accounting windows, and active play rate-limit counters over threshold at inspection. The configured issuance and active-slot thresholds are 160000 and 20, respectively, and were not changed. The current rejection happens at queue admission before ticket creation, authentication or relay issuance. The older UI collapsed it and unrelated HTTP 429/503 responses into one capacity warning. No original endpoint, response body or event timestamp survived for the earlier owner report.

The client now distinguishes no compatible opponent, rate limiting, disabled matchmaking, stale searches, relay capacity and accounting, and backend failures. Diagnostics retain the bounded operation, status and reason without copying response text or player data. The staging queue and TURN safeguards remain in place. Local queue tests cover matching and cancellation, and live random pairing requires a separately authorized staging relay window.

### Command-line staging playtest

The native modules on this host are in `/tmp/ff-rtc-retry` (`@roamhq/wrtc@0.10.0` and `ws@8.23.1`). Build the staging web export first with `node tools/public-web.mjs --staging`. Then run:

```sh
UV_USE_IO_URING=0 FF_RTC_MODULES=/tmp/ff-rtc-retry node tools/two-client-playtest.mjs --opponent
```

Use `create finger`, `create rps` or `create lightning`. The owner enters the printed code in Android staging, then the CLI sends `accept`. Both players select Ready. Alternatively, the owner creates the room and the CLI uses `join CODE`. Commands also include `ready`, `cancel-ready`, `auto [on|off]`, `next NUMBER|rock|paper|scissors`, `status`, `export PATH`, `rematch` (host), `concede`, `leave`, and `quit`. `disconnect` closes this peer's data channel and `reconnect` nudges existing recovery. `pause MS`, `delay MS` and `duplicate` affect this peer's own outbound input traffic. `renew-ice` requests renegotiation through the existing channel. These controls simulate local faults independently of physical Android network switching. Export files are private, local and refuse to overwrite existing files.

### Four-account staging campaign

After the same web export, use:

```sh
UV_USE_IO_URING=0 FF_RTC_MODULES=/tmp/ff-rtc-retry node --dns-result-order=ipv4first --no-network-family-autoselection tools/staging-campaign.mjs --seed=ff089-initial --report=/tmp/fingerfight-campaign.json --accounting=yes
```

The campaign provisions four temporary passkey fixture identities, supervises four native clients, and plans four real-time private matches plus sixteen concurrent turn-based matches. The report checkpoints outcomes and records op counts, response bytes, application packet bytes and optional staging D1 accounting. The latter requires the project Cloudflare login. Use `--owner-slot=1` through `--owner-slot=4` to substitute the physical player for that fixture's live matches. Use a fresh report path for each run. Only staging is accepted. The random queue probe stops at admission and does not reserve TURN.

### 0.2.89 staging delivery evidence

Staging serves source `eb51fb2` and reports `0.2.89-prototype`. The staging smoke test passed. Native WebRTC checks observed the same `rps-rock-star-v3` selection on two expanded clients and the same `signature-meteor-polish-v1` selection with a 0.2.88 capability peer.

The signed staging APK is `/sdcard/Download/FingerFight-0.2.89-staging.apk`, package `io.github.ppatsis.fingerfight.staging`, version code 100. APK Signature Scheme v2 verified with the existing staging certificate `ffa64e139434836af9eaab657d958730afc8aeda2cbc700e435ba43912aec7c6`. SHA-256 is `f76700c582d5bbb0db665e6f1c82632a7b7af34d6cdd1c77c69117fd34796da3`.

The initial four-account campaign attempted its planned 20 matches. Two private RPS matches passed, including data-channel recovery. Two live Finger Fight variants hit the round watchdog because the harness omitted the required aspect ratio and landmark field. Duplicate commitments amplified retries until the watchdog. The fixture now supplies a valid puppet payload and identical repeat commits leave retry timing to the existing watchdog. All sixteen turn-based matches completed and returned HTTP 404 to outsider reads. The initial harness marked them failed when it compared the two player-relative health arrays in the same order. The assertion now reverses the guest view and checks that the two winner flags disagree.

The campaign made 189 supervised API requests. Fixture traffic contained no photographic payloads. The staging accounting sample showed zero active queue tickets, TURN slots, credentials, and billed bytes. Cleanup deleted one original fixture. The rate limit prevented cleanup of the remaining three before their transient credentials were lost. Subsequent runs are limited to 100 supervised calls per rolling minute and use the existing authenticated deletion flow before trying a fresh sign-in. Campaign seeds are scoped to each account and match. Use `--matches=1,3,5,6` for a bounded rerun. The original structured report is in `.git/playtest-reports/0.2.89-campaign-initial.json`.

Release regression results were 555/555 application, 73/73 backend, and 20/20 approved animation tests. The bounded four-match rerun passed 4/4 over staging, covering a Finger Fight match with injected delay and duplication, an embedded Lightning match, and two concurrent turn-based matches with isolated results. Both live peers recorded Final Strike presentation. Gift Wrapped and Deep Freeze were reported by the two matches. The rerun used 58 supervised API calls, emitted zero photographic payloads, and showed zero TURN credentials or reported relay bytes before and after. All four rerun accounts were deleted successfully. Four queue admission probes returned `queue_disabled`. Report `.git/playtest-reports/0.2.89-campaign-focused.json` contains durations, trace events and resource counts. A separate retry exited at account registration with a transport failure before creating any matches. Its report is `.git/playtest-reports/0.2.89-campaign-transport-abort.json`.

## Multiplayer validation campaign

The full corrected 20-match validation uses seed `ff089-validation` and checkpoints locally in `.git/playtest-reports/0.2.89-validation.json`. The existing supervisor limits itself to 100 calls per rolling minute and at most two concurrent matches. The physical Android test uses the separate interactive private host, with normal Finger Fight as its first scenario.

A read-only staging D1 check confirmed three original registered fixtures, FF-Test-02 through FF-Test-04. Their software authenticators generated private keys in memory during the original campaign and the process has exited. Account deletion requires a recently authenticated session and the project currently exposes only the self-service deletion route. There is no remaining fixture passkey or session available to authenticate that operation. Leave these three pending an explicitly approved staging operator cleanup route.

### Proposed staging matchmaking and TURN window

The read-only preflight found queue admission disabled, relay disabled, photo sharing disabled, no TURN secrets or billing-window bindings on `fingerfight-stage`, and zero staging Cron schedules. The provider inventory returned one account TURN key and no dedicated staging key. The account TURN analytics query for December 1–12 returned no usage groups and no API errors. This is sampled TURN usage only. Confirm current total shared Realtime usage and the actual account billing-period dates before activation.

1. Use only the `fingerfight-stage` Worker and D1 database. Arrange participant-only admission for `/queue/*` and `/rtc/config` on the staging origin, with an access mechanism verified to work from the Android APK. If no compatible route restriction is available, a short public window alone does not isolate the fixtures. Keep queue admission closed until this is resolved.
2. Obtain a dedicated staging TURN key and minting token, plus an account-scoped Account Analytics read token. Supply `TURN_KEY_ID`, `TURN_ACCOUNT_ID`, `TURN_API_TOKEN` and `TURN_USAGE_API_TOKEN` on staging. Store the two tokens as Worker secrets. Verify the analytics response and actual UTC billing-period dates for `TURN_BUDGET_START` and exclusive `TURN_BUDGET_END`. Keep the period at most 32 days. Do not use static `TURN_SERVERS_JSON` or production credentials.
3. For a first window, budget two pairs, at most ten minutes, four expected initial credentials, and no planned renewal. Set staging-only caps of eight issues in the verified accounting period and four active slots. An existing active slot lasts through the credential lifetime plus a mint-time margin, so wait for slots to drain before a second wave. Keep the 700 GB account TURN cutoff or lower it based on verified shared headroom. Disable photo sharing and keep relay-only ICE for random peers. The existing application permits 12 relay requests per player per hour, uses 600-second credentials, and advertises refresh after 540 seconds. The supervisor should stop at 100 API calls or 10 MB of measured test traffic, whichever comes first. That byte figure is an operational stop threshold, not a provider cap. Expect tens to low hundreds of KB of application payload for two short games based on the prior bounded run, plus TURN, ICE, and encrypted transport overhead.
4. Arrange a staging-only revocation monitor using existing scheduled Worker code if there is a Free Cron slot, or prepare an authenticated operator revocation run using the dedicated key. Capture the current staging Worker version and bindings before the window. After separate owner approval and successful preflight, set `TURN_RELAY_ENABLED=true` and `DISABLE_RANDOM_MATCHMAKING=false` on staging for the scheduled window only.
5. Close admission and restore `DISABLE_RANDOM_MATCHMAKING=true` and `TURN_RELAY_ENABLED=false`. Have fixtures cancel searches and close connections. Retain the staging key and secret during revocation, verify provider HTTP 204 and no unrevoked live staging credentials, and allow any unrevoked credentials and queue leases to expire. Then restore the captured staging configuration and temporary route or schedule changes. Verify that a staging join again returns HTTP 503 `queue_disabled` and private staging play still opens. A Worker rollback does not restore or erase D1 rows.

Cloudflare documents 1,000 GB/month shared Realtime TURN and SFU egress allowance, 100,000 Workers Free requests/day, and D1 Free limits of five million reads and 100,000 writes/day. The application's TURN cutoff is based on the account TURN aggregate. Actual remaining shared allowance depends on billing-period use across Realtime products. No billing change or queue activation was made.

Provider references are [Realtime pricing](https://developers.cloudflare.com/realtime/sfu/platform/pricing/), [TURN analytics](https://developers.cloudflare.com/realtime/turn/analytics/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), and [Worker rollback limitations](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/index.md).

### Completed automated validation

The corrected campaign passed **20/20** from 16:06:21 to 16:10:07 UTC on December 12, 2026. The four native games were Finger Fight, two standalone RPS matches, and one embedded Lightning match. They included delayed and duplicated input, a recovered data-channel closure, four Final Strike names, and matching disclosed inputs, health, and winners. Sixteen concurrent turn-based matches completed with matching histories and player-relative health. All sixteen outsider reads returned HTTP 404. The campaign made 194 supervised API requests with zero HTTP 429 responses. It recorded 259 application packets (31,919 bytes) and zero photographic payloads. Staging D1 showed zero active queue tickets, TURN slots, credentials, issues, and reported relay bytes before and after. All four new fixtures were deleted. The initial report from the previous session remains separate.

The headless renderer follows the legacy presentation fallback when it cannot mount the approved SVG. The validation harness now asserts the approved per-gesture assignments received by both peers, separately from the renderer fallback recorded in the results. This distinction preserves the network agreement check even when both headless presentation IDs are empty.

### First physical room

The private owner-test peer connected directly to the joined client (local host, remote peer-reflexive ICE). Both readied and the host entered round one. The channel dropped during the intro and reconnected in about 1.4 seconds. The host restored the same room with a fresh round ticket. Its fixture camera reached ready, but the round returned to lobby before it armed or either player committed input. The owner's screen and app/network state at that point are needed to distinguish camera preparation failure from an app or network interruption. The peer was readied again in the original lobby. The first two local, redacted exports are `.git/playtest-reports/0.2.89-android-first.json` and `.git/playtest-reports/0.2.89-android-intro-abort.json`. Standalone RPS, embedded Lightning, Final Strike, rematch, deliberate interruption, concession and background/resume acceptance follow a completed normal Finger Fight round.

The extra animation-assignment check passed in both standalone RPS and embedded Lightning. Both peers reported the same approved three-ID assignments for each played RPS round. The earlier attempt stopped at a transient staging fetch error and deleted its two created fixtures. The successful rerun deleted all four accounts. Reports are `.git/playtest-reports/0.2.89-validation-animation.json` and `.git/playtest-reports/0.2.89-validation-animation-rerun.json`.

### Physical Android pause defect and 0.2.90 fix

The owner confirmed their responsive Android client remained in Round 1 with RECONNECTING, no live camera, and no countdown or acquisition. The host trace showed a token-authenticated recovery and fresh round ticket followed by local camera readiness without guest readiness. It never recorded a timer start or a committed input for that attempt. The subsequent host trace also captured a new disconnection during intro. Original state was saved to `.git/playtest-reports/0.2.89-android-paused-final.json` before restarting or deploying.

A modern guest deliberately ignores the legacy host sync packet to protect its independently confirmed score. Its local round index still includes the paused Finger Fight round. It therefore ignored the host's fresh announcement for the same round because the normal packet check expected the next round number. Accept a fresh ticket for the same paused round and mode while preserving both independently computed scores. Recreate camera preparation through the usual round entry point and require the usual two-peer readiness exchange before starting. Rounds that have started accepting input retain their original lock, timing and acknowledgement rules.

The two-client native regression reproduced the failure against 0.2.89 with both data channels open, the host in intro on a fresh ticket, and the guest paused on its previous ticket. It passed four cases on 0.2.90, dropping either peer's channel during intro or after camera start was armed. All cases verified equal replacement tickets, preserved health and history, restarted countdowns, and matched post-recovery inputs and results. The redacted comparison is in `.git/playtest-reports/0.2.90-reconnect-regression.json`.

0.2.90 is deployed to staging from `5398ea6`. The full application suite passed 555/555 and the staging smoke passed. The signed staging APK `/sdcard/Download/FingerFight-0.2.90-staging.apk` has package `io.github.ppatsis.fingerfight.staging`, version code 101, and the existing v2 signing certificate. SHA-256 is `97697dfdac7450100ecad2feb3e67b21c4a544043055670b8641c5c04eb706b7`. Physical acceptance requires the Android guest to start its camera, arm the same replacement round, accept input, and agree on the result after an interrupted preparation. The corrected interactive peer exposes its readiness flags for this check.

The first 0.2.90 retest host later exited when its retired signalling socket emitted a DNS error without a Node listener. The test peer now keeps an error listener on that socket so late errors cannot kill the process. A synthetic DNS failure verified that the active handler still receives the error. The replacement room was verified listening through staging signalling.

The owner hosted the 0.2.90 physical retest in standalone Rock Paper Scissors. The CLI joined over direct WebRTC and recovered a short lobby disconnection before Ready. The game then armed the camera timer, disclosed both players' inputs, and reached results on the CLI after five rounds, with the CLI winning 2–0. The owner's results screen still needs comparison. This run exercised physical gameplay and lobby recovery. The interrupted Finger Fight preparation retest remains pending. Local trace is `.git/playtest-reports/0.2.90-android-rps-results.json`.

## 0.2.91 physical findings and layout fixes

The owner's Android and the CLI agreed on the standalone RPS 2–0 result. The remote pose mismatch came from the old fixture's snapshot override. Its RPS observations carried recognisable landmarks, but the override discarded those landmarks and rendered every RPS choice from a numeric count of zero. The same incorrect reveal was preserved in results. The replacement fixture provides anatomically distinct landmarks and uses the normal puppet-only snapshot path. It tests all three gestures and counts 0–10. The interactive opponent also follows the real camera-based Final Strike controller and exposes `strike success|wrong|timeout|skip`.

The old host hit a Node signalling socket crash with DNS `EAI_AGAIN`. A prior harness fix catches late socket errors and was independently exercised. Other host attempts ranged from a direct channel opening without a completed lobby request to a request that dropped before acceptance. When Android hosted, the CLI reconnected in the lobby and completed five rounds over direct WebRTC. The evidence does not identify the owner's connection as the cause. A rejoin timeout is ambiguous and the saved room remains eligible during its existing age window. Connection copy gives an actionable player-facing explanation while the trace retains join, rejoin and close categories. The physical Finger Fight camera-preparation interruption still requires acceptance.

The Arena selector groups Dice and Done at the right. The primary menu rows have a common gap, with the raised button edge included in the row dimensions. Warnings and Rejoin scroll with the existing menu. The lobby Hand Appearance card has a constrained grid and a flexible, ellipsised description. The results carousel reserves space for the full-height sticky cast and its fade, allows card captions to wrap, and labels standalone RPS by round.

Staging 0.2.91 serves `9ad57d7` and passed its smoke check. The signed Android APK is `/sdcard/Download/FingerFight-0.2.91-staging.apk`, package `io.github.ppatsis.fingerfight.staging`, version code 102. APK Signature Scheme v2 verified with the existing staging signer. SHA-256 is `2703fd4988bcdb4103744ef318f25392d20a91fecab143d2a6e6813a39d397fe`. Browser evidence is in Android Downloads under `FingerFight-0.2.91`. The native two-client reconnect regression passed both host and guest interruptions during round preparation.

Final regression totals are 557/557 application, 73/73 backend, 20/20 approved animation tests, and two native WebRTC round-preparation reconnect cases. The existing completed 20/20 staging campaign remains the full-run baseline. The two 0.2.91 repeats checkpointed successful live Finger Fight and RPS matches before the PRoot/libuv process abort. A bounded follow-up was also interrupted. The partial reports are `.git/playtest-reports/0.2.91-validation*.json`. Their interrupted fixture cleanup is unconfirmed. The updated headless campaign verifies every revealed RPS pose against its committed gesture and the other client's history.

Firefox measured the two visible menu gaps at 11 CSS pixels each at 320, 360, 390 and 430 px. The max-length 12-cosmetic description fixture retained the same card and preview dimensions as the empty description and all buttons fit. The carousel kept all three cards clear of the cast when brought into view and used numerical round labels. Browser camera-observation checks covered successful Final Strike, a recognised wrong pose, no-hand timeout, and Skip. Success emitted steps 1–3 and mounted an approved finisher. A spectator received step one within 0.1 seconds of the winner's displayed countdown in a focused browser run. A separate rendered run mounted Bubble Trouble with the same ID on both sides.

Physical 0.2.91 Finger Fight on owner Android and the CLI passed the preparation-interruption test from the peer trace. After both sides armed Round 1, the CLI deliberately closed its data channel. The transport recovered, Round 1 reopened with a fresh ticket, and Android acknowledged the replacement camera start. Both players disclosed inputs on the replacement ticket. The CLI showed 1 finger and Android guessed 3, leaving health at 2–2. Round 2 armed normally. The owner can compare the on-screen restart and result with `.git/playtest-reports/0.2.91-android-finger-reconnect-resolved.json`.

The owner confirmed the Android restart and result after the deliberate Finger Fight interruption. The preparation-reconnect physical acceptance passed. Standalone RPS remote-pose acceptance is a separate playtest.

In the following physical standalone RPS test, Android and the test peer each registered Rock, Paper and Scissors in the first three rounds. The test peer reached results after round 11 with Android winning 2–1. The CLI received the Final Strike finisher event and displayed Bubble Trouble via its headless fallback. The owner still needs to confirm the live and saved opponent poses and Android finisher playback. The local trace is `.git/playtest-reports/0.2.91-android-rps-pose-results.json`.

The owner confirmed that Rock, Paper and Scissors matched the remote puppet during live reveals and in Results, and that Bubble Trouble played on Android. In the same 0.2.91 physical session the owner confirmed the preparation-reconnect test and completed the standalone RPS match with a 2–1 win. This closes the 0.2.91 physical pose, reconnect and Final Strike acceptance checks.

## 0.2.92 menu animation and RPS presentation

The room-code input now watches the visible viewport while focused. The decorative duel remains behind menu controls and pauses when the keyboard reduces the visible area. The native input and scroll behaviour stay in place. Midnight Express uses the existing 1240 × 413 painting's roof spans and projects them through the scrolling, mirrored, cover-cropped panorama. Both fighters run across roofs, clear the coupling gaps, and turn only after landing.

Camera feedback uses a large tracked number or gesture, a smaller retained-selection or detection caption, and responsive amber instructions. Gesture Practice and Final Strike use the same visual treatment. Standalone live RPS uses the existing synchronized timer for Rock, Paper, Scissors, and Shoot. The first three cues divide the acquisition interval into thirds and Shoot is tied to expiration. Existing short effects supply the beat. Current approved voice sets contain no recordings of those four words.

0.2.92 is deployed to staging from `16e7f19` and passed staging smoke. The signed APK `/sdcard/Download/FingerFight-0.2.92-staging.apk` has package `io.github.ppatsis.fingerfight.staging`, version code 103, and the existing v2 signing certificate. SHA-256 is `d3075520ad987a8f06fbd0a76bc378d865cbe65bbd97b8bb6f779d0d960254bf`. Packaged HTML, styles, recognition controller and train geometry match the Android staging export.

Regression passed 560 application, 73 backend, 20 approved animation, and 21 focused timing and terrain tests. Four native two-client runs verified pacing A, pacing B, and a five-second fixed timer. They covered an older countdown UI, replacement while camera start was armed, and a disconnect during Paper. The two peers agreed on deadlines and results. No gesture was disclosed during acquisition. Rendered evidence and the native run summary are in `/sdcard/Download/FingerFight-0.2.92/`.

Firefox rendered wagon crossings by both fighters in both directions, with 30–42 CSS px of measured clearance in the captured samples. Camera measurements at 320, 360, 390 and 430 CSS px were 24–32 px for numbers and 18–24 px for gesture names. The strip stayed within its frame and the switch remained accessible. The evidence includes the four RPS callouts. The software-keyboard fixture held layout at 810 px while supplying visible viewport heights of 810, 500 and 810 px. Input retained focus and the duel hid and restored. A headless native browser attempt did not change its visual viewport independently, and the Android device bridge listed no attached handset. A physical Android IME retest remains pending. The evidence is also stored locally under `.git/playtest-reports/0.2.92/`.

## 0.2.93 Package A checkpoint

Integrated the owner-approved V9 idle sparring renderer and 22 exchanges into the staging match controller and Animation Review Studio. On compatible peers the draw sequence and stance derive from the existing round ticket. Paused, resolved, terminal and exiting gameplay releases the rig. Reduced-motion settings retain the existing stationary presentation. Verified archive integrity and 19 seeded two-cycle catalogue runs for coverage, repeat avoidance and deterministic selection. This archive supplies no standalone test runner. The rendered and physical acceptance gates remain open at this checkpoint.

## 0.2.93 Package B checkpoint

Integrated the approved Finger Guess catalogue into resolved staging Finger Fight rounds and the Animation Review Studio. Uses the existing peer phase and capability flow. Correct guesses animate the guesser hitting the pointer, misses animate the pointer defending, and unavailable inputs use the existing path. The active owner is cancelled on pause, reconnect, exit, round replacement and when the clip ends. The approved V1 cue recipe uses the effects mixer and scene-scoped cleanup. The results carousel records the executed mounted clip. The seven supplied Finger Guess tests passed. See the approved inventory below and ROADMAP.md for physical acceptance and the remaining release gates.

### Approved archive provenance

| Archive | SHA-256 |
| --- | --- |
| FingerFight_Sparring_Integration_Package_V9-2.zip | `0866bdce130b47d90546b0aa956cd07b3b1e293f7b7c2b992be78db68fd9fc22` |
| FingerFight_Finger_Guess_Integration_V1.zip | `3c1f155c762c750eb82917b74a26bc40b8a3d5619b1aa84416df811b58db94f8` |

Both the ZIP integrity checks and the included SHA-256 manifests passed. Both archives were loaded from Android Downloads and extracted separately outside the checkout.

### Approved inventory

The V9 renderer keeps the historical `-v4` sparring IDs. The six stance families are Boxing, Karate, Muay Thai, Taekwondo, Kickboxing and Kung Fu.

| Pool | Stable ID | Animation |
| --- | --- | --- |
| Idle sparring | `spar-jab-parry-v4` | Jab & parry |
| Idle sparring | `spar-cross-high-guard-v4` | Cross & high guard |
| Idle sparring | `spar-hook-duck-v4` | Hook & duck |
| Idle sparring | `spar-body-block-v4` | Body punch & elbow block |
| Idle sparring | `spar-uppercut-slip-v4` | Uppercut & backward slip |
| Idle sparring | `spar-double-jab-v4` | Double jab & double parry |
| Idle sparring | `spar-jab-cross-v4` | Jab–cross & alternating guard |
| Idle sparring | `spar-counter-cross-v4` | Jab, parry & counter-cross |
| Idle sparring | `spar-front-kick-v4` | Front kick & forearm block |
| Idle sparring | `spar-roundhouse-v4` | Roundhouse & high block |
| Idle sparring | `spar-low-kick-v4` | Low kick & leg check |
| Idle sparring | `spar-side-kick-v4` | Side kick & step back |
| Idle sparring | `spar-sweep-hop-v4` | Sweep & hop over |
| Idle sparring | `spar-kick-counter-v4` | Kick, block & counter jab |
| Idle sparring | `spar-jump-punch-v4` | Jump punch & slip |
| Idle sparring | `spar-jump-kick-v4` | Jump kick & raised guard |
| Idle sparring | `spar-hop-counter-v4` | Low sweep, hop & return kick |
| Idle sparring | `spar-feint-v4` | High feint & low block |
| Idle sparring | `spar-triple-v4` | Jab, body punch & kick |
| Idle sparring | `spar-mutual-v4` | Alternating three-strike spar |
| Idle sparring | `spar-four-limb-flow-v4` | Four-limb flow · jab, cross, front, round |
| Idle sparring | `spar-switch-kick-v4` | Switch kick & return punch |
| Finger Fight hit | `guess-a01-v1` | Power Cross |
| Finger Fight hit | `guess-a02-v1` | Double Trouble |
| Finger Fight hit | `guess-a03-v1` | Uppercut |
| Finger Fight hit | `guess-a04-v1` | Body Blow |
| Finger Fight hit | `guess-a05-v1` | Hook Combo |
| Finger Fight hit | `guess-a06-v1` | Front Kick |
| Finger Fight hit | `guess-a07-v1` | Roundhouse Kick |
| Finger Fight hit | `guess-a08-v1` | Low Sweep |
| Finger Fight hit | `guess-a09-v1` | Flying Kick |
| Finger Fight hit | `guess-a10-v1` | Superman Punch |
| Finger Fight hit | `guess-a11-v1` | Tornado Kick |
| Finger Fight hit | `guess-a12-v1` | Martial Arts Combo |
| Finger Fight block | `guess-d01-v1` | Cross Guard |
| Finger Fight block | `guess-d02-v1` | Parry |
| Finger Fight block | `guess-d03-v1` | Duck & Miss |
| Finger Fight block | `guess-d04-v1` | Matrix Dodge |
| Finger Fight block | `guess-d05-v1` | Kick Catch |
| Finger Fight block | `guess-d06-v1` | Leg Check |
| Finger Fight block | `guess-d07-v1` | Sweep Escape |
| Finger Fight block | `guess-d08-v1` | Perfect Defence |

### 0.2.93 staging verification

The initial campaign ran against staged source `792d46f`. Final source `06ac945` was pushed to `staging/desktop-cpu-rps` and deployed at https://fingerfight-stage.fingerfight-ppatsis.workers.dev/. The final build endpoint returned version 0.2.93 and `06ac945`. The staging smoke check and the full application suite passed again after the actor ownership, decorative frame pacing and narrow-stage adjustments.

- Application regression 564/564. Backend regression 73/73. Previously approved animation suites 20/20. Finger Guess package regression 7/7. Sparring V9 supplies no standalone suite.
- The staged five-match campaign passed live Finger Fight, standalone RPS and embedded Lightning plus two concurrent turn-based matches. It covered delayed and duplicate messages, reconnection, Final Strike, disclosed inputs, matching outcomes and camera privacy. The four campaign fixtures were deleted. The orchestrator counted 55 API requests and 11,609 response bytes. TURN accounting recorded zero issuance and reported bytes. Random queue probes returned the expected disabled response. The campaign report is `.git/playtest-reports/0.2.93-validation.json`.
- The local mixed-version native WebRTC run used the released 0.2.92 source as guest and 0.2.93 as host. It exercised a rematch and recovered from a guest disconnection during camera preparation. Both clients finished with matching health and the new host negotiated legacy presentation. Report `.git/playtest-reports/0.2.93-mixed-version.json`.
- Firefox Studio exercised all 22 sparring and 20 Finger Guess entries in both positions and sampled intermediate frames. A separate Firefox fixture ran all 20 Finger Guess entries through the normal resolved-round controller, checked live health, animation identity in Results, and interrupted each mounted clip. Its mixed-version fixture used the established outcome presentation. The native WebRTC test client has no SVG renderer. Render evidence and native transport evidence cover different parts of the feature.
- Mixer instrumentation confirmed effects bus volume, master and effects mute, and cancellation of the V1 cue nodes while an unrelated effect continued. Physical Android audibility, cue quality, appearance variations, sustained performance and full visual acceptance still require owner testing.

- The 390 CSS px pass sampled three intermediate positions for every clip on both sides, checked arm counts and finite shoulder, elbow and fist coordinates, and verified cleanup. It exposed Low Sweep clipping at the edge. The final 320 CSS px pass used the Spartan and Santa appearances and verified the adjusted Low Sweep on both sides. The active paired stage also passed the CSS actor animation exclusion check.
- A 320 CSS px headless Firefox sample under PRoot produced a median frame interval of about 100 ms. That run did not provide an Android performance benchmark. Live sparring limits decorative redraws to about 30 per second. Frame pacing and camera startup under real device load remain physical acceptance items.
- On final source `06ac945`, the Firefox shared-room fixture played all 20 IDs in each local fighter position and found matching presentation IDs, captions and health. The hit and block Results screenshots were captured from this final source. The 320 px Studio frames and both campaign reports are in `/sdcard/Download/FingerFight-0.2.93/`.

The signed Android staging APK uses version code 104 and the existing staging v2 signer. Its bundled gameplay assets matched the final staging build inputs. Downloads path `/sdcard/Download/FingerFight-0.2.93-staging.apk`. SHA-256 `90b5e81c3a9d1b26a26874fa36d481f0c20b14b5d589c0d3764a6a72af0bc08b`.

## 0.2.94 presentation checkpoint

Implemented FF-088 through FF-093 on the existing staging branch. The role announcements run during the existing shared preparation and acquisition schedule. The common fighter fit covers the existing SVG rig reference and the full Low Sweep envelope. The paired stage holds during the final 350 ms of acquisition while the camera keeps running. Camera feedback shows accepted values separately from current observations and keeps SCISSORS on one line. Results actions share a two-column grid, including Waiting for host.

### Physical FF-092 reproduction

Install the signed staging APK on the same Android device used for the report. Compare 0.2.92 and 0.2.94 separately, with the same light, camera, puppet appearance and pacing. Start a Finger Fight match and then standalone RPS. Open the in-match menu early and enable **Gesture diagnostics**, then return to the match. In separate rounds, change a numerical count or RPS pose at roughly 900, 450 and 150 ms before the deadline, first in good light and then in lower but usable light. Include Rock to Paper and Paper to Scissors changes. Hold the new pose through the lock. Note the match version, mode, round, approximate timing, visible gesture and locked value. If both peers participate, record both sides independently. From Results → Diagnostics, use **Copy diagnostics** and save the JSON with the notes. The in-match menu also has **Copy diagnostics**. The opt-in match export carries timing and recognition summaries, without photos or raw landmark sequences.

Compare `captureRemainingMs`, `remainingMs`, `captureMono`, `inferenceMono`, `processedMono`, `stabilised`, `accepted` and the lock event. A late physical pose can be sampled too late, fail classification or lack the second observation required by existing RPS logic. The synthetic low-rate checks separate these cases from a valid frame processed during settling. The cause of the owner's physical report remains open pending an on-device trace.

### Staging and Android delivery

Final source `0717f1c` was pushed to `staging/desktop-cpu-rps` and deployed as 0.2.94 at https://fingerfight-stage.fingerfight-ppatsis.workers.dev/. The build endpoint and staging smoke check matched that revision. The signed Android staging APK is `/sdcard/Download/FingerFight-0.2.94-staging.apk`, version code 105. The bundled HTML, CSS and camera/gameplay modules match the final Android build inputs. The existing APK v2 signer verified. APK SHA-256 `aa1110138924822e2f6d8bff51c378ff8ad2bbb7f4a07026fd26948e37f52bf1`.

The local native WebRTC run completed a rematch and recovered after an interruption during camera preparation with no reported failures. The bounded report is `.git/playtest-reports/0.2.94-reconnect.json` and is also in the Downloads evidence folder.

Firefox sampled the moving Midnight Express panorama for 28 seconds. Both fighters crossed painted gaps and cleared the roof by about 44 CSS pixels at the sampled jump peaks. They closed to a 66 px exchange distance and separated by up to 296 px. Captures show the exchange and both jump positions. At 320, 360, 390 and 430 CSS px, the fixture checked single-line ROCK, PAPER and SCISSORS, selected and missing states, equal Results action dimensions in enabled and Waiting for host states, and consistent neutral rig dimensions and sole references across controller handoffs. Images and measurements are in `/sdcard/Download/FingerFight-0.2.94/`.

The final application suite passed 564/564. Backend passed 73/73, the existing animation archive suite passed 20/20 and the Finger Guess archive passed 7/7. Firefox verified no paired painter layers during FIGHT, active choreography during acquisition, and frozen sparring geometry during the final-input window. Actual playback samples included idle sparring, Finger Guess hits and blocks, RPS and Lightning signatures and a Final Strike finisher from both sides. The sampled base fighter height was 156 CSS px through each handoff in the common Studio viewport.

## 0.2.95 FF-094 performance checkpoint

The 0.2.92 gameplay path has CSS decorative motion and no imported V9 renderer. The 0.2.93 and 0.2.94 imported renderer source is identical. 0.2.94's scheduler limited frequency and froze the final 350 ms, but each active update still interleaved SVG mutations with screen matrices, bounding rectangles and a second attacker pose. That forced synchronous browser geometry work during the same acquisition window in which MediaPipe runs.

The revised renderer caches the SVG hierarchy, footwear geometry, canvas contexts and shadow drawing at mount. It calculates contact and grounding numerically, updates each actor once and skips identical SVG writes. The live scheduler adjusts decorative cadence from frame timing, drawing cost and camera workload, with an approved static stance under sustained severe load. Camera resolution, inference policy, acceptance, timing and scoring are independent of that budget.

In the controlled Firefox PRoot fixture with a repeated 6 ms synthetic camera task, 0.2.94's renderer at the matched 30 Hz cap ran at 24.8–25.2 delivered animation-frame callbacks per second. Median renderer updates took 13–14 ms and p95 took 22 ms. The first optimized run yielded 31.7–32.9 callbacks per second, a 2–3 ms median update and an 8 ms p95, with no per-update screen matrix or bounding rectangle reads. Camera task cadence p95 was 67–83 ms before and about 67 ms after. The current renderer-off control delivered 60 callbacks per second in that short run. The CSS-only pre-sparring reference delivered 47.1, under variable host load. These are controlled browser measurements with synthetic work and no physical camera. MediaPipe and Android performance require the on-device comparison.

Focused camera, accepted-input, Lightning and sparring selection checks passed 30/30. The opt-in match export includes camera FPS, inference duration, capture and processing times, frame intervals, sparring update costs, long tasks where supported and browser heap samples where exposed. The diagnostic **Disable decorative sparring for test** switch changes presentation only.

### Midnight Express encounter checkpoint

Midnight Express now enters the same approach, exchange, knockout and challenger replacement controller used by Desert Ruins. Train geometry gates contact, keeps the exchange on its moving wagon and drives long jumps for the standing fighters. A defeated actor follows the shared fall pose, can drop through a gap, and is removed before a fresh challenger enters. The survivor stays at the end of the encounter and walks to meet the next challenger. A 42-second controlled browser run saw six challenger replacements, combat exchanges, and jumps by both fighters. Five captures are in the 0.2.95 evidence folder.

### FF-014 recording and scheduling checkpoint

The live cue fires from the existing banner event or terminal result transition. A bounded, single-source queue waits behind a speaking clip until the next event expires. It evicts stale work on round, scene, reconnect, context, mute or voice changes. Ready clips use the announcer bus and duck the music bus briefly. Cancellation restores the music envelope. Asset fetching and decoding never block the game. Existing recording paths, credits and offline delivery stay in use.

| Pack | Recording coverage used in this release | Original source |
| --- | --- | --- |
| Aimee Smith | Rounds 1–6, Fight, Perfect on a confirmed hit, K.O. and Game Over for a defeat | [Fighting Female, CC BY 4.0](https://opengameart.org/content/announcer-voice-pack-fighting-female) |
| VoiceBosch Dragon | Rounds 1–3, Fight, Knockout and Victor on the win result | [Dragon, CC BY-SA 4.0](https://voicebosch.itch.io/dragon-announcer-audio-pack) |
| VoiceBosch Mr. Happy | Rounds 1–3, Fight, Bonus Round for Lightning, Victory and Defeat | [Mr. Happy, CC BY-SA 4.0](https://voicebosch.itch.io/mr-happy-announcer-audio-pack) |

The original Aimee Smith archive and the two VoiceBosch track lists lack Rock, Paper, Scissors, Shoot, Blocked and Final Strike. Final Round refers to a different event. The rhythm and existing effects cover the unmapped calls. Other audition gaps are Draw, literal Hit, Attack and Defence, literal Lightning Round, and higher round numbers for each voice set. Proposal for owner approval is to commission a human performer, record clean mono PCM WAV at 48 kHz, request short individually timed takes for the four RPS syllables and longer alternatives for the outcomes, and obtain written commercial interactive-game, advertising, worldwide redistribution and editing rights for the selected takes. Audit pronunciation and timing before bundling. No new takes ship here.

### Physical camera and audio checks

On the same Android device, compare the signed 0.2.92 build with 0.2.95 at the same arena, lighting, hand style, camera, mode and pacing. In 0.2.95, open the match menu and enable Gesture diagnostics. Play at least three matches with sparring on, then three with **Disable decorative sparring for test** enabled. Copy each results diagnostic export and note Android model, settings, actual observed FPS, late gesture behavior and which poses were missed. Repeat the 0.2.94 final-second gesture sequence and compare capture, inference and acceptance times. Include one run long enough to observe memory behavior across rematches. Browser memory and long-task values appear only where the platform exposes them. These traces carry timing and recognition summaries without photographs or raw landmark sequences.

For each recorded voice, play Round, Fight, Lightning, a decisive result and a rematch with the game offline where applicable. Verify voice onset, temporary music ducking, recovery after interruption, mute during a clip, and cancellation when the next round starts. Studio does not change in this package. Physical Android camera, audio and repeated-match memory acceptance remain open.

### Final 0.2.95 verification and delivery

Final stage source `747974e` is at https://fingerfight-stage.fingerfight-ppatsis.workers.dev/. The staging build endpoint and smoke suite passed. The signed version-code-106 staging APK is `/sdcard/Download/FingerFight-0.2.95-staging.apk`. Its embedded app, renderer and audio modules matched the Android build, and the existing v2 signer verified. APK SHA-256 `fc911acfc5e6b5aaa3ca05655e256f4467906036d167959f347b1abd5e42fe30`.

Application passed 565/565, backend 73/73, legacy animation package tests 20/20 and Finger Guess tests 7/7. The current-version and 0.2.94 mixed-version local WebRTC runs each passed the rematch and reconnected after a camera-preparation interruption. Browser captures and the native reports are in `/sdcard/Download/FingerFight-0.2.95/`.

The repeat browser fixture on final source measured 31–35 FPS for the original paired renderer and 36–38 FPS for the optimized renderer at the same nominal drawing cap. The renderer-off control measured about 59 FPS and the CSS-only reference about 53 FPS. Renderer update median fell from 12–14 ms to 2–3 ms. P95 fell from 19–21 ms to 5–6 ms and p99 from 20–27 ms to 7–10 ms. The median delivered frame interval went from about 33 ms to 17 ms in the repeat, with occasional slow tails in both modes. Geometry reads per paint fell from about eight to zero and SVG/DOM mutations from roughly 57 to 31. Synthetic camera callback cadence stayed around 33 ms median, with more variable tails. The 22 exchanges were exercised from both sides at four intermediate frames. Limb bounding boxes in the sampled comparison differed by up to 6.3 CSS px from the previous layout-driven projection. Chromium's profiler connection failed in PRoot, so there is no separate style or GC trace. There was no attached Android device. Native MediaPipe latency, long-run heap behavior and Android FPS remain open.

The actual banner controller scheduled the Dragon Round, Fight and K.O. sources in an instrumented local audio fixture. Recorded onset after banner creation was 152 ms for the cold first load and 13–14 ms for subsequent events in that run. The audio queue test also exercised busy playback, event expiry, mute, cancellation and the music return envelope. Headless audio timing is scheduling evidence. Physical audibility and mixing remain open.

## 0.2.96 FF-095 diagnosis

The round owns one RAF and advances a shuffled catalogue from elapsed time. Clip completion never stops that RAF. The 0.2.95 policy turns a smoothed maximum of frame interval or inference-plus-paint above 52 ms into an infinite paint interval. On that path the renderer explicitly paints time zero once and waits for sustained pressure to subside. This reproduces the observed stationary pose under sustained ordinary frame pressure in a controlled timing trace. The owner's device trace is unavailable, so the actual pressure that triggered the physical report remains unconfirmed.

### FF-095 continuous playback checkpoint

The adaptive scheduler now keeps painting elapsed-time choreography under moderate pressure. Static posture requires sustained frame stalls plus heavy camera or paint work and has an explicit recovery window and diagnostic reason. The sequence rotates all six stances and blends the opening guard of each exchange from the previous stance. The focused test traversed three complete bags at a simulated 57 ms frame interval, including the severe fallback and recovery paths. Stage ownership and the 350 ms input-priority window are retained.

### FF-096 catalogue audit checkpoint

The approved total of 79 is 17 expanded RPS attacks, 3 compatibility Lightning attacks, 17 generic Final Strike finishers, 20 Finger Guess hits and blocks, and 22 paired sparring exchanges. Origami Prison includes three separately approved forms. Piano Drop V5 and Ghost Hand Slap are outside the approved gameplay total. Arena Studio rows are aliases or placeholders. The three populated arena rows point to generic Final Strike assets and confer no arena-specific match eligibility.

0.2.95 advanced all three RPS bags at the start of each RPS round, including draws and the two gestures that never won. A bag could also be left with only the previous executed ID, in which case the picker returned the first entry in catalogue order without consuming the bag. For Paper that entry is Paper Storm. The code therefore permits recurrence beyond ordinary shuffling, though the owner’s recording alone cannot identify which path produced individual repetitions. Generic finishers also sampled independently outside a shuffled bag, and private Finger Guess rematches used the same room seed.

### FF-096 selection correction and FF-097 prototype checkpoint

Live round packets still carry a shared candidate ID per gesture. Only the winning gesture consumes its reservation. CPU matches select after the outcome resolves. The bags persist across rematches in the running app, and the recorded match result now carries the selected and executed IDs separately. Finger Guess private rematches derive their cosmetic bag from the new match's shared opening ticket. Approved generic finishers use one shuffled bag. See ANIMATION_CATALOGUE.md for approval, renderer, Studio and actual activation paths.

The Firefox gameplay fixture forced two full standalone CPU cycles for each gesture. All five Rock, seven Paper and five Scissors IDs were selected twice, including all three Origami Prison forms. The continuing fixture covers embedded Lightning, compatible and legacy host selection, Finger Guess and Final Strike.

The initial +15% tall portrait prototype clipped approximately 6.5 CSS px during reviewed Low Sweep samples at 390 and 430 px. The final candidate starts at +10% on tall narrow portrait and caps at +12.5% on wider tall portrait. It brings the ordinary actor centers inward to reserve fall clearance, preserves the sole reference and camera sizes, and uses a single shared fighter height. Landscape, desktop and compact-height layouts keep the previous fit.

### 0.2.96 staging and Android checkpoint

Staging source `eb457be` deployed successfully and passed HTTPS and backend smoke. The second source commit gates the new Finger Guess opening-ticket seed behind a bilateral `pairedVariety` capability. A real native WebRTC run with the 0.2.95 guest exercised a preparation interruption, recovery and a rematch, with two matches completed and the new capability disabled.

The bounded candidate staging campaign passed five of five cases with seed `961214`, 67 gameplay service API requests, zero relay or peer-admission requests and zero photographic payloads. All four temporary accounts were deleted. Queue admission returned the expected 503. The final resource snapshot had zero active tickets, slots and TURN credentials. The initial D1 reading was unavailable. The reports are in `.git/playtest-reports/`.

The APK is `/sdcard/Download/FingerFight-0.2.96-staging.apk`, package `io.github.ppatsis.fingerfight.staging`, Android version code 107. The v2 signature matches the existing staging signer, and the packaged HTML, controller, paired renderer, combat animation module and CSS match the final Android web export. APK SHA-256 is `78703259a98fdbb54f4a52cd2006eac67b7ba9b7372e334308b95fdf14bb690d`.

### 0.2.96 rendered reachability and Android acceptance

The Firefox controller fixture selected and executed each of the 17 expanded RPS attacks twice per path across standalone CPU, CPU Lightning, standalone private host and private host Lightning. It also exercised the three legacy Lightning signatures twice each, all 12 Finger Guess hits and eight blocks twice each, and all 17 generic finishers twice each. A forced Paper mount failure retained the requested Origami Prison crane ID for diagnostics and displayed the actual Mummy Wrap fallback in Results. The sparring render traversed 44 exchanges over 76.38 seconds of elapsed fixture time, using one mount, all 22 exchanges and all six stances.

Before and after PNGs, selected and executed ID counts, and rendered timeline data are in `/sdcard/Download/FingerFight-0.2.96/`. At 320, 360, 390 and 430 CSS px the common rig height changed from 122.4, 138.4, 150.4 and 166.4 px to 134.6, 152.2, 169.2 and 187.2 px respectively. The camera widths matched at every size. Sampled Low Sweep horizontal clearance for both sides was 5.8, 6.5, 4.0 and 4.4 px respectively.

On Android, compare 0.2.92, 0.2.95 and 0.2.96 on the same handset with the same arena, player cosmetics, camera and lighting. In 0.2.95 and 0.2.96, enable **Gesture diagnostics** in the match menu. Play at least three matches with sparring on and three with **Disable decorative sparring for test** enabled. Capture one long acquisition window and one low-light sequence with gesture changes at 900, 450 and 150 ms before commitment. Use **Copy diagnostics** in Results to save timings after each match. Compare camera cadence, inference and acceptance delay, frame intervals, fallback counts and available heap samples across repeated rematches. Also review clearance with wide hits, RPS effects and large Final Strike props. The handset performance, final scale and visual acceptance remain open.

### 0.2.96 browser performance comparison

The short headless Firefox PRoot fixture used a synthetic 6 ms camera-like task on a nominal 32 ms cadence. The pre-sparring 0.2.92 CSS-only proxy measured 37.0 RAF/s with frame intervals of 16.7/116.6/199.5 ms (median/p95/p99). 0.2.95's paired painter measured 33.6–38.2 RAF/s, median update cost 2–3 ms, p95 frame interval 50.0–50.4 ms and p99 83.3–150.1 ms. 0.2.96 continuous painting measured 34.6–41.2 RAF/s, median update cost 2 ms, p95 34.1–66.5 ms and p99 50.5–100.0 ms. The current off mode measured 59.6 RAF/s at 16.7/17.3/17.4 ms. Both paired painters produced zero synchronous geometry reads and about 31 mutation records per paint. The synthetic camera-task median was 6 ms in every mode. Synthetic camera cadence, frame stall counts and the individual runs are in browser-performance.json in the Downloads evidence directory. Browser runs vary, and actual Android compositor FPS, MediaPipe inference, input latency and repeated-match memory still require the handset comparison above.

The supplemental frame pass sampled 18 intermediate frames for each of eight Finger Guess attacks, with both placements at each width. The sampled horizontal clearance was at least 5.5, 6.2, 3.6 and 4.0 px at 320, 360, 390 and 430 CSS px respectively. This includes Power Cross, Roundhouse Kick, Low Sweep, Flying Kick and Tornado Kick. The Downloads evidence index includes successive sparring frames and the portrait comparisons.

The final application suite passed 566/566 with the Node test runner limited to three workers. A higher-concurrency run had one native-auth timing assertion and one cancelled announcer test. Both passed on the complete rerun. Backend passed 73/73. The supplied animation suites passed 20/20 existing animation checks and 7/7 Finger Guess checks. The Downloads visual index also contains intermediate RPS and large finisher samples at 320 and 430 CSS px. Wide scenery effects can reach behind the health bars in the rendered samples. The handset review includes the full large-prop sequences and HUD clearance.

## 0.2.97 FF-089 approved source checkpoint

Recovered the delivered 0.2.96 branch at `0014339`. The V4.2 source is `/sdcard/Download/FingerFight_FF089_Announcement_Integration_V4_2.zip`, SHA-256 `73f0772d4fb23bd00fabc95a461efc8b2c7c5b5ce3918ce2cb21898977aa4429`. The ZIP integrity check and supplied per-file checksums passed. The separately downloaded V4.2 review HTML is byte-identical to the archive reference. All three approved families are available. The package supplies original effects and references the existing WAVs. It contains no additional approved recordings.

### 0.2.97 integration checkpoint

The game and Animation Review Studio use the same approved vector renderer. Steel Crown is the initial preference and both peers keep their own selected family. Gameplay uses the approved low-effects budget and respects the reduced-motion setting. Audio uses the existing effects bus and owner-scoped announcer requests. The original OGG effects are bundled for offline playback.

Capable peers schedule the Round, local role and Fight before opening acquisition. The roles differ by player and the start and commitment timestamps remain shared. Round is 1750 ms, role is 1100 ms and Fight is 1350 ms. Those slots include the audible portion of the bundled recordings, based on WAV inspection. A peer missing the new capability retains the original preparation schedule. Standalone RPS uses the existing deadline and three equal acquisition beats. The terminal sequence uses a 1630 ms K.O. and a 2280 ms win or loss. The Final Strike introduction is 1630 ms before the existing challenge may accept input.

### 0.2.97 regression and staging checkpoint

Source `eb2fa86` is deployed to the staging Worker. Staging smoke passed. The complete suites passed 569 application tests, 73 backend tests, 20 existing combat animation tests, seven Finger Guess tests and seven V4.2 announcement package tests. Native WebRTC completed current/current and mixed 0.2.96/0.2.97 matches, a preparation reconnect and a rematch in each configuration. A pacing-B run kept the 4000/2000 ms acquisition windows and recovered during the Paper beat. The final APK recheck is in progress after a transient PRoot futex failure.

### 0.2.97 staging playback and performance evidence

The portrait fixture caught a title entrance intersecting the health HUD. The overlay now occupies the available space above it while the supplied shapes and keyframes remain unchanged. Held-state vector bounds stayed within the viewport for all twelve sampled titles at 320, 390 and 430 CSS px. Final Strike gives the title space by temporarily hiding its challenge panel while leaving Skip accessible. Studio mounted and cancelled all 45 titles in all three families. All 135 cases used five simultaneous overlay animations in low quality and left zero owned animations after cancellation.

The simulated-camera Firefox game ran Round 1, Show, Fight, sparring and a resolved Sweep Escape. Round 2 showed Guess. Standalone RPS kept a 4000 ms acquisition interval and emitted Rock, Paper, Scissors, Shoot and its executed Stone Curse title. The terminal render emitted K.O. and You Win before Results. The first highly loaded browser trace observed Shoot 337 ms after its scheduled deadline. The independent native peer clock tests retained the shared deadline and existing input cutoff.

A short headless Firefox PRoot run at 390 CSS px included active sparring and a repeated 6 ms synthetic camera task. The overlay-off samples delivered 8.6 and 9.8 RAF callbacks/s with 100/439/439 and 100/183/319 ms frame intervals (p50/p95/p99). Low quality delivered 8.1 and 10.2 RAF/s with 150/283/283 and 83/184/250 ms intervals. Full quality delivered 6.1 RAF/s with 183/365/365 ms intervals. Host and build load caused substantial variance. These measurements support leaving the low effects profile selected while handset frame pacing, MediaPipe and acceptance delay remain open.

The first bounded staging campaign passed Finger Fight and standalone RPS. The embedded Lightning case drew, continued to round 11 and reached Final Strike just before the 145-second harness deadline. Increasing only the Lightning fixture budget let the same seeded case finish in 153 seconds with agreed outcomes. Both campaigns deleted all four test accounts and recorded zero relay requests and photographic payloads. The replay JSON files are under `.git/playtest-reports/0.2.97/`.

On Android, use the signed build in portrait and repeat Finger Fight and standalone RPS with each selected voice and a consistent arena, camera and pacing. Check Round and Fight onset, mute and music ducking, offline voice and effects, timing through reconnect and rematch, and Final Strike title, Skip and challenge handoff. Export Gesture diagnostics with continuous sparring active. Compare acquisition frame and inference timing against 0.2.96 and use Studio for the full-quality comparison on the same handset. The asset-to-voice mapping and inventory are in ANNOUNCEMENT_CATALOGUE.md.

The signed version-code-108 candidate is `/sdcard/Download/FingerFight-0.2.97-staging.apk`. APK v2 verification matched the existing staging signer. The controller, final stylesheet, renderer and all 45 bundled OGG files were compared against the final Android export. APK SHA-256 `bb7c101d8e6a4e10ee0d87c4b596f8a63fc2e586599a07fc09df8fb6ce7a9b34`. Staging serves the final application source `f73fc5a` and passed HTTPS and backend smoke after the Final Strike layout fix.

The Downloads evidence index at `/sdcard/Download/FingerFight-0.2.97/visual-evidence.html` replays the vector and motion tracks recorded from the gameplay controller for complete Finger Fight and standalone RPS sequences. The focused browser playback showed Double Trouble and Rock Barrage at their executed moves. The corrected portrait sample leaves the complete role title above the health bars. The Final Strike sample shows the title without competing challenge text.

Instrumented Web Audio recorded Round One and Fight scheduled through the existing mixer in normal gameplay for all three announcers. The Aimee cold fixture bypassed the lobby preload and its first Round request expired. With the normal preload reproduced, both cues scheduled on their gameplay events. Dragon and Mr. Happy scheduled both in their gameplay runs. The recording includes a repeat where Shoot was observed 62 ms after the shared deadline. Physical Android sound quality and latency remain unverified.

The final application suite passed 570/570. The announcement queue regression now checks stale-entry rejection after the current clip completes, avoiding a timing-sensitive assertion about the order in which background WAV decode completes. No delivery assets changed in that test adjustment. The offline evidence replay was opened in Firefox and verified that it started the captured RPS sequence and cleared all owned graphics and animations upon Stop.

## 0.2.98 investigation checkpoint

The 0.2.97 native splash imposed a 2180 ms minimum even after WebView page load. Its eight existing puppet poses ended at 2240 ms, holding Duck until the splash could be removed. The candidate removes the artificial minimum and repeats the existing vector poses while the splash is retained. Native logs distinguish WebView page load and splash exit.

The match-start code requested all 15 unique effect tones of the selected family and every matching voice cue for the selected voice. The candidate loads the renderer as the lobby opens and primes opening cues, then primes the upcoming rhythm and requests other cues on demand. The initial menu no longer fetches the complete cosmetics catalogue automatically.

Ordinary match camera display copied the 480-by-360 video into the puppet canvas every inferred frame, although a positioned video element already sits underneath it. The candidate uses that video for ordinary views and keeps camera compositing for cloak effects. Adaptive puppet painting can skip a decorative redraw under measured load while every inferred sample still reaches the acceptance callback. The capture dimensions, thresholds and existing deadlines are preserved. The warm stream can still display a misleading Camera starting label when reattached after parking. The candidate labels cold startup only. Device timing and actual Android inference cannot be measured in this workspace because ADB lists no devices.

### 0.2.98 candidate changes and provisional measurements

The title overlay is a direct child of the game screen, above the camera and match-stage stacking contexts and below the modal controls. It does not consume pointer input. The final 350 ms still reserve rendering capacity for acquisition. The paired renderer keeps the previous elapsed choreography and uses lower ordinary paint spacing under moderate pressure. The severe fallback and its recovery events are unchanged.

The selected 0.2.98 presentation uses 1750 ms Round, 1200 ms role and 1350 ms Fight on the opening Finger Fight round. Numbered later rounds use 1650 ms Round and 1250 ms Fight, sized for the longest audible prerecorded syllables. Round 7 onward uses a 950 ms number. Later role instructions stay in the HUD. Standalone RPS omits the large role cue. A 0.2.97 peer retains the 0.2.97 presentation schedule. On mutually capable peers, embedded Lightning keeps its 4400 ms lead-in and its original 5000 ms eligible acquisition window. The three calls occupy thirds of the eligible window and Shoot is emitted at the shared deadline. The legacy chant remains available to older peers.

A synthetic HandCam probe processed 120 samples in each of 0.2.92, 0.2.96, 0.2.97 and 0.2.98. All four delivered 120 callbacks. The earlier versions invoked 120 full-size video copies. The ordinary layered candidate invoked zero. Their controlled user-mode timings were 353, 306, 303 and 281 ms respectively, including 240 ms of synthetic inference work. This measures JavaScript and mocked frame copies, with no native webcam, model or compositor. The assessment cannot establish the dominant cost on the handset. Record Vision/model startup, first usable inference, per-frame inference/preview/puppet cost and the existing sparring trace on the same Android device.

Native WebRTC completed a same-version embedded Lightning case and agreed on its winner and outcome. The mixed 0.2.97 run completed one normal and one interrupted-preparation match, one reconnect and one rematch. Local profiles and replay reports are under `.git/playtest-reports/0.2.98/`.

The initial-menu fixture recorded 55 cosmetics JSON requests in each baseline and zero in 0.2.98. PRoot interrupted the complete browser capture and full application rerun with syscall and libuv failures. Focused tests passed after updating fixture waits for the lazy catalogue. The complete backend suite passed 73 tests and the supplied suites passed 20 combat, seven Finger Guess and seven FF-089 tests. The instrumented native run additionally verified Rock, Paper, Scissors and Shoot across the common deadline.

### 0.2.98 delivery

Staging serves final build `cc16de9` and passed smoke. The version-code-109 Android staging APK is in `/sdcard/Download/FingerFight-0.2.98-staging.apk`. Gradle completed in the isolated retry and APK v2 signature verification passed. SHA-256 `30ae1d32cafb64e5f1fd693cc3352f157136410bcd2e7c760a5ec5a6371c9fb5`. The start-up and camera component probes are in the companion Downloads directory.

The full application rerun passed 571/571 before the final visual corrections. The four-width browser pass then identified a screen positioning override and Low Sweep overflow. The final source `cc16de9` retains the full viewport and limits the sweep reaction only at the edge. At 320, 360, 390 and 430 CSS px, sampled common rig heights were 147, 166, 196 and 216 px. Across six resolved moves, both sides and twelve samples per move, the minimum horizontal clearance was 2 px at each width. Complete sequence capture, other finisher envelopes and on-device performance remain open.

## 0.2.99 cross-platform recovery checkpoint

Baseline is the deployed 0.2.98 source `cc16de9`. The owner reproduced delayed camera startup, failed match entry and unreliable RPS input on a laptop as well as Android. Development processes and recording are variables for a controlled handset comparison. They cannot explain the laptop reproduction by themselves.

Gesture Practice and live matches already share HandCam, the bundled MediaPipe options and RPS classification. Practice accepts a successful inference for readiness. Match preparation required the inference to also paint its preview, waited two more animation callbacks, and tested preview freshness again when acquisition opened. Match preparation now checks a fresh inference from the current decoded stream. The HandCam watchdog tries an available new video frame before classifying the camera as stalled after a scheduling delay. CPU preparation failures offer an in-place Retry camera action. Private start negotiation still requires both peers' camera readiness.

Preparation timeouts now expire with their attempt, armed schedules are bound to their round, and a cue can run once per round object. The new spacing schedule is negotiated separately so 0.2.98 peers keep their existing plan. These address observed code paths for stale readiness and presentation callbacks. The repeated ROUND 2 on the handset has no matching event export, so its exact trigger is still unverified. Recovery after an authenticated replacement ticket remains supported.

For a controlled test, close development browser tabs and wait for build/test processes to finish. Keep recording off. Record the build, device, browser, arena, hand appearance, pacing, camera and selected voice. Start with Gesture Practice and CPU RPS, then repeat with Finger Fight, Lightning and a private room. Turn on Gesture diagnostics from the match menu and copy diagnostics after each run. On staging web, use `?dev=1&perf=1` and optionally `&isolate=sparring,scenery,titles,puppet,hud,audio`. Remove one isolation flag per run. The titles flag uses reduced motion and the audio flag mutes locally without persisting a preference. Compare cold match entry and several warm rounds, then rematch. Changing gestures in the final second exercises the same acquisition and commitment windows.

No ADB-connected device was available. The export includes startup markers, bounded RAF intervals, available long-task and heap data, inference and preview costs, accepted values, round phase and scheduled audio. RAF intervals are callback cadence. Use the desktop browser Performance panel for paint and composite timings, and the recording-free handset test to confirm visible cadence. This diagnostics export contains no photographs or raw landmarks.

### 0.2.99 comparative evidence and staging

The RPS classifier and stability module has the same Git object in 0.2.92, 0.2.93, 0.2.96, 0.2.97 and 0.2.98. The entire tracker module also matches between 0.2.92 and 0.2.93, and between 0.2.96 and 0.2.97. Changes in presentation workload and match lifecycle remain candidates for the physical difference. CPU lobby entry and permission preparation now proceed while the cosmetic catalogue loads. Launching standalone RPS also skips the unused Lightning music preload.

A 120-frame no-hand fixture returned 120 inference callbacks in each revision. 0.2.92, 0.2.93, 0.2.96 and 0.2.97 copied the video 120 times. The ordinary layered 0.2.98 and 0.2.99 paths copied it zero times. 0.2.98 cleared the empty overlay 120 times and 0.2.99 cleared it once. The latter two runs took about 290 ms and 275 ms respectively, including the same 240 ms simulated inference workload. These numbers measure application-side processing and simulated frame copies. They leave WebView presentation rate, paint and composite costs, native MediaPipe latency, camera resource timing and handset thermal behavior unmeasured. The startup fixture also retained the 0.2.98 reduction from 55 cosmetic requests at menu startup to zero.

A stale-watchdog regression holds ready acknowledgement close to the startup timeout, then verifies that the armed round starts once on its scheduled clock. Camera readiness also passes with overlay drawing disabled, stale streams and samples are rejected, and a valid pre-deadline Scissors observation still commits during result settling. The scheduled introduction gaps are 300 ms after the opening titles and 150–160 ms on subsequent rounds. The opening title, role and Fight slots are 1800, 1200 and 1300 ms. Recorded speech reports requests and scheduling via the existing mixer. The export cannot establish audible playback or owner perception of synchronization.

Same-version and mixed 0.2.98 native WebRTC tests each completed two standalone RPS matches, a preparation reconnect and a rematch. The separate embedded Lightning case completed with agreed timing and outcome. Match diagnostics remain under `.git/playtest-reports/0.2.99/`. The staging build endpoint returns source `07afb73`. HTTPS and backend staging smoke passed with queue admission and TURN disabled.

Final verification passed 572 application tests, 73 backend tests and all 34 supplied combat, Finger Guess and FF-089 animation regression tests. The signed version-code-110 APK is `/sdcard/Download/FingerFight-0.2.99-staging.apk`. All exported web files match the APK payload. Signature v2 verified with the 0.2.98 staging certificate. APK SHA-256 `583a8dfb59129c31975ccd3be7b8e52a8a57d7462fe2cf1988bd9e20ca45ceec`. The checksum-verified 0.2.92 comparison APK is back in Downloads alongside the 0.2.96 and 0.2.98 builds. The builds share the staging Android package ID, so Android's install version rules apply. Keep the current installation's data if Android refuses a downgrade.

For Android without query parameters, Gesture diagnostics in the match menu exposes independent switches for sparring, scenery and announcement motion. Capture one ordinary run with all switches off and one with each component isolated. For the practice comparison, copy Gesture Practice diagnostics without enabling landmark recording. If the candidate still repeats a title, note the round and export promptly so the relevant preparation, scheduling and audio events stay in the bounded buffer.

## 0.3.00 camera runtime investigation

The owner measured approximately two seconds of puppet delay in desktop 0.2.99 with decorative animation disabled. The application had one synchronous MediaPipe video loop, selecting the live video element once per changed playback time. It did not queue video frames in JavaScript. Its capture-age field represented selection time, so it could not detect an old frame already waiting in the browser or camera pipeline. Rendering and gesture delivery ran after inference on the same thread, and gesture delivery also waited for puppet drawing. The puppet eases directly toward the current inference using a 28–54 ms time constant and no delayed pose queue. At the slowest constant a fixed small step reaches 95% in about 162 ms. Physical footage can still contain delay before inference or inside other rendering effects. The specific cause of the reported two seconds remains unmeasured.

The candidate uses one browser video-frame callback where supported, with an animation-frame compatibility path and a bounded watchdog for missing callbacks. It keeps no video mailbox or frame queue. The diagnostics record frame media time, skipped presented frames, video submit and expected display times, optional camera capture time, inference and classification, stability and acceptance, pose update, canvas submission and the next sampled display callback. Canvas submission is a scripting boundary. The browser's true canvas paint and device camera exposure-to-screen delay require tracing or a physical observation. Capture age is left blank if the browser omits capture time. Frame-selection time remains the gameplay timestamp to keep the existing multiplayer timing and settlement rules.

MediaPipe Tasks Vision 0.10.14 runs synchronously in VIDEO mode with two hands and ideal camera input 480×360 at 30 FPS. Selection defaults to GPU with CPU fallback. Diagnostic CPU selection changes only the delegate. Compare the logged actual delegate, resolution and inference distribution before drawing conclusions. The packaged runtime has classic-worker bootstrap support through importScripts. A worker still needs a transferable frame path and a verified CPU/GPU canvas configuration. The delivered path remains synchronous pending browser and frame-transfer evidence. No permission, photo sharing or model changes were made.

### Physical desktop and Android procedure

1. On staging, run an ordinary CPU RPS round in Chrome or Edge with `?dev=1&perf=1`. Then run Gesture Practice and CPU RPS with `?dev=1&perf=1&camera=compare`. The three panes from the left are the live video, immediate landmarks and final puppet. Make five sharp direction changes or hand openings while watching all three panes.
2. Repeat the same lighting, camera, orientation and hand motions with `&puppet=basic`, then `&smoothing=off` and `&minimal=1` as separate runs. The minimal session bypasses animated scenery creation, announcement rendering, sparring, cosmetic hand effects and the audio context. It retains the actual game controller, commitments and resolved gameplay. CPU mode retains its existing local opponent. Compare with `&delegate=cpu` and `&scheduler=raf` independently. Save a diagnostics export for each run and note which panes were late.
3. Open Chrome or Edge DevTools → Performance. Open capture settings, turn off Screenshots and leave CPU and network unthrottled. Record about ten seconds during a problematic webcam acquisition window, stop and save the trace. Inspect the Main track for inference and canvas scripting, Frames for presentation intervals, and compositor activity. Use separate recordings for normal and minimal runs. The Chrome reference is https://developer.chrome.com/docs/devtools/performance/reference.
4. On Android enable Gesture diagnostics in the match menu for the production-like webcam path. Export after a cold match and again after several rematches. Keep recording and development workloads off. Record device model, arena, cosmetics and camera, along with whether the delay starts in raw video, immediate landmarks or the puppet when testing the staging browser comparison.

The camera timing and resource export contains no pictures or landmark coordinates. The browser's developer trace should be captured with Screenshots off. The preexisting separate landmark recorder in Gesture Practice is unnecessary for this investigation.

### 0.3.00 component evidence

The browser-frame fixture delivered consecutive media timestamps 1.0, 1.0 and 1.1 with presented-frame counts 1, 1 and 4. The scheduler invoked inference twice, reported two skipped presentations and cancelled callback ownership on pause. The laptop test also verified bounded inference retries and GPU-to-CPU recovery. The 120-frame mock camera comparison retained 120 callbacks per revision. 0.2.92, 0.2.93, 0.2.96 and 0.2.97 each copied 120 video frames. The layered 0.2.98, 0.2.99 and 0.3.00 paths copied none. The latter timing fixture ran in approximately 278, 273 and 282 ms respectively, including the same 240 ms simulated inference load. It does not establish a speedup from the new scheduler or a physical bottleneck.

A Firefox PRoot lab attempted CPU and GPU MediaPipe startup on the main thread and in a classic worker using one transferable 480×360 bitmap at a time. Firefox could not access the handset webcam device, and the synthetic delegate probe lost its Marionette connection after PRoot epoll, futex and renderer errors. This left CPU/GPU comparisons and transfer measurements unverified. Use the physical browser matrix for inference benchmarking. Use Chrome or Edge Performance Monitor for document-wide event listener and DOM counts, since the client export counts only app-owned resources whose lifetimes it observes.

### 0.3.00 delivery

Staging serves `4995ddc` and passed HTTPS and backend smoke. The 573 application tests and 34 supplied animation tests passed. A native WebRTC exercise completed two standalone RPS matches including preparation reconnect and rematch. The signed version-code-111 APK is `/sdcard/Download/FingerFight-0.3.00-staging.apk`. All 284 exported files match the APK. The original staging APK v2 certificate verified. SHA-256 `5c0a0e70367c677baf5a17d2eb771c2801dd442be3846be93a558ff9ddc0ce1c`. Camera component output is in the companion Downloads directory. No physical desktop or Android performance target has been accepted yet.

## 0.3.01 inference worker prototype

The owner’s sampled 0.3.00 laptop readings showed 2.7–3.0 processed FPS and 129–264 ms inference on CPU, with UI callbacks as far apart as 433 ms. Disabling smoothing yielded 3.7–4.2 FPS and 112–153 ms inference. Minimal gameplay yielded 5.2–6.0 FPS, 95–127 ms inference and approximately eight seconds before camera readiness. Removing decorative work was insufficient. These measurements justify separating the main thread from inference. They do not establish that a worker alone can improve model throughput.

The prototype runs a persistent MediaPipe instance in a classic worker, including through round pauses and rematches. There is one outstanding frame conversion or inference per client. Busy video callbacks skip transfer entirely. The consumer closes the transferred bitmap and sends only landmark and handedness data back to the same browser tab. Gameplay classifies and accepts the observation before the worker path draws its puppet. Model readiness and actual delegate are reported separately. The existing timestamp at video selection, input window and settlement rules still apply. A result from a different stream, run or callback owner is discarded. Async prototype samples use the existing drawn reveal fallback when an exact camera photo cannot be paired with the result. The worker does not request photo sharing. Worker startup and execution failures retain the synchronous fallback and report its reason.

The public staging benchmark is `/tracking-preview/`. Start its camera, then switch presets using the Configuration menu. The camera stays open while the selected model configuration is reinitialized. Compare main thread and worker first with version 0.10.14, two hands, full input and the same delegate. Then compare one hand, 320 px, 256 px and the pinned 0.10.32 runtime separately. Visible video quality remains unchanged. Choose Rock, Paper or Scissors in Reference pose and hold it for several seconds to score that observation against your label. The readout reports camera presentation cadence when the browser supplies it, processed FPS, initialization, CPU/GPU delegate, capture age when available, bitmap conversion, worker round trip and inference distributions, UI intervals, reacquired hand transitions and label agreement. Reacquisitions are an observable continuity proxy. MediaPipe does not expose its internal palm redetection count here.

The same worker is opt-in in the staging game at `/?dev=1&perf=1&inference=worker`. Play CPU RPS, then Finger Fight and a private rematch with the same lighting and settings as the baseline. Export from the match menu. Keep one-hand, resolution and runtime experiments in the benchmark until physical results establish an acceptable combination. UI responsiveness, actual inference throughput and camera startup must all be evaluated separately. No alternate model has been selected or adopted.

### 0.3.01 staged browser checks

The staging asset and backend smoke checks passed. Firefox opened the deployed benchmark with a synthetic camera at 480×360 and initialized the worker-owned 0.10.14 CPU model. Its first inference failed with TypeError. The synchronous fallback loaded and then also failed at inference. The same browser returned no WebGL2 context and logged exhausted GL driver options. Chromium headless lost its debugging connection on launch under PRoot. These runs produced no valid inference FPS, latency distribution or accuracy comparison. They verify deployment, model initialization and a fallback transition on the tested path only. Browser logs are under `.git/playtest-reports/0.3.01/`.

A second deployed Firefox check exercised the actual worker client and worker script with a 96×72 canvas frame and a stub model. The transferred bitmap arrived with the expected dimensions, the second frame was skipped while the worker was busy, and the single sampled round trip was 3 ms. This validates browser transport and request ownership independently of MediaPipe. It does not benchmark camera transfer or physical model throughput.

Final deployed source is `a1d61f1`. All 576 application tests passed, including the 27 focused camera, worker, laptop and offline-shell tests. Staging backend smoke passed. No new APK was cut for the prototype. Use the HTTPS benchmark on both physical devices, select matching synchronous and worker presets first, then export the runs. After comparing the actual delegate, throughput, UI intervals, startup and labelled gestures, choose a candidate for integration and APK verification.

## 0.3.02 tracking acceleration

The owner observed 4.0–7.0 inference FPS, 101.2–203.6 ms inference and 16.7–33.3 ms RAF intervals on the worker-enabled URL. Rock, Paper and Scissors were recognized. The recording did not confirm the active execution path or delegate. The match readout now identifies both and includes a fallback reason when available.

Use `/tracking-preview/` on staging. Pick GPU or CPU, then start the guided benchmark. The page keeps one camera stream for six passes, warms each model, and measures for about 15 seconds after warm-up. Hold the prompted Rock, Paper and Scissors poses at the same distance. The report scores gesture and finger-count agreement against those prompts. Run the other requested delegate separately and retain reports where the actual execution mode and delegate match the comparison. The final pass defaults to one hand at 320 px on 0.10.32. You can select another comparison width before starting a repeat. This is a controlled candidate, with no FPS-based winner selection.

The accelerated match is `/?dev=1&perf=1&inference=accelerated`. It tests one hand and at most 320 px inference width using the existing 0.10.14 worker. The visible camera uses its existing resolution. A short visual-only transition can blend nearby samples from the same hand with the same classified count and gesture. Recognition still uses raw observations. Match diagnostics distinguish first canvas submission, visual transition completion and recognition timing. Device-to-display latency still needs physical measurement.

If the matched MediaPipe runs remain inadequate, TensorFlow.js MediaPipeHands Lite is a browser candidate with a documented smaller model and accuracy trade-off. Benchmark its WebGL path on both devices, verify artifact byte sizes and redistribution terms, and bundle model weights and runtime locally before claiming offline support. Native Android MediaPipe is a separate Capacitor-side feasibility test using the same hand positions and classification rules. Compare timestamps across native inference and the JS bridge before proposing an implementation. Browser tracking needs an independent path. References: https://github.com/tensorflow/tfjs-models/tree/master/hand-pose-detection/src/tfjs and https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/android.

Staging serves 0.3.02 from `c16da05`. Staging smoke and 46 focused camera, worker, RPS, laptop and offline-shell tests passed. A simulated-clock fixture verified six measured passes and one stream open and release. It supplies no physical latency or throughput evidence. The owner’s last recorded 4.0–7.0 FPS remains below the 15 FPS milestone. No new APK was built pending physical selection.

## 0.3.03 Performance Lab

Open `/tracking-preview/` on staging or **Performance Lab** from the signed Android staging app menu. Enter the device's 48-hour upload code and press Start once. Keep the app visible, follow the Rock, Paper and Scissors prompts, then play the local Finger Fight and RPS samples when they start. The browser posts the consolidated report after both samples. The screen shows its session ID after upload. Completed tracking passes are saved locally. If the run is interrupted, reopen the lab and use **Upload saved report** to send the available measurements. Offline reports can upload after reconnecting. The newer CDN runtime is recorded as unsupported during offline tests. The existing bundled runtime remains available in the APK.

The lab tests B01–B06 plus a CPU-requested B04 pass with the same live camera stream. Each configuration gets equivalent warm-up and 15 seconds of prompted observations. Label agreement reflects the prompts and does not verify the user's actual pose. Real CPU match runs use the existing controller with the opt-in accelerated camera. Each mode has a 45-second observation window. Camera startup, actual inference, RAF, puppet submission, sparring, title offsets, audio event count and results availability are aggregated. These measurements do not establish presented-frame or audible-output timing. The matches do not write competitive records or local practice statistics. Deterministic coverage of finishers, recovery and endurance, reference videos, staggered inference and optical-flow experiments remain outside this reduced lab.

Staging D1 reported 516,096 bytes before the Performance Lab tables were added. The collector limits reports to 20 KB and 100 stored rows. Retention is 30 days, enforced during ingestion or CLI access. The worker accepts only whitelisted numerical measurements, fixed labels and version metadata. It stores a hash of the expiring single-report grant. Webcam pixels, raw landmarks, audio, account identifiers, device names and grant secrets are excluded from reports. A report can be deleted by session ID. No production resources or billing settings were changed.

Retrieve reports with `node tools/performance-lab.mjs latest --platform=desktop` and `node tools/performance-lab.mjs latest --platform=android`. Use `list`, `report --session=ID` or `delete --session=ID` with the existing authorized Cloudflare CLI login. Use `authorize --file=PATH` to issue a fresh 48-hour upload code if needed. No uploads occur during timed passes. The P0 gate and the default tracking choice depend on physical results.

Delivery verification: deployed source `9db784f`, Android version code 112, staging signature verified, and all 290 exported web assets equal the packaged assets. APK SHA-256 `897ed98143863bce8d39d249e8e70a1c0240dd1f3184499d6cad5b51ffc5e039`. 24 focused application checks, 73 backend tests and staging smoke passed. The simulated seven-pass fixture used one stream and produced the persisted gameplay handoff. Desktop and Android-origin HTTP fixtures passed upload, schema rejection, authorization, deduplication, retrieval and deletion. The fixtures were deleted. No ADB-connected device was available, so physical runs and the tracking choice remain pending.

## 0.3.04 device compatibility checkpoint

The owner provisionally accepted desktop gameplay after restoring Chrome defaults. ANGLE now uses hardware-backed D3D11 on the NVIDIA GTX 1050 Ti. The earlier WARP/Microsoft Basic Render Driver results were software-rendered. They do not measure the desktop GPU. The owner reported responsive tracking and smooth fighters on both ordinary and accelerated URLs.

Staging selects a two-hand worker when supported, using GPU by default and CPU for recognized software renderers. Mobile starts at a 320 px inference width independently of visible camera resolution. The first successful inference confirms the locally cached path. GPU worker failure retries a CPU worker before a synchronous fallback. No hardware renderer identifier leaves the browser. Embedded and standalone RPS keep an established hand by handedness and position and retain the ambiguity rejection when it cannot be identified. Finger Fight and practice retain two-hand tracking.

CPU matches show their local camera in photo mode and permit Puppet Only. Worker photo reveals pair a small volatile frame copy with the exact inferred bitmap. Capture is limited to active selection and the current local preference or existing private lease. Random and turn-based paths never request a reveal photo. Staging private friendship matches expose one explicit consent toggle using the existing encrypted, revocable authorization. The authenticated match creation path still requires accepted friendship. Pairs formed only by room code continue with puppet presentation. The pairing policy, leases and encrypted photo size limits were retained.

Android now links directly to the packaged Performance Lab HTML. The consolidated mobile lab adds two-hand GPU/CPU comparisons plus two staggered worker passes, including CPU + GPU. There are at most two active requests in those lab-only passes, one per worker. Older observations that finish after a newer delivered observation are discarded. The ordinary game uses a single tracker. TF.js MediaPipeHands Lite remains a candidate with a documented accuracy tradeoff and independent offline bundling needs. No Lite or native implementation was selected without mobile measurements.

For owner crossplay, use the staging site and APK, create a private room and enter the displayed code on the other client. Test both hosting directions. For encrypted reveal photos, sign in with accepted friend accounts, enter through the existing friend match flow and enable private reveal photos on both clients. Test Finger Fight, RPS, Lightning, results, rematches and background return. If direct connection fails, record the browser or APK connection message and which side hosted. TURN stays disabled.

0.3.04 delivery verified staging source `973180b` and Android version code 113. All 291 exported assets matched the signed APK and the existing staging certificate verified. APK SHA-256 `c4079c9898015dee0d2fbd339a6900c2b868062bad6158971388be60983ca18a`. The package is in Downloads.

The 578 application, 73 backend and 34 animation tests passed. Staging smoke exercised the authenticated photo grant and revocation. The native WebRTC harness completed same-version Finger Fight with Lightning and standalone RPS, plus a mixed 0.3.03/0.3.04 RPS run. These covered reconnect and rematch with simulated inputs. No Android device was attached through ADB and no Android lab report was available. Front and rear camera behavior, background recovery, sustained mobile speed and physical crossplay remain open. The revised desktop candidate still needs a post-change owner check on the accepted hardware. MediaPipeHands Lite and native inference remain unevaluated on mobile hardware.

## 0.3.05 recovery candidate

0.3.04 failed on the hardware-backed GTX 1050 Ti and Galaxy A71. The owner's desktop worker switched from GPU to CPU and showed 172–193 ms median inference, 446–470 ms p95 and 3–5 FPS. Puppet rendering itself was about 2 ms. Android startup was reported at 15–20 seconds. The exact GPU exception was lost in the old worker diagnostics. Code inspection identified two concrete regression risks. The automatic policy promoted the worker path and cached its CPU fallback. Its promise catch also treated a downstream pose or presentation exception as an inference failure. The new diagnostics report worker operation, delegate, error and duration. A presentation exception can no longer trigger inference fallback. The original hardware failure still needs a device reproduction.

Auto holds the original synchronous GPU recovery path with one hand. The old compatibility cache is cleared. Explicit staging choices are Original GPU, GPU Worker at 320 px, CPU Worker, Lite GPU, Lite WASM and two staggered experiments. Explicit worker failures show recovery rather than running through a chain of GPU and CPU startup waits. The synchronous path remains a compatibility option and necessarily executes inference on the main thread. Worker results feed gameplay before puppet drawing. The puppet has a latest-observation rendering callback, and sparring uses presentation cadence rather than worker inference cost. Use `presentation=30` with `dev=1` to limit sparring updates. Matched worker photo encoding happens at reveal. Local frame pairing still adds a bounded copy when a reveal is authorized.

New matches and saved local match preferences are capped at five fingers. Legacy live starts above five are refused and the guest sees a request to lower the limit. Historical backend scoring and commitments retain their original rules. The existing Final Strike sequences already use counts one to five or one RPS gesture. All included inference profiles run one hand.

The guided lab compares the original path, single-hand worker widths 192, 256, 320 and full, and explicit CPU/GPU modes. Mobile gets two-worker passes as well. It follows the passes with a bounded local Finger Fight sample. MediaPipeHands Lite uses pinned TensorFlow.js 4.22.0 and hand-pose-detection 2.0.1 in a worker. The WASM pass is optional where supported. The JavaScript projects use Apache-2.0 licensing. The experiments load upstream model assets online. Model redistribution and offline packaging remain to be validated before bundling. The current MediaPipe APK path remains packaged locally.

Start with staging `/?dev=1&perf=1&inference=original` and `/?dev=1&perf=1&inference=accelerated`, or use the menu selector. If needed run Performance Lab once on each device and copy or upload the result. Keep the requested and actual backend, startup, observation age, gesture agreement and frame pacing together. The previous known-working owner reference is 0.3.03 on the same laptop, including synchronous GPU and the single-hand 320 px experimental worker. The historical signed 0.3.03 APK remains in Downloads as a reference.

Staging serves source `5d95964`. Application passed 579/579, backend 73/73 and approved animation packages 34/34. The focused guest regression rejects a ten-finger legacy start and completes five-finger play with the legacy reveal path. Local native WebRTC completed standalone RPS, a preparation reconnect and a rematch. Staging smoke verified photo grant and revocation and the expected disabled queue policy.

The signed version-code-114 candidate is `/sdcard/Download/FingerFight-0.3.05-staging.apk`. APK Signature Scheme v2 verified with the prior staging certificate and all 291 exported assets matched. SHA-256 `e5f42f930634a4634f00d91eae117af01632f61e9c04de01b8d791c400f21a18`. No Android device was attached through ADB. Actual GTX 1050 Ti and A71 inference throughput, readiness, observation age, hand identity, experimental Lite compatibility and the original GPU worker exception still require physical evidence. The P0 gate remains open.

## 0.3.06 gameplay bottleneck

The 0.3.05 physical desktop GTX 1050 Ti worker measured 26.6 FPS at 320 px and 28.5 at 256 px in isolation. Gameplay measured 14.84 FPS with 30.9 ms median inference and 115.7 ms p95 observation age. The Galaxy A71 320 px worker measured 11.8 FPS and 58.5 ms median inference standalone, versus 3.95 FPS, 171.8 ms median and 237.1 ms p95 inference during gameplay. Gameplay observation age was 304.5 ms p95, RAF 83.3 ms p95 and puppet drawing 23.5 ms p95. Successful GPU passes used the GPU. The lab match has no photo pairing. Lite, CPU and staggered workers were slower on the A71 and are excluded from this focused comparison.

The increase in inference duration was measured inside inference, so idle time between rounds alone cannot explain it. The physical run followed the tracking benchmark, so scene workload and accumulated load are confounded. Source inspection found the accelerated puppet blend could perform several full canvas paints per observation, and its paint-cost estimate included worker-to-presentation wait. The candidate makes one smoothed paint per observation the standard accelerated preview, keeps the blend for reference, and measures canvas work from the start of the clear through submission. The no-puppet case skips the recurring layered canvas clear. The opt-in mobile candidate caps inference and preview raster sizes by longest edge and caps sparring at 30 updates per second using the same elapsed-time choreography. A 360×480 feed resized to 320 px on its longest edge yields 240×320 inference, compared with 320×427 using the width limit. Video preview dimensions and gesture rules stay unchanged.

Cold-start the app or browser after a short idle period, open Performance Lab, pick Gameplay comparison and start once. Play the same RPS gestures in each short CPU match with the same arena, look and lighting. Desktop compares full gameplay at 320, 256 and 192 px. Mobile runs a 320 px reference, a no-puppet sample, a sample disabling sparring, animated scenery and titles, the combined reduced-raster and 30 Hz sparring candidate, then repeats the reference. The optional full tracking programme can reproduce the previous post-lab gameplay order. Copy one report per device, or use an authorized upload code. Report active acquisition FPS and whole-match FPS separately. Selection-to-delivery age is a local software measurement and does not measure camera exposure to physical display. A/B results for the desktop and A71 are pending. Individual GPU compositor and thermal costs still need physical isolation.

The experimental Android build flag is FF_ANDROID_NATIVE_TRACKING=1 alongside FF_ANDROID_STAGING=1. The prototype uses the locally bundled model with native MediaPipe Tasks 0.10.14 and a persistent single-thread CPU or GPU delegate. Camera ownership stays in WebView for this feasibility pass. A bounded, downscaled JPEG crosses the local bridge and the native result contains only timestamped landmarks and timing. This intentionally measures the bridge tax. A native-owned camera would be a separate architecture if the bridge limits throughput. Native CPU and GPU passes are appended only if the APK exposes the plugin.

The browser staging deployment and Android web asset export use source `4a492e7`. Application 580/580 and the final focused rerun 22/22 passed. Backend 73/73 and approved animation 34/34 passed. Staging smoke passed including photo grant and revocation. Local WebRTC completed RPS, a preparation reconnect and a rematch. A simulated mobile programme completed all five gameplay handoffs without a tracking-only pass. The native Java bridge compiles against the pinned SDK. There was no ADB-connected physical Android device for runtime measurements.

The standard signed staging APK is `/sdcard/Download/FingerFight-0.3.06-staging.apk`, version code 115. It matches the previous staging signing certificate and all 291 web assets. SHA-256 `7956805cce383d551819cc386371cc3659474f04efae78b7ef13f94c37961e17`.

The signed native-enabled variant is `/sdcard/Download/FingerFight-0.3.06-staging-native.apk`. It has the same staging package ID and version code as the standard APK. It exports the same gameplay source, with the later documentation commit `c1280ed` in lab metadata. All 291 web assets, the plugin class in DEX, the ARM64 MediaPipe JNI library and the existing staging signature were verified. Packaging required re-running `:app:mergeProjectDexDebug --rerun` after switching Android build variants in this workspace. SHA-256 `37b7440d63ea622f820bca356d3bdb172c6427fb541876b68208fa6e90ddcf3d`. Install this variant on the A71 for one gameplay report including native GPU and CPU. Whether the plugin initializes and improves gameplay requires the device run.

## 0.3.07 controlled isolation

A71 report `c98215cf-a78d-4366-9042-6d438d0bfaf4` failed physical Android acceptance. Active FPS / inference p50 / p95 in milliseconds were reference 3.67 / 196.1 / 361.6, no puppet 6.16 / 124.5 / 160.3, static 6.31 / 123.8 / 189.8, 30 Hz candidate 5.01 / 138.1 / 336.8 and repeat reference 5.93 / 125.0 / 181.8. The earlier isolated GPU p50 was 58.5 ms. Neither native case accepted an observation. The substantial reference improvement prevents attributing the differences to any single rendering subsystem. The prior report contained too little native error information to attribute either failure.

Verified provenance with `git diff 4a492e7 c1280ed` and `git diff c1280ed a8314b7`. Both change only HANDOFF.md. The native APK embedded the first documentation commit as its build label, the web and standard APK source was 4a492e7, and the second docs commit recorded the delivery. Report v2 embeds the full source commit, version, variant and deterministic SHA-256 of sorted packaged web asset paths and contents, excluding the self-referential metadata file. The SHA-256 of the complete APK and its staging certificate are verified separately.

Open Performance Lab and start Controlled isolation and live gameplay. Keep the camera pointed at the same hand and maintain the same distance, lighting and movement. Follow five-second Rock, Paper and Scissors prompts. The sequence is A/B/C/D/E/F/A2/F/E/D/C/B/A3. There is a six-second initial warm-up and a 1.6-second settle per condition. Measure each condition for at least 15 seconds. The first full-render and the middle recovery baseline each run 45 seconds for sustained observations. Report actual time, completed samples, and five-second bins. Keep the device foregrounded. The controlled scene uses the real arena markup, fighter SVG, sparring, puppet, announcement and audio renderers with scheduled presentation and no scoring or round transitions. It is a controlled rendering workload, followed by real local gameplay for validation. Live prompts are reproducible instructions, with no archived video or independent pose ground truth. Desktop runs GPU worker 320, 256 and 192 px plus the original synchronous GPU match. The A71 should use the native APK to include the isolated native CPU and GPU trials before the live match.

### Metrics

- Active stage FPS is completed observations divided by measured wall time in that stage. Whole session FPS includes startup and staging intervals. Live-match active FPS uses same-round capture intervals during acquisition. Whole-match FPS includes transitions. RAF measures callback cadence. It cannot establish presented display frames.
- Camera frame callbacks count new decoded media timestamps, and busy callbacks count frames skipped by the one-outstanding-request guard. Decoder-reported size and requested-device frame rate are separate from observed callback rate. No work accumulates in a second worker queue. Rejected observations in isolation are unclassified prompts or no usable hand. They are separate from skipped frames and from live gameplay acceptance.
- Bitmap time begins before local bitmap creation and ends before postMessage. The controlled run has no reveal pairing. Round trip runs from dispatch immediately before postMessage to the received response continuation and includes inference. The older live transferP95 was that round trip. Worker receipt and main dispatch use timeOrigin plus the local monotonic performance clock. The difference includes message transfer and scheduling. The browser exposes no separate worker event-queue metric. Worker preparation covers receipt to MediaPipe entry. Inference covers only the synchronous detect call. Packing covers its return to the response preparation marker. Response time also includes structured clone and main-thread scheduling. Intervals that are negative from clock coarsening are omitted.
- Selection age runs from frame selection to classification and prompt consumption on the main thread. Capture age is conditional on browser captureTime metadata. Neither measures exposure to physical display. Puppet timing separates pose computation, clear and resize, canvas draw submission and effect submission on the CPU. Sparring calls include renderer CPU work. HUD and announcement timing measure the update calls. Arena, static fighters, preview compositing, layout and paint are compared as loads across conditions. The browser does not expose independent GPU execution or compositor duration for them. Backing sizes, display DPR, visible canvas/video/SVG counts and long tasks accompany the measurements.
- Device state is sampled outside measured intervals where the native bridge is available. Battery temperature is battery temperature, not GPU temperature. Thermal status and headroom are Android estimates. Available memory is system memory and PSS covers the app process, not a separate WebView renderer. Unsupported readings are omitted.
- Native runs preserve one request in flight and require a genuine landmark observation to count as successful. Copy the consolidated report for failure stages, initialization, native detect time, JPEG decode, local bridge round trip and label agreement. When available, capture `adb logcat -d -s FFNativeTracking AndroidRuntime Capacitor` immediately after a failed pass. Native registration, frame adaptation and actual delegate performance still need handset evidence. A CameraX alternative would require one native camera owner, a bounded keep-latest image analysis surface, explicit orientation and mirroring checks, and paired reveal consent preservation before replacing WebView ownership.

Use the original synchronous GPU recovery at `/?dev=1&perf=1&inference=original` or the retained verified 0.3.06 standard APK. The old A71 result does not establish desktop acceptance. Staging only, with TURN and random matchmaking policy unchanged.

### Verified delivery

Staging serves `1cdeb078e2dae8cec77b2fd5c2dc74845bc89367` with web asset revision `a352dbd58a1faf51caedb0b5d0d6c388da19e12e17d92b963c6c26156d258cc8`. Both version-code-116 Android builds use `05dac106a8d71c31565d637d4365aa02546b8732`, which adds native battery charging status after the web source. Both Android builds have the same web asset revision `d5592e35a20a4077c7fc58690677678b46c67faa53a102ebe52b3bd54fda9f6b` and distinct variant identifiers.

- `/sdcard/Download/FingerFight-0.3.07-staging.apk` SHA-256 `eecae9ab83c7e2b548260ef5853ba14ec673fefffe3b0f438e1273e319a8f94f`.
- `/sdcard/Download/FingerFight-0.3.07-staging-native.apk` SHA-256 `02fe374508aa030fe6c240e147ce7df631289910c0a81c9fa74ec13ccd8d227e`.

Both signatures match the previous staging certificate. All 292 exported web assets matched each APK. The native DEX and ARM64 JNI library were present only in the native variant. The automated native comparison runs the WebView GPU reference and both native delegates with visible video and puppet drawing disabled. Native timing uses `bridgeRoundTripP95`. Web Worker timing uses `workerRoundTripP95` and the optional non-inference residual has its own key.

581 application, 73 backend and 34 supplied animation tests passed. Staging smoke and local WebRTC RPS preparation reconnect and rematch passed. A simulated continuous run verified one stream and worker through all 13 stages and teardown. A headless browser fixture drove the same schedule with substituted observations and the actual presentation modules. A bridge fixture verified monotonic timestamps, downscaled dimensions, results, rejection details and cleanup. No ADB device was attached, so native landmark inference and P0 acceptance still need the A71 and desktop runs.

## 0.3.07a report-recovery hotfix

The 0.3.07 lab loaded the game's root overflow lock and selection restrictions. Overriding body height left the document root clipped, and unbroken JSON was able to exceed the mobile viewport. The lab now gives its document scroll and width rules priority, confines the non-interactive game preview behind the UI, allows wrapping and selection, and keeps Copy Report, Share Report and Save JSON at the top while scrolling. A stage is saved as soon as it ends, including its device-state and audio annotations. Tracking and benchmark conditions are unchanged.

Recover the existing A71 report without rerunning:

1. Open `FingerFight-0.3.07a-staging-native.apk` from Downloads and choose Update. Keep the current Finger Fight Staging installation and its app data.
2. Open Finger Fight Staging on the phone and tap Performance Lab. Leave the benchmark stopped. The saved report should be visible immediately. The WebView origin and `ff-performance-lab-v1` storage key are the same as in 0.3.07.
3. Tap **Save JSON** and choose **Downloads** in Android's file picker, or use **Share Report** to send the JSON as an attachment. **Copy Report** puts the same JSON on the clipboard. The expected filename is `FingerFight-report-c98215cf-a78d-4366-9042-6d438d0bfaf4.json` if that report is still the latest checkpoint. Its original 0.3.07 provenance is preserved.
4. If the native action is unavailable, use the selectable JSON fallback. The staging website can recover reports saved in that browser profile. Android APK reports are stored inside the APK's WebView on the original device.

The Android bridge uses the system clipboard, a read-only temporary file URI for Android's share sheet, and the system document picker for saving. Report exports exclude the upload authorization token.

Staging web source is `c97c956`. The signed Android native hotfix at `/sdcard/Download/FingerFight-0.3.07a-staging-native.apk` uses source `eacc541`, application ID `io.github.ppatsis.fingerfight.staging`, and version code 117. Its certificate matches the version-code-116 native APK. All 294 web assets and both native plugins were verified. APK SHA-256 `7ed4c7923e36d27db94898d20414997f9dbd8ddfaffaaef70c464e15a0b99aff`.

Browser checks at 360, 390 and 412 CSS pixels covered vertical wheel scrolling, a long unbroken JSON value, sticky export controls above the game preview, and complete export payloads through a mocked Android bridge. Clipboard failure and file-picker cancellation were checked in a fixture. The headless browser did not pan from synthetic touch input and no ADB device was attached. Physical A71 swipe, installation and system export confirmation remain open. Staging smoke passed.

The complete application suite passed 581/581 on rerun. The first run had one timing-sensitive native sign-in fixture failure, which passed in isolation and on the full rerun.

## 0.3.08 targeted recovery

A71 report `9ec320f1-f9d4-4b5b-a41d-9774810bf80e` (0.3.07, source `05dac106a8d71c31565d637d4365aa02546b8732`) measured forward/reverse inference medians in ms of 51.2/52.0 inference only, 52.6/55.1 preview, 53.8/54.1 static arena, 71.8/71.8 sparring, 93.2/92.6 puppet and 97.3/93.3 full rendering. Gameplay achieved 4.90 active FPS, 120.5 ms median and 182.3 ms p95 inference, with 225.5 ms p95 age at canvas. These repeated transitions establish the incremental workload of sparring and puppet rendering on this configuration. A requested/reported 30 FPS with approximately 8.3 callback FPS under low worker occupancy leaves a separate acquisition bottleneck.

The shipped Capacitor `PluginCall.getLong` implementation returns null for an `Integer`. The JPEG adapter sends small integer-valued JSON numbers and the old combined guard rejects a null timestamp before inference. 0.3.08 reads the original numeric value and validates its integral safe range. Timestamp type and range, empty/oversize input, busy slot, stale frame, missing tracker, JPEG decode and inference failures now have distinct diagnostics. JS forwards native rejection codes. The queue still permits one JPEG request in flight. An Android CameraX experiment uses one worker-owned MediaPipe tracker, rotation metadata and keep-only-latest ImageAnalysis. It gives the browser a pullable latest result with landmarks and timing instead of frame payloads. It has separate camera-only and CPU/GPU samples, and releases the camera before returning to WebView. It is a probe pending handset evidence, without CameraX gameplay or photo reveal integration.

The staging gameplay candidate retains the original rig, cached geometry and approved artwork. The layered puppet backing uses its observed display box, effective DPR capped at 1.5 and a 320 px longest edge. Video resolution stays separate. Sparring can use its existing 30 Hz presentation budget with elapsed-time choreography. The worker can execute one synthetic warm-up at model load, without camera activation or a gameplay observation. A synthetic blank can exercise initialization work without proving hand-landmark latency. The short comparison records its time separately. There is no measured sprite replacement.

Open Performance Lab and choose **Short performance check**. Use good, consistent light and show one hand, then follow the RPS prompts in the native cases and local match. The camera-only WebView tests compare requestVideoFrameCallback media timestamps/presented-frame gaps against RAF with advancing video counters. The latter reports no distinct count when the browser exposes no counter. Reported camera FPS, distinct callbacks, decoded counter delta, media timestamp gaps and dimensions are separate fields. CameraX adds sensor timestamp gaps and genuine landmark counts where present. Copy or save one report. The six-minute controlled programme is optional and retained for developers. The original synchronous GPU path is `/?dev=1&perf=1&inference=original`. The manual opt-in recovery candidate is `/?dev=1&perf=1&inference=accelerated&recovery=1&width=256&edge=longest&presentation=30`.

B04 classified 58/58 labelled RPS samples, but only 11/19 scissors samples counted two in Finger Fight terms. RPS classifies from the four non-thumb digits. An extended thumb can legitimately make an RPS scissors pose a count of three. The regression covers both thumb positions and keeps the scoring semantics. The new lab reports thumb extension and the observed count histogram so a legitimate three can be distinguished from recognition error on the handset. No claim about the older initial A/B agreement follows from this.

Watch native errors with `adb logcat -d -s FFNativeTracking FFCameraXTracking AndroidRuntime Capacitor`. A model-ready event alone is insufficient. A real result must contain landmarks before native progress is reported successful. No Android device was connected to this workspace. The physical FPS, latency, startup, exposure and native success gates remain open. Staging only.

### 0.3.08 verification

Staging serves `a6317e0001cab66e8f35ba451647563edbbde73d`. The signed JPEG-bridge build at `/sdcard/Download/FingerFight-0.3.08-staging-native.apk` has version code 118, the existing staging package and certificate, and matching web asset revision `0217232a90b5697f384b471d7a8b10505877c2d8491f166450627b7878a75277`. SHA-256 `2c5a4e9faeda31b0696ef86d666f7f11da92b3d6e073a561ca7fc63b36d9047a`. The report export plugin and 295 packaged web assets were verified.

The packaged plugin on Android ART accepted a JavaScript JSON timestamp of 123 as an Integer and 3000000000 as a Long. Both proceeded to the empty-JPEG guard. The original Capacitor getLong returned null for 123, and a string was rejected as FRAME_TIMESTAMP_TYPE. This exercises the packaged Java/Capacitor boundary with JavaScript-generated payloads, independently of camera permissions. An isolated ART attempt at GPU/CPU model execution outside the app lifecycle did not complete. The Android in-app genuine landmark gate remains open.

584 application and 73 backend tests passed. Staging smoke passed. A short-programme fixture exercised the two acquisition stages and the recovery match handoff without loading the long isolation runner. The instrumentation test source covers the Android JSON boxes. No device was attached through ADB to run the in-app instrumentation or physical acceptance.

The signed CameraX variant at `/sdcard/Download/FingerFight-0.3.08-staging-camerax.apk` uses source `f3dff720e0804138731c5209fe24f0b89fa8d17d`, the same version code, package ID, staging certificate and web asset digest as the JPEG-bridge build. SHA-256 `605f0034bfff53b85ba5c3ad4bf25bdc58216e8de3dc7c7d04cb3f43a5a3524e`. Package verification confirmed the CameraX plugin, the native MediaPipe library and all 295 web assets. The optional build flag is `FF_ANDROID_CAMERAX=1` with `FF_ANDROID_STAGING=1 FF_ANDROID_NATIVE_TRACKING=1`. Use the CameraX variant for one consolidated A71 run. The JPEG-bridge variant omits CameraX while retaining the same app data identity.

## 0.3.09 CameraX gameplay validation

The 0.3.08 A71 report `2f6e1d30-6a42-4b27-a2fb-560e93e74521` established genuine native tracking. Sensor cadence was 40.62 ms (24.6 FPS). Native JPEG GPU achieved 9.9 FPS, 53.9 ms median inference and 81.1 ms median selection-to-recognition latency, with 67/69 labelled recognitions agreeing. Direct CameraX GPU reached approximately 21.2 FPS over successful samples 54–141, with typical visible-hand inference of 37–47 ms. Direct CameraX CPU reached approximately 13.8 FPS. The WebView gameplay reference was 6.69 active FPS and 379.2 ms p95 observation age. The direct native figures are isolated measurements.

The gameplay adapter uses the same recognition and commit pipeline as WebView. It receives sequence-numbered latest landmark results with one pending result read, rejects duplicates and invalidates waiting reads on pause or stop. Rotation and actual acquisition dimensions are recorded. The initialized model can stay warm while its camera session is released. Camera sensor age is reported only with a compatible sensor clock; otherwise timing starts at analyzer entry. The compact report separates native observations and sparring paint updates; browser RAF cadence remains a separate proxy, and neither is a physical display measurement.

Install the signed 0.3.09 staging APK as an update. In **Tracking options**, select **CameraX GPU** and leave **640 × 480** selected. Play one ordinary CPU RPS match, one ordinary Finger Fight match, and a rematch without restarting. In Results, open **Diagnostics** after each match to enter any manually checked gesture totals. After the third match, tap **Save CameraX summary**. Raw timing diagnostics remain separately exportable. Repeat a match with **CameraX CPU** only if comparing delegates, or select **WebView recovery** to roll back. Also verify Photo + Puppet preview and local reveals, Puppet Only, camera switching, Gesture Practice, and background/foreground camera release on the device. Native private-match preview and photo sharing were outside this trial; the existing authorized WebView path remains active for those matches.

The P0 gate stays open. Check for at least 15 genuine tracking FPS, 30 animation updates per second during active play, median observation age below 100 ms and readiness within five seconds of permission. Target approximately 20 tracking FPS with full gameplay. Record exact failures and the reported backend if recovery is needed.

Verification for deployed source `3b0e256b937e5aaaadab6b58cf6d02c651e3f789` passed 585 application tests, 73 backend tests, 34 supplied animation/announcement tests and the staging smoke checks. The focused CameraX tests cover shared recognition, rotated dimensions, duplicate suppression, absent-hand observations and camera stop using a plugin fixture. No Android device was connected to ADB. This verification does not establish physical preview alignment, reveal accuracy, throughput or thermal behaviour.

The signed update is `/sdcard/Download/FingerFight-0.3.09-staging-camerax.apk`. Android package `io.github.ppatsis.fingerfight.staging`, version code 119, staging version name `0.3.09-prototype`, and certificate continuity verified. APK SHA-256 `303435fd43c305a6ed0dbbc9c1c979deb0a2a82c511a2fd02b0014183fafb8ac`. All 295 packaged web assets match source `3b0e256b937e5aaaadab6b58cf6d02c651e3f789` and Android asset revision `e78295cd641c8bc08859f8583c383955ca4b5d2d38e003385bbe0b8cecc34dde`. Staging web serves the same source with browser asset revision `4713ef7c7c402a7304d24f641a0b0b2bfa95df6b67f83a9b0d4851eff14e29bf`.

## 0.3.10 CameraX gameplay optimization

On the Galaxy A71, 0.3.09 CameraX GPU produced 8.9 genuine tracking FPS in RPS and Finger Fight, 19.2–20.1 animation updates per second, 280–284 ms median capture-to-consumption age, 357–391 ms p95 and 1.06–2.29 s initial readiness. Finger Fight saw a hand in 627/630 observations. No CameraX errors were reported. The direct native tracker worked, but the gameplay performance gate stayed open. Live and frozen hand puppets were also misoriented in the owner's screenshots.

The corrected adapter rotates sensor-space landmarks and metric world coordinates before gameplay or rendering sees them. Front camera mirroring remains a single display transform. Asymmetric fixture tests exercise 0°, 90°, 180° and 270° for both facings and verify frozen reveal coordinates. CameraX starts analysis without binding Preview in Puppet Only mode. Photo + Puppet uses analysis and preview in one session. Pausing and releasing restore an opaque WebView, and rounds park and resume the existing analyzer without rebinding. The native report includes the actual delivered resolution.

Compact reports give counts, median and p95 for sensor-to-analyzer, analyzer-to-inference, inference, inference-to-publication, publication-to-bridge, bridge-to-JavaScript and JavaScript-to-gameplay. Sensor age is only reported on Android's realtime sensor clock. A five-call lowest-round-trip calibration maps native elapsedRealtime to performance.now. Reports include obsolete observation counts. The one-slot bridge discards results older than 180 ms after publication or 500 ms after capture. These guards do not change the gameplay deadline or count interpolated puppet paints as observations.

Run three short local matches in Puppet Only mode with the same arena and mode. Select CameraX GPU at 640 × 480, CameraX CPU at 640 × 480, then CameraX GPU at 480 × 360. Compare the actual resolution if the camera negotiates a fallback. Open Results → Diagnostics → Save CameraX summary after the third match. Include a short Photo + Puppet check for preview, camera switching and frozen reveal alignment. The three-match summary retains the latest three entries, so export it before playing extra test matches. WebView recovery is the rollback option. Physical target is at least 15 tracking FPS, 30 animation updates per second, median recognition age under 100 ms and readiness under five seconds. No six-minute isolation run is needed.

Staging source `e8497f2349fbad756d426f1f9adf7143e787a14c` passed the staging smoke, 586 application tests, 73 backend tests and 34 supplied animation and announcement tests. A rendered browser fixture mounted eight cached parts on the ordinary rig, exercised all 22 sparring exchanges in both directions and verified the original SVG nodes after teardown. The recognition fixture also verifies the same input is counted as two fingers and classified as Scissors after every orientation transform. No device was attached to ADB, so mobile rendering speed, resolution outcomes, photo alignment and the GPU versus CPU comparison remain unverified on the A71.

Signed APK `/sdcard/Download/FingerFight-0.3.10-staging-camerax.apk` verified against the existing staging certificate and application ID `io.github.ppatsis.fingerfight.staging`. Version code 120, staging version name `0.3.10-prototype`. All 295 packaged web assets match source `e8497f2349fbad756d426f1f9adf7143e787a14c` and asset revision `160a413a48a8a7f26af4e331bb301c1466970cc6d4a5e355220dc7dca869a95f`. APK SHA-256 `206247b7c9ecff03f8f319453020260eb31c00e571fbc74ad28a149031ae2628`. The staging browser serves the same source. Production, TURN and random matchmaking settings were preserved.
