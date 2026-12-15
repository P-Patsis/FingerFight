# Finger Fight master roadmap

The release evidence and historical acceptance gates remain in RELEASE_CHECKLIST.md. Automated verification, physical acceptance, and implementation are tracked separately.

| Package | Implemented or verified | Outstanding |
| --- | --- | --- |
| A. Final combat animation integration | 0.2.93 stages the 22 approved paired sparring sequences and 20 Finger Guess hits and blocks. Browser render checks, the bounded multiplayer campaign and the regression suites passed. The owner accepted Android Final Strike playback in 0.2.91. | Verify the 0.2.93 paired combat packages on physical Android, including transitions, audio, cosmetics and reconnect. Piano Drop V5 and Ghost Hand Slap retain their Studio-only acceptance gates. |
| B. Multiplayer completion | The existing peer-driven architecture remains. The automated 20-match campaign and 0.2.91 physical Finger Fight reconnection, full matches and remote RPS puppets passed. | Obtain owner approval for a bounded staging random matchmaking and TURN window. Run the four-account random matchmaking campaign. Add the separate local CPU fallback for searches without compatible human opponents. Verify physical rematches, invitations, notifications, network switching, background recovery and rejoining. Clean remaining staging fixtures using authorized deletion. |
| C. Announcer and audio | There is an existing announcer and effects mixer. | Confirm announcer playback, levels and synchronization on device. Complete physical audio acceptance, including offline effects and audible RPS callouts. |
| D. Gameplay feature freeze | Existing rules and modes remain authoritative. | Close gameplay acceptance issues and record the freeze before release preparation. |
| E. Security, privacy, moderation and infrastructure | Existing privacy model and staging verification are recorded in the release checklist. | Complete the moderation, account handling, abuse controls, privacy and infrastructure acceptance gates. |
| F. Physical crossplay | Android multiplayer passed the specific 0.2.91 scenarios above. | Complete physical Android, desktop and iOS crossplay and device coverage. |
| G. Website, domain, legal and deletion | Publisher is Phoenix Padzler Labs. | Complete public website and domain, legal documents and account deletion verification. |
| H. Advertising and consent | Owner direction is rewarded cosmetic ads and a results-screen banner. | Implement ads and consent under a separate assignment. Active gameplay remains ad-free. |
| I. Play release preparation | Signed staging APKs are used for testing. | Complete production Android signing and AAB, Google Play listing, identity verification and closed testing. |
| J. Publication and maintenance | Staging and production are separate. | Obtain release approval, publish, and establish monitoring and maintenance. |

The CPU fallback design uses the existing local CPU gameplay engine, random guesses, randomized appearance, name and personality, and no backend gameplay or TURN traffic. The search duration remains subject to owner confirmation. CPU difficulty levels, artificial online rankings and fake registered human accounts are outside the approved design.

### 0.2.94 presentation acceptance

The owner confirmed that the 0.2.93 animation integration progressed smoothly in play and reported FF-088 through FF-093. The 0.2.94 changes address the presentation issues and add diagnostics for the reported late input. Repeat the focused Android presentation and gesture checks described in HANDOFF.md. Physical audio, mobile performance under camera load and the remaining crossplay gates stay open.

### 0.2.95 camera performance and audio acceptance

Browser profiling identified synchronous SVG layout work in the older sparring renderer. Measure enabled and disabled sparring against the pre-sparring build on physical Android using the match diagnostic export. Close the camera and memory acceptance gates with repeated complete matches. The owner can audition the existing announcers on staging. FF-089 announcement graphics and the dedicated Announcement Review Studio are a separate Animation Agent delivery, pending owner approval. Human recordings for the missing RPS and combat phrases remain a separate approval item.

### 0.2.96 sparring continuity and portrait acceptance

Verify sustained sparring and the adaptive load diagnostic on Android, approve the common portrait fighter scale and complete the repeated-match camera and memory comparison. The combat catalogue distinguishes generic finishers, Studio aliases, pending previews and compatibility restrictions. FF-089 remains the Animation Agent's independent delivery.

The 0.2.96 candidate is available on staging and as the signed Android version-code-107 APK. Browser and native peer evidence is recorded in HANDOFF.md. Keep handset camera latency, repeated-match memory, sustained continuous sparring, and the owner’s clearance and scale review open.

### 0.2.97 approved FF-089 announcement and audio acceptance

V4.2 is integrated with the existing combat and announcement Studio. Keep physical Android visual timing, offline sound and volume controls, repeated-match camera latency, and device-tier effects profiling open. Missing prerecorded speech is listed in ANNOUNCEMENT_CATALOGUE.md and remains a separate recording package.

### 0.2.98 physical acceptance

Measure cold and warm startup, camera and MediaPipe latency, sustained sparring, title and voice alignment, and fighter clearance on the same Android handset. Component probes and local network simulations are recorded in HANDOFF.md.

### P0 gate before presentation work

Cross-platform camera startup, gesture acceptance and frame pacing remain open after the 0.2.98 Android and laptop reports. Verify the 0.2.99 candidate using the controlled comparison in [HANDOFF.md](HANDOFF.md). Require stable acquisition and recovery, one introduction per round, and repeated warm matches without degradation before resuming graphical work.

### 0.3.00 camera pipeline gate

The 0.2.99 physical desktop test failed, including with decorative animations disabled. Compare live video, raw landmarks and the final puppet on the same devices using the diagnostic matrix in [HANDOFF.md](HANDOFF.md). Keep physical Android and desktop acceptance, dominant latency attribution and any worker adoption open.

### 0.3.01 inference recovery gate

Run the physical tracking benchmark on desktop and Android for synchronous versus worker inference, actual delegate, hand count, resolution and runtime version. Compare recognition separately before choosing a production candidate. Signed APK delivery of the selected solution follows physical comparison. Android and desktop P0 acceptance remain open.

### 0.3.02 guided comparison

Run the guided benchmark with both requested delegates on Android and desktop. Verify the one-hand candidate against hand switching, accidental second hands, RPS, finger counts, late input and rematches. Select a default and build a signed APK after comparison. The P0 performance gate remains open.

### 0.3.03 physical recovery gate

Collect one consolidated report per device using the staging Performance Lab, retrieve via CLI and compare equivalent requests and actual delegates. Select a candidate after reviewing speed, tail latency, agreement, startup and real match behavior. Evaluate staggered and hybrid tracking only if the measured results justify additional complexity. Resume the release roadmap after physical performance acceptance.

### 0.3.04 physical compatibility gate

Desktop on hardware ANGLE has provisional acceptance. Keep Android WebView, Android and tablet browser, two-hand input, camera background recovery and private crossplay open. Use the lab's mobile GPU/CPU and staggered passes if gameplay exposes a remaining tracking bottleneck. Continue the release roadmap after those physical gates pass.
