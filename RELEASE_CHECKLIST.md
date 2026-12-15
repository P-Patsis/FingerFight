# Finger Fight release checklist

Publisher: Phoenix Padzler Labs. The game is planned as free, with rewarded cosmetic ads and results-screen banner advertising. Active gameplay remains ad-free. Google Play identity verification is pending per the owner.

| Phase | Status | Evidence or gate |
| --- | --- | --- |
| P01 — Repository baseline and multiplayer stability | IN PROGRESS | See the Phase 1 engineering report. Finish the fault campaign and physical-device matrix before sign-off. |
| P02 — Camera privacy architecture and safe puppet rendering | IN PROGRESS | Directional friend snapshots and synthetic rendering are implemented locally. Full Android camera-pattern, relay and mixed-version verification remain open. Production sharing defaults off. |
| P03 — Cybersecurity, backend hardening and anti-cheat | IN PROGRESS | Peer-driven play retained. Authority remains dormant. Match-bound admissions, normal commitments and moderation await staging and device coverage. |
| P04 — Personal information, credentials and asset licensing audit | IN PROGRESS | Debug APK, unsigned AAB and staged web inspection recorded in PHASE_4_REPORT.md. Staging runtime allowlist, expanded notices and Circuit runner revision in 0.2.67. Public publishing approval, exact WASM build provenance, asset clearance and device verification remain open. |
| P05 — Player safety, reporting, blocking and child protection | IN PROGRESS | Match-bound reports, block, suspension and ban tooling tested locally. The 0.2.66 moderation dialog lifecycle fix awaits Android verification. School pilot prerequisites are recorded in SCHOOL_PILOT.md. Appeals, child safety, policy and physical moderation remain open. |
| P06 — Android and browser crossplay | IN PROGRESS | Local protocol evidence exists. The public website is behind the Android candidate and the physical device matrix is pending. Investigate webcam, embedded origins, auth and data policies for Itch.io, CrazyGames and Poki before integration. |
| P07 — Android production signing, package identifier and AAB | BLOCKED | Identity verification and owner decisions on signing and package identity are pending. |
| P08 — Privacy policy, Terms of Service, data safety and legal compliance | NOT STARTED | Requires the approved production data policy and retention inventory. |
| P09 — Store listing, screenshots, icon and feature graphic | NOT STARTED | Requires release-candidate assets and approved public metadata. |
| P10 — Internal testing, closed testing and Google Play publication | BLOCKED | Depends on account verification and preceding release gates. |
| P11 — Post-launch monitoring and maintenance | NOT STARTED | Define diagnostics, support ownership, and response thresholds before publication. |

0.2.68 records mixed evidence from physical 0.2.66 in HANDOFF.md. The owner
reported clean moderation visibility and working CPU/Lightning play, but
intermittent results fighters and loser pose. Keep Android result rendering,
manual replay scroll, audio balance/focus, offensive-gesture copy and the
P01–P04 device and release checks open until witnessed on-device.

The owner physically verified results fighters, loser posture, sticky scrolling,
CPU pause, outside-tap dismissal, role switching, five-second Lightning
acquisition, wording and exit audio stop on Android 0.2.68. Role clarity and
audio quality failed. 0.2.69 still needs physical setup, mix and audio recovery
verification. Multiplayer, crossplay and privacy gates remain open.

### 0.2.70 staging checks

- VERIFIED on owner hardware with 0.2.69 — audible countdown and combat effects.
- IMPLEMENTED — UNVERIFIED on hardware — continuous Lightning recognition with
  deadline lock and updated Lightning impact effects. Check both cameras, varied
  hands, orientations and lighting, and late changes with diagnostics.
- Physical multiplayer, crossplay and remote privacy verification remain open.
  Announcer selection remains pending audition feedback.

- 0.2.71 accepted-input persistence and practice screen — IMPLEMENTED — UNVERIFIED
  on physical Android. Verify normal zero, late changes, tracking loss and natural
  Lightning poses. Existing multiplayer, crossplay and privacy gates remain open.

- 0.2.71 Gesture Practice — physical Android FAIL. Camera preview opened but no
  inference, puppet or input appeared in either mode.
- 0.2.72 Gesture Practice — IMPLEMENTED — pending physical Android retest
  including offline reopening and camera switching.

- 0.2.72 Gesture Practice startup — owner physically confirmed working.
- 0.2.72 RPS recognition — physical FAIL for Rock and Scissors stability.
- 0.2.73 RPS recognition, lobby additions and live mode — IMPLEMENTED —
  UNVERIFIED on device. Genuine held-out landmark validation, multiplayer,
  crossplay and privacy testing remain open.

- 0.2.74 turn-based Finger Fight and RPS — backend fixtures passed; physical
  cross-device account recovery, push delivery and camera privacy remain open.

- 0.2.75 signature attacks and Final Combo — implemented, with desktop fixture
  rendering. Physical camera completion, live peer spectator sync, disconnect
  handling and offline Android playback still need device verification.

- 0.2.76 standalone RPS, CPU reveal photos, inline try-on, Final Strike and
  approved voices — implemented in staging. Physical Android camera, offline
  audio, multiplayer and privacy checks remain open.

- 0.2.77 lobby, round introductions and signature choreography — staging
  candidate. Retest physical mobile layout, props, active local camera and
  spectator timing. Earlier multiplayer, crossplay and privacy checks remain open.

- 0.2.78 studio, lobby and terminal presentation — IMPLEMENTED — UNVERIFIED on physical Android. Verify repeated front/rear switching, audible menu music matching its backdrop, full Final Strike gesture flow, CPU defeat timing, live spectator behaviour, and long names on results. P01–P04 outstanding coverage remains open.

- Baseline recovery covers automated regressions. Physical menu audio, front/rear switching, gesture recognition, Final Strike, multiplayer, crossplay and remote privacy remain open. Animation reviews do not change release status.

- 0.2.79 desktop layout, Computer presentation and standalone RPS pacing. Verify physical camera alignment and usability at both pacing presets, live mixed-client compatibility, and existing multiplayer and privacy checks.

- 0.2.80 responsive presentation and camera recovery. Verify the original WASM abort on a physical webcam, concurrent camera use, recognizer recovery after backgrounding, physical orientation and safe areas, and real Safari/iOS. Simulated stall and permission tests are insufficient for those gates.

- 0.2.81 FF-043 through FF-049. Physical Android acceptance remains required for cold first match, live counts, Rock/Paper/Scissors transitions, both Final Strike modes, third-step completion, rematches and background recovery. Experimental animation integration remains gated on owner acceptance.

- 0.2.82 readiness and lobby recovery. Automated tests exercise failed preview composition, invalid dimensions, stale frames, stream generation changes and retry without a scored round. Physical Android acceptance remains open for the first cold start, warm starts, repeated matches, rematches, backgrounding, camera switching, soundtrack previews and footer clearance.

- 0.2.83 startup and lobby. Physical Android installation and update acceptance remain open. Compare exported cold and warm camera timings, repeat match starts and rematches, then check background recovery, camera switching, visible Start Fight and matching title music. Existing physical gameplay and privacy gates remain open.
- 0.2.84 Final Strike and presentation. Automated interval tests and Firefox layout checks passed. Physical acceptance remains open for low-frame-rate numerical and RPS Final Strike, Android install/update, results masking with local photographs, music preview volume and title soundtrack audibility. Keep the existing multiplayer, camera privacy and crossplay checks open.
- 0.2.85. Physical Android acceptance remains open for sustained button press feedback, the reported standalone RPS missing-puppet round and APK installation. Capture an opt-in gesture diagnostic export if the missed detection recurs. Preserve all earlier physical multiplayer and privacy gates.

- 0.2.86 presentation recovery. The three corrections are deployed to staging. Application (550/550), backend (73/73), staging smoke, responsive browser checks and signed APK verification passed. Physical Android and crossplay acceptance remain open. The animation archive passed integrity verification and is a separate integration task.

- 0.2.87 animation release deployed to staging. Application (553/553 across the full run and camera rerun), backend (73/73), imported package (20/20), live staging smoke and signed APK verification passed. Firefox exercised all 39 entries in both winner positions, including Piano V5 layer order and cleanup. Normal matches use the 37 approved entries. Physical Android performance and audio, real camera Ghost Hand response and timeout, and live peer recovery remain open. Piano V5 and Ghost Hand are available for review in the Studio.

- 0.2.88 combat presentation for FF-063 through FF-068 is deployed to staging. Application (554/554), backend (73/73), approved archive (20/20), intermediate browser checks, staging smoke and the signed APK passed. Retest camera status, safe areas, lock, retry, finishers, victory and rematches on Android. Confirm actual audible animation effects against the animations on Android. Piano Drop V5 and Ghost Hand Slap stay restricted to Studio.

- 0.2.89 scope covers FF-072 through FF-074 and the bounded four-account test extension. Keep live random pairing blocked until an authorized staging relay window is configured. Physical Android interoperability with the command-line peer remains an acceptance step. No CPU matchmaking fallback is part of this release.

- Staging 0.2.89 deployment and smoke test passed at `eb51fb2`. Android version code 100 was built, checked against the staging assets, and verified with the existing v2 signer. Keep the physical Android playtest and random relay acceptance pending.
- Final regressions passed 555 application, 73 backend, and 20 animation tests. The bounded four-match rerun passed 4/4 with zero TURN credentials or photographic payloads. The initial 20-match report remains available with its harness failures and cleanup notes.

- 0.2.91 is staged at `9ad57d7`. The signed staging APK is version code 102 and verified with the existing v2 signer. Repeat Android acceptance for remote puppet poses, carousel captions, Final Strike spectator playback, and a Finger Fight interruption during camera preparation.

- Owner accepted physical 0.2.91 Finger Fight preparation reconnection, correct remote RPS puppets during live reveals and in Results, a complete Android RPS match, and Bubble Trouble Final Strike playback.

- 0.2.92 staging source `16e7f19` passed the full suites and staging smoke. Signed Android staging version code 103 was verified. Confirm the Android software keyboard and audible RPS effects on device. Preserve the accepted 0.2.91 multiplayer results.

## Current release decisions

- The peer-driven multiplayer architecture is retained. CPU fallback is a later local gameplay package. CPU difficulty levels, artificial online rankings and fake registered human accounts are outside the approved design.
- Advertising and consent have their own acceptance gate in ROADMAP.md. Planned placements are rewarded cosmetic ads and a results-screen banner. Active gameplay remains ad-free.
- 0.2.93 adds approved live sparring and Finger Guess presentation in staging. Physical acceptance remains open for hit and block choreography, outfit compatibility, limb and prop attachment, rematches, reconnection, and audible offline effects under Android mute and volume controls.
- The final 0.2.93 staging source is `06ac945`. Staging smoke, 564 application tests, 73 backend tests, 20 existing animation tests and seven supplied Finger Guess tests passed. The Android staging APK version code 104 passed asset inspection and v2 signature verification. The 5/5 candidate campaign and mixed-version native check are recorded in HANDOFF.md. Device frame pacing, physical audio, and appearance acceptance remain open.
- 0.2.94 presentation acceptance covers coordinated Midnight Express exchanges and gap crossings, the round introduction, the common match scale, camera feedback, late gestures and equal Results actions. Physical Android late-input and sustained frame-pacing acceptance are tracked in HANDOFF.md.

- Final 0.2.94 staged source `0717f1c` passed staging smoke, 564 application tests, 73 backend tests, 27 supplied animation checks and the native WebRTC rematch and preparation-reconnect run. The version-code-105 APK passed v2 signing and package asset verification. Firefox evidence and the on-device diagnostic procedure are in HANDOFF.md.

- 0.2.95 covers the FF-094 sparring workload, FF-088 Midnight Express encounter lifecycle and FF-014 recorded announcer queue. Keep physical Android camera performance, memory over repeated matches, voice audibility and synchronization open. FF-089 graphics and Announcement Review Studio development remain a separate approval gate.
- Final 0.2.95 staged source `747974e` passed 565 application, 73 backend and 27 supplied animation tests, staging smoke, and same-version and mixed-version WebRTC recovery. APK version code 106 passed asset and v2 signature checks. The physical performance and audio procedures are in HANDOFF.md.

- 0.2.96 acceptance covers continuous sparring, the combat catalogue and the tall portrait common rig. Physical Android performance, longer repeated matches, and owner visual approval of the portrait fit remain release gates.
- 0.2.96 staging source `eb457be` passed smoke, the bounded five-match staging campaign and native mixed-version reconnect and rematch. The Android staging APK version code 107 passed asset and v2 signature verification. See HANDOFF.md for render evidence and the open handset acceptance checks.
- The complete 0.2.96 suites passed 566 application, 73 backend and 27 supplied animation checks. The accepted local evidence includes 44 uninterrupted rendered sparring exchanges and two cycles through each applicable attack and finisher pool. Physical performance and visual approval stay open.

- 0.2.97 integrates the approved FF-089 artwork, effects, existing voices and negotiated preparation schedule. Verify on Android that Round and Fight audibly align with the graphics, acquisition begins immediately after Fight, and timing with sparring remains responsive through reconnection and rematches. Keep full-quality effects and any new speech subject to physical acceptance.
- The 0.2.97 staging build at `f73fc5a` passed smoke and the signed version-code-108 APK passed v2 verification and final asset comparison. Native WebRTC passed preparation reconnection, rematch, and mixed-version checks. Fingers, standalone RPS and embedded Lightning completed through the staging campaign after increasing the engineering timeout for the seeded eleven-round Lightning case.
- The final regressions passed 570 application, 73 backend, 27 combat animation, and seven FF-089 package tests. The low-effects browser Studio passed 135 title-and-family combinations with cleanup. Android audio, frame pacing and camera latency remain physical acceptance gates.

- 0.2.98 component probes passed 120/120 camera callbacks with zero ordinary preview copies. Native Lightning deadline and 0.2.97 reconnect and rematch checks passed. Physical Android performance, audio synchronization and complete portrait clearance remain acceptance gates.

- 0.2.99 cross-platform performance acceptance remains open. Verify cold and warm camera start, RPS acceptance, frame pacing, round cue ordering and rematches on physical Android and a laptop browser.

- 0.3.00 camera performance acceptance requires responsive desktop and Android gameplay, camera startup and rematch measurements, and same-session comparison of video, landmarks and puppet timing.

- 0.3.03 desktop and Android performance acceptance requires physical Performance Lab reports, a measured candidate choice, and smooth real gameplay before closing the P0 gate.

- 0.3.04 desktop hardware gameplay provisionally accepted on GTX 1050 Ti. Android WebView and mobile browser camera, consent, two-hand recognition and private crossplay still require owner verification.
