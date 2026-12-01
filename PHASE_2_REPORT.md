===== FINGER FIGHT PHASE 2 REPORT BEGIN =====

A. BASELINE

- Starting version: 0.2.62-prototype, Android version code 73.
- Starting commit: e776f82.
- Final version: 0.2.63-prototype, Android version code 74.
- Final commit: the repository revision containing this report.

B. PRIVACY ARCHITECTURE

- CPU/offline: Existing local video, Photo + Puppet, Chameleon and Ghost. No peer connection or media upload for practice.
- Verified friend matches: Synthetic by default. A sender can share snapshots during reveal only if the recipient allows receiving and both live private seats authenticate as registered, accepted friends.
- Unverified private rooms, random matches and asynchronous matches: Synthetic remote hands only. Random retains relay-only ICE.
- Trusted match-context source: Local room selection and queue pairing, plus the Worker's stored match seats, friendship, blocks, queue and asynchronous records. Peer claims cannot authorize a snapshot.
- Relevant code: js/main.js (preparePhotoSession, snapshotWithPolicy, receiveRoundInput, receiveLightning, buildPicture), js/match-privacy.js (authorization, JPEG inspection, encryption), js/net.js (data-channel ingress), backend/worker.mjs (photo-permissions).

C. PHOTO-SHARING CONSENT

- Friendship verification: Registered session, matching host/guest seat, accepted friendship and no block. The Worker refuses queue and asynchronous IDs.
- Consent negotiation: Photo + Puppet records the player’s sharing choice after a first-use warning. Receiving is independent. Both default off and are stored per account. The game menu and results provide stop controls.
- Consent binding: Snapshot protocol 1, current match, player seat and ephemeral ECDH key pair. Each direction requires both relevant preferences and a fresh server check. AES-GCM authenticates the round ticket and both preference revisions.
- Revocation: Clears local images and view sources immediately. The peer invalidates its lease on the refresh notice. Authorization is checked again before decrypting. An independent lease timer clears displayed images and rotates the permission revision if a notice or refresh is missed. An image already seen or copied by a recipient cannot be recalled.
- Rematch and reconnection: Preferences remain. Authorizations, keys and image buffers are recreated. The old keys cannot authorize a new capture.
- Legacy clients: Existing gameplay protocol 2 still interoperates with the candidate. Snapshot protocol 1 requires both new clients and the updated Worker. The candidate never renders legacy photographs.
- Global disable: PHOTO_SHARING_ENABLED must be explicitly set to true. Product and age eligibility decisions remain in P05.

D. CAMERA DATA FLOW

- Capture and processing: Local video and MediaPipe produce landmarks, finger states and depth metadata. An approved snapshot uses the existing 240-pixel-wide bounded JPEG compositor. The photo can contain the face and physical background. The cloak mask is landmark-based.
- Outgoing: CPU has no network traffic. Synthetic gameplay carries pose, scoring and approved cosmetic parameters. Authorized private snapshots use a separate encrypted data-channel event at reveal. Signalling and Worker HTTP carry setup and permission metadata. A TURN relay can forward the encrypted data-channel traffic.
- Incoming and rendering: Synthetic renderers draw from installed assets and validated geometry. A private snapshot reaches the image element only after reveal, matching permit and revisions, authenticated decryption and bounded JPEG inspection.
- Storage and cleanup: Private images are scoped to an in-memory cache. Results reference round tickets. Reload checkpoints and confirmed results carry no snapshot bytes. Revocation, leave, background and link failure clear the private cache. No gallery storage is requested.
- Camera lifecycle: Existing local camera start, park, stop and permission recovery remain. No peer message can start or switch the device camera.
- Microphone and media tracks: Video-only camera request with audio false. PeerJS media calls are refused. Data connections close if an unsolicited track event occurs. Native media-offer coverage remains pending.

E. COSMETIC AUDIT

- Chameleon, CAMERA DEPENDENT: Original triangular camera camouflage remains in practice and for an authorized sender. Synthetic matches retain the equipped skin and render its bundled patchwork with an arena-derived base palette when no custom colour is equipped. No texture travels.
- Ghost, CAMERA DEPENDENT: Original learned scene effect remains in practice and for an authorized sender. Synthetic scenes use the bundled translucent spectral asset and local effects.
- SYNTHETIC SAFE by source review: bone, burnbone, cartoon, comic, cyberpunk, dragon, duck, elemental, eyes, flaming, floppy, frog, gauntlet, goldhand, gridmesh, hook, inksketch, lowpoly, mechanical, neon, painting, paw, robot, sand and toybrick. Skeleton styles, paints, nails, rings, gloves, tattoos, scars, particle effects, Quick Emotes and fighter/victory graphics use installed or procedural art and bounded parameters. Base colours and layering are cosmetic metadata. No remote resource URLs or peer texture inputs are supported by those renderers.
- REQUIRES REMEDIATION: Old online full-frame paint and image decode paths on legacy public builds. The candidate gates the new reveal path. A real synthetic-camera-pattern run across the catalogue is outstanding.

F. SECURITY ENFORCEMENT

- Packet schemas: Strict key sets for normal pose, Lightning and snapshots. Nested pose and cosmetics have bounded types and counts. Fighter and emote art use receiver-local catalogues. Legacy private score packets retain numeric play after media is discarded.
- Payload limits: Data transport caps payloads after PeerJS deserializes them, with cheap top-level limits before stringify. Encoded frame bodies are capped at 150,000 characters and checked for JPEG markers and dimensions prior to image decode.
- Downgrade and replay: The photo protocol version cannot fall back to gameplay media. The backend validates registered membership and the client requires a freshly authorized connection and revealed round ticket. Stale or wrong-account keys cannot decrypt.
- Remaining surfaces: PeerJS framing, SDP, general denial of service, fabricated synthetic geometry, offensive poses, actual photograph provenance and attempts to repurpose authorized friend snapshots. An authorized modified friend could submit different valid JPEG content. No production security sign-off is implied.

G. ADVERSARIAL TEST RESULTS

1. Valid JPEG in random play — PASS, controller/fake channel. The same complete synthetic JPEG used in the approved snapshot test was rejected in random gameplay.
2. PNG or WebP in random play — PASS, controller/fake channel. Both media types left the opponent sealed.
3. Bare base64 image — PASS, controller/fake channel. Rejected before reveal.
4. Data URL — PASS, controller/fake channel. Legacy photo views failed random packet validation.
5. External image URL — PASS, controller/fake channel. Remained sealed.
6. Binary image — PASS, controller/fake channel. Typed-byte fixture never reached rendering. Native serialization remains unverified.
7. Oversized body — PASS, fake transport/validator. The oversized fixture did not advance the round.
8. Image inside cosmetic metadata — PASS, controller/fake channel. Nested layer containing an image key was rejected.
9. Camera Chameleon requested — PASS, controller/fake channel. A peer-supplied camera variant was rejected.
10. Camera Ghost requested — PASS, controller/fake channel. A peer-supplied camera variant was rejected.
11. Private-match status spoof — PASS, controller/fake channel. Peer-supplied kind did not change the random policy.
12. Friendship spoof — PASS, controller/fake channel and Worker. A peer flag could not replace the accepted friendship row.
13. Remote camera activation — PASS, fake channel packet route. Unknown message had no effect on the match.
14. Remote camera switch — PASS, fake channel packet route. Unknown message had no effect on the match.
15. Video track solicitation — PASS, PeerJS callback mock. Call closed without answer. Native SDP and unsolicited-track testing remain unverified.
16. Audio track solicitation — PASS, PeerJS callback mock. Call closed without answer. Native SDP remains unverified.
17. Unverified private room sharing — PASS, Worker/SQLite. Non-friend activation returned 403.
18. Sender allows, recipient declines — PASS, Worker/SQLite. No grant without the reciprocal receiving preference.
19. Valid directional permission — PASS, two privacy controllers plus Worker/SQLite, Web Crypto and a native WebRTC data channel. Genuine synthetic JPEG encrypted, withheld before reveal and restored on reveal. The reverse direction stayed off.
20. Revocation during gameplay — PASS, privacy controller boundary. Revocation invalidated the receive cache synchronously. Android menu behaviour remains unverified.
21. Delayed photo after revocation — PASS, in-process delivery with real encrypted fixture. No photo returned.
22. Expired authorization — PASS, Worker plus client. The expiry timer cleared the cached image, changed its permission revision, and rejected replay even after renewal. The Worker also refused an expired sender row.
23. Previous match photo — PASS, controller match-ID boundary. Old ciphertext was ignored after opening a different match.
24. Photo after rematch — PASS, same isolated controller match transition. No full photo-enabled gameplay rematch was run.
25. Photo after reconnect — PASS, isolated controller. Fresh connection keys and revision rejected the old photo.
26. Private to random — PASS, isolated controller. Opening random cleared the photo session and old payload was ignored.
27. Legacy client photograph — PASS, private controller/fake channel. A JPEG-prefixed fixture was dropped and valid scoring continued.
28. Protocol downgrade — PASS, Worker/SQLite. The old snapshot protocol version returned 400.
29. Application background while active — PASS, mocked camera lifecycle. Stream stopped when the app hid. Android lifecycle with an enabled photo session remains unverified.
30. Exit match while sharing — UNVERIFIED, composed lifecycle. Camera release and separate photo close paths passed in isolation.
31. Permission denied/revoked — PASS, mocked camera lifecycle. Device-ended and startup timeout regressions passed. Android permission dialog remains unverified.
32. Results display revoked photo — UNVERIFIED, DOM/Android. Cache removal is tested. The rendered results replacement remains to be inspected.
33. Reload checkpoint retains photos — UNVERIFIED, full authorized photo session reload. Checkpoint projection explicitly drops photo strings and does not reference the private cache.
34. Quick Emotes or victory media — UNVERIFIED for native injected-media visual coverage. Source paths reconstruct approved art. Ordinary native emotes and victory tests passed.
35. Synthetic Chameleon — PASS, canvas-command fixture. Arena changes alter drawn fills without pixel reads or camera input. Android screen capture remains unverified.
36. Synthetic Ghost — PASS, controller/fake channel. Selected Ghost survived match settings and travelled as a synthetic pose. A canvas-command fixture verified local drawing without a camera source. Android pixel inspection remains pending.
37. CPU original effects — PASS, simulated CPU photo plus cloak renderer regressions. Device visual comparison remains pending.
38. Gameplay after rejecting media — PASS, controller/fake channel. The subsequent clean synthetic input resolved normally.
39. Global disable override — PASS, Worker/SQLite. A valid-looking request returned 403 with sharing disabled.
40. Another account reuses permission — PASS, Worker/SQLite. A registered account outside the match received 404.

H. REGRESSION TEST RESULTS

- Application tests: 524 passed. The synthetic-renderer and rejected-call fixtures supplement the full gameplay suite.
- Backend tests: 61 passed on the last full run. Earlier run exposed a timing-sensitive cancellation test which now attaches its rejection handler before releasing the fault. Worker bundle built.
- Native WebRTC: Two isolated local campaigns with two normal and two fault-injected matches each. Six rematches total. Lightning campaign: two recovered interruptions. Quick Emotes/victory campaign: one recovered interruption. Both campaigns converged without assertion failures. A one-second injected outage took 10.4–11.2 seconds to recover in this harness, including detection and reconnection. The combined optional harness configuration had a fixture expectation for events from the normal-round branch, which it skipped in Lightning mode. Separate runs exercised both features.
- Private photo sharing: Real application authorization and Web Crypto exercised against local Worker/SQLite with in-process packet delivery. The optional FF_PHOTO_RTC_MODULES test additionally sent the encrypted fixture across a native WebRTC data channel. Browser image decoding and real cameras were outside this test.
- Random matchmaking: Controller and Worker queue tests used fake links. A paired Android synthetic camera-pattern or live TURN check was not run.
- Physical devices: No new paired-device camera, photo consent, lifecycle or visual validation performed in P02.

I. DEPLOYMENT AND COMPATIBILITY

- Add the photo_permissions table from backend/schema.sql before deploying the Worker. Scheduled cleanup references it. Deploy the Worker with PHOTO_SHARING_ENABLED unset, then the corresponding web bundle and Android candidate. Validate staging before enabling.
- Web/Android legacy gameplay protocol 2 remains. Snapshot capability 1 is required on both ends. Current public web and Worker deployments were not changed. The public JavaScript was retrieved and still uses protocol 2 with the historical private photo path and random photo rejection. It has no snapshot protocol 1. Updating the public client and enforcing any release-wide minimum version are separate deployment gates.
- Rollback: Disable the Worker switch first. Keep the table while rolling back the Worker so scheduled cleanup keeps working. The candidate falls back to synthetic play if the endpoint is unavailable.

J. BUILD INFORMATION

- APK: 0.2.63-prototype, code 74, existing development signing identity and unchanged package. Gradle assembleDebug succeeded. APK contents and signature verified and the signing certificate matches 0.2.62. The debug package remains io.github.ppatsis.fingerfight.debug.
- Download: /sdcard/Download/FingerFight-0.2.63-install.apk. SHA-256 9992edbfecc72ca7dac84abd01fc6887d77e6cef2854f102b8be931ef5da5b8e.
- Source: android/app/build.gradle, index.html, css/style.css, sw.js, js/avatars.js, js/hands.js, js/logic.js, js/main.js, js/match-privacy.js, js/net.js, backend/schema.sql, backend/sqlite.mjs, backend/worker.mjs.
- Tests: backend/test/photo-permissions.test.mjs, backend/test/crossplay.test.mjs, tests/flow.random.host.test.js, tests/match-customise.test.js, tests/relay.test.js, tests/safety.test.js, tests/avatars.test.js, tests/photo-fixture.js.
- Documents: PROJECT.md, HANDOFF.md, DECISIONS.md, RELEASE_CHECKLIST.md, PHASE_2_REPORT.md.

K. REMAINING RELEASE BLOCKERS

- P01 remains IN PROGRESS. The phone/network fault matrix and live authority gaps remain open.
- P02 remains IN PROGRESS pending authenticated snapshot tests on paired Android devices, random camera-pattern inspection, media track and mixed-version checks.
- P03 still needs broader protocol hardening, server authority and abuse testing. P05 must decide age eligibility and the production camera policy. Friendship and player preference alone do not establish suitability for minors.
- Validate with an isolated staging Worker and two devices before authorizing a production rollout.

L. HONEST LIMITATIONS

- No physical-device claim rests on builds, local WebRTC tests or simulated camera tests. No Cloudflare production service, public web deployment or account was modified.
- The 100 normal, 100 fault-injected and 20-rematch P01 scale was not rerun for P02. No full browser capture of authorized online photographs or pixel-level review of every skin took place.
- Current implementation assumes the existing registered-account identity and HTTPS secure context. PeerJS consumes serialized data before application size and schema checks.

===== FINGER FIGHT PHASE 2 REPORT END =====
