===== FINGER FIGHT PHASE 3 REPORT BEGIN =====

A. BASELINE

- Starting version: 0.2.63-prototype, Android code 74, commit 3000404.
- Final version: 0.2.64-prototype, Android code 75. Implementation commit bb2918d. The revision containing this report adds verification results only.

B. THREAT MODEL

- Critical assets: camera imagery, authenticated seats, bearer/resume secrets, rankings, D1 records, notification addresses and budgets.
- Trust boundaries: WebView/browser, untrusted peer and signalling, Worker authorization, database, provider and build supply chain.
- Main threats: modified peers, impersonation, bots, match farming, image injection, resource exhaustion, credential and dependency compromise. The service assumes Worker/D1 and secure origin integrity. No secrecy of frontend code is assumed. See SECURITY_THREAT_MODEL.md.

C. AUTHENTICATION AND AUTHORISATION

- Existing protections verified locally include opaque CSPRNG bearers stored by hash, expiring sessions, logout revocation, RP/origin/nonce verification, PKCE, one-use handoffs, prepared SQL and resource membership.
- New checkpoints bind to the local authenticated account. Signup can be paused, including native passkey registration and Google account creation. Rate-limited and privacy-preserving rejection diagnostics were added.
- Browser and packaged WebView storage still carry bearer/resume theft risk. Legacy ownerless checkpoints can still be read. No Android Keystore-backed credential migration, HttpOnly cookie migration or enterprise account recovery was shipped. Transient, PKCE-protected native handoff values still travel in deep links.

D. AUTHORITATIVE MATCH ARCHITECTURE

- Previous: Peer clients drive live timing and scores. D1 can verify agreed transcripts and manages existing asynchronous turns.
- New: Opt-in staging GET/POST /matches/:id/live. Authenticated seats, server settings, readiness, event and round, range, role, server deadlines, commitments, regular and RPS scores, health, terminal result and revision live in a compact D1 row. The route returns a sanitized state. Legacy scoring and continuation cannot mutate an authority-backed match.
- Selected: Worker/D1 compare-and-swap and a terminal trigger. This reuses existing auth and D1 without a new binding. A Durable Object may be a better fit for many concurrent active matches or wake-up precision. No camera imagery or landmarks are written.
- Commit/reveal: SHA-256 of a versioned JSON tuple of match, event, authenticated player, role, value and 256-bit nonce. Only commitments or status are visible before resolution. Missing commits count as absent input. A player who commits and withholds loses by forfeit. Both withholding produces no winner. The server bounds readiness, reveal and lifetime and computes one terminal result.
- Recovery: Sequence revisions and an authenticated read replace conflicting client claims at the new endpoint. Legacy private/random client reload, transport status, rendering integration, local stats and ranked migration remain pending. The APK still uses the legacy live protocol.
- Finalisation: An atomic database trigger records the authoritative outcome once. Clients cannot choose health, damage, winner, round, deadline or opponent forfeit. Local statistics remain separate.

E. ANTI-CHEAT

- New endpoint rejects unknown mutation fields, out-of-range counts, invalid RPS gestures, cross-context or changed commitments and late inputs. Legacy hand geometry keeps existing bounds.
- Modified clients can fabricate plausible inputs. Local cosmetic unlocks and local stats are not authoritative. Account coordination and farming remain possible. No device fingerprinting or automatic gesture-based bans added.

F. TRANSPORT AND CAMERA SECURITY

- PeerJS binary receive now checks 256,000-byte raw/assembled bounds, at most 16 pieces per message and 4 incomplete message groups. Container lengths and duplicate map keys are checked before allocation or iteration. A decode error closes the connection. The legacy wire format is unchanged. Browser media callbacks and random synthetic-only gating remain in place.
- Random ICE requires relay. Private retains direct/relay trade-off. TURN is authenticated and short-lived with existing admission budgets, but issued credentials are not peer-destination ACLs.
- Snapshot review: Web Crypto P-256 ECDH, AES-GCM, random 96-bit IVs and authenticated match, player, round and preference revisions. Two authenticated reciprocal keys required. Ciphertext/tag changes and round substitution fail. Key confirmation is through the trusted Worker. Separate directional derived keys, dedicated nonce-reuse coverage and device playback remain pending. Production sharing remains off.

G. BACKEND ABUSE PROTECTION

- Existing limits: network and account buckets, guest 5/h per network, device profile 120/h, TURN 12/h per account, invites 20/h and control-specific quotas. HTTP bodies 20 KB, including chunked input. Sessions and terminal authority rows have bounded maintenance batches.
- Emergency flags: DISABLE_ACCOUNT_CREATION, DISABLE_RANDOM_MATCHMAKING, DISABLED_API_ROUTES, DISABLE_LEGACY_RESULTS, LIVE_AUTHORITY_ENABLED, PHOTO_SHARING_ENABLED and existing TURN_RELAY_ENABLED. SECURITY_LOGS optionally samples 5% of coarse rejected request categories without bodies, identifiers or tokens. Configure provider log retention before rollout.
- Account-wide/session caps, edge WAF and alert configuration, distributed abuse tests, production cleanup capacity and billing limits are outstanding. Exact emergency route matching supports operator-selected method and path.

H. OPERATING COST MODEL

- 30-day estimates under the model in BACKEND_COST_MODEL.md. Two participations per DAU/day, 100 Worker requests, 400 D1 reads, 300 writes and 0.35 MB mean TURN per DAU/day.
- 100 DAU: paid $5, modeled free quotas fit. 1,000 DAU: paid $5, exceeds D1 daily Free writes.
- 10,000 DAU: approximately $51.60/month. 100,000 DAU: approximately $965.65/month and exceeds one paid D1 database's storage limit at the modeled retention.
- Alerts are notifications. Workers spending limits apply to Worker invocations under their defined charge scope. TURN and D1 need separate controls.
- Official Cloudflare Workers, D1, Durable Objects and Realtime TURN pricing checked 2026-12-01. No production load was used.

I. BROWSER AND ANDROID SECURITY

- Release Android and public-web asset exports disable simulator/debug entry points. The developer APK deliberately retains development tools. Existing web CSP remains partial and should be tightened and tested on staging.
- npm audit flagged cross-spawn 7.0.6 (critical, GHSA-ghv9-86vm-4v8m) and glob 14.0.3 (moderate, GHSA-qxr8-q827-836c) in the build dependency tree. The lockfile upgrades them to 7.1.2 and 14.0.7. Registry audits returned zero findings afterward. Vendored and CDN assets are outside that audit.
- Android retains disabled cleartext and no microphone permission. The APK archive contains no public source-map files. Runtime WebView, app links, portal-specific webcam/auth and origin policies, and installed release validation remain open.

J. SECURITY FINDINGS

- FF-P03-01 HIGH. Legacy peer authority affects hidden inputs, scores and recovery. Evidence js/main.js receiveRoundInput/tryResolve/applySync and backend/confirmed-results.mjs. Staging authority implemented. Client migration open.
- FF-P03-02 HIGH. BinaryPack and chunk allocations preceded app checks. Evidence vendor/peerjs.min.js:1. Bounds implemented. Native malformed-traffic and signalling coverage open.
- FF-P03-03 HIGH. URL could activate the simulator. Evidence js/main.js:74. Release exports gate it. Legacy public deployment remains open.
- FF-P03-04 MEDIUM. Origin code can access stored tokens. Evidence js/service.js:5 and js/main.js loadSession. Owner binding added. Secure-storage migration open.
- FF-P03-05 HIGH. Distributed abuse and relay issuance can drive cost. Evidence backend/worker.mjs rate and backend/turn-budget.mjs. Local limits and switches present. Edge load and spending validation open.
- FF-P03-06 HIGH. Older public private photo path lacks P02 authorization. Evidence public js/main.js and local js/match-privacy.js. Default-off and cryptography tested locally. Rollout open.
- FF-P03-07 MEDIUM. Cosmetic ownership and practice stats are client-local. Evidence js/cosmetics.js and js/main.js. Server inventory and ranking migration open.
- FF-P03-08 HIGH. Build dependency advisory findings. Evidence package-lock.json and npm audit. Compatible patch/minor versions installed. Registry result clean.
- FF-P03-09 MEDIUM. Private direct ICE can expose candidate addresses. Evidence js/net.js:37. Existing default retained. Relay-only private remains a product/cost decision.
- FF-P03-10 MEDIUM. Snapshot keys are bidirectional, with random IVs. Evidence js/match-privacy.js receive/reveal. Existing controls reviewed. Directional key separation and broader nonce coverage open.

K. ADVERSARIAL TEST RESULTS

The matrix names the expected and observed condition at each boundary.

1. Missing authentication — PASS, Worker. Expected/observed HTTP 401.
2. Invalid authentication — PASS, Worker. Invalid bearer returned 401.
3. Expired authentication — PASS, Worker. Expired bearer returned 401.
4. Revoked authentication — PASS, Worker. Logout invalidated the bearer.
5. Native handoff replay — PASS, simulated authenticator/Worker. Consumed grant failed on reuse.
6. Cross-account profile modification — PASS, Worker. Extra target rejected and unrelated account unchanged.
7. Cross-account match access — PASS, Worker. Outsider got 404.
8. Cross-account photo permission — PASS, Worker. Outsider got 404.
9. Cross-account statistics modification — PASS, Worker route boundary. No write route for the supplied request, HTTP 404.
10. Forged friendship — PASS, Worker. Only the pending recipient can accept.
11. Block bypass — PASS, Worker and queue fixtures. Blocked pair stayed excluded.
12. Unauthorised TURN access — PASS, Worker. Unauthenticated lease denied.
13. Forged health — PASS, authority Worker. Unexpected field rejected.
14. Forged damage — PASS, authority Worker. Unexpected field rejected.
15. Forged winner — PASS, authority Worker. Unexpected field rejected.
16. Forged round — PASS, authority Worker. Unexpected field rejected.
17. Forged deadline — PASS, authority Worker. Unexpected field rejected.
18. Invalid finger count — PASS, authority. Out-of-bounds count rejected.
19. Invalid finger range — PASS, authority. Below-floor value rejected.
20. Invalid RPS selection — PASS, authority. Unknown selection rejected.
21. Duplicate commit — PASS, authority. Identical retry did not increment revision.
22. Changed commitment — PASS, authority. Rejected with 409.
23. Invalid reveal — PASS, authority. Digest mismatch rejected.
24. Reveal before commitment — PASS, authority. Rejected with 409.
25. Reveal from another round — PASS, authority. Wrong event rejected.
26. Reveal from another match — PASS, authority. Bound digest failed.
27. Withheld reveal — PASS, authority scheduler. Server recorded against the withholding seat.
28. Duplicate result — PASS, Worker/SQLite. Replay did not produce a second result.
29. Forged forfeit — PASS, Worker/SQLite. Outsider and caller-supplied fields rejected.
30. Unauthorized cosmetic unlock — UNVERIFIED, authoritative inventory. Still local.
31. Conflicting recovery checkpoints — PASS, authority Worker. Legacy checkpoint write rejected. Legacy peer conflict recovery still open.
32. Random-match reload — UNVERIFIED, native client end to end. Client migration pending.
33. Lightning terminal recovery — PASS, authority snapshot read, identical terminal result. Full client integration pending.
34. Oversized data-channel message — PASS, vendor receive harness. Frame closed before decode.
35. Malformed serialization — PASS, vendor receive harness. Truncated valid fixture closed.
36. Unexpected binary — PASS, random fake link. Binary media fixture did not reach the renderer.
37. Unauthorized peer — PASS, fake signalling/queue. Invalid pairing proof failed.
38. Connection flooding — UNVERIFIED, sustained native/signalling. No flood campaign run.
39. Audio track — PASS, mocked media-call callback. Call refused. Native SDP pending.
40. Video track — PASS, mocked media-call callback. Call refused. Native SDP pending.
41. Remote camera activation — PASS, controller/fake channel. Unsupported command had no effect.
42. Random image injection — PASS, controller/fake channel. Synthetic JPEG rejected before rendering.
43. Photo protocol downgrade — PASS, Worker. Legacy photo version rejected.
44. Ciphertext tampering — PASS, real Web Crypto. Ciphertext, tag and altered round binding rejected.
45. Key substitution — PASS, Worker key-pair boundary. Unmatched public key had no grant.
46. Replay after revocation — PASS, privacy controller. Stale ciphertext rejected.
47. Replay after reconnect — PASS, privacy controller. Fresh key/revision rejected old ciphertext.
48. Relay downgrade — PASS, queue/ICE fixtures. Failed relay setup did not fall back to direct ICE. Native TURN pending.
49. Guest creation flood — PASS, Worker. Sixth guest creation in the window returned 429.
50. Matchmaking flood — UNVERIFIED, high-rate concurrent clients. Normal quota and seat tests passed.
51. Invitation spam — UNVERIFIED, distributed or quota-exhaustion campaign. Membership tests passed.
52. Push spam — UNVERIFIED, sustained campaign. Outbox deduplication and bounded dispatch fixtures passed.
53. Oversized HTTP body — PASS, Worker stream. Request returned 413.
54. SQL injection — PASS, Worker binding fixture. A quoted profile value was stored literally and the other row stayed unchanged.
55. XSS payload — PASS, Worker sanitizer boundary. Angle brackets stripped. No real-browser HTML sink sweep.
56. Repeated TURN leases — PASS, Worker with stub issuer. Thirteenth request returned 429. Budget tests passed separately.
57. Concurrent finalization — PASS, authority/SQLite. One result and one damage application.
58. Expired-session cleanup — PASS, local scheduled Worker. Expired row removed.
59. Production simulator activation — PASS, release asset configuration. Both generated production bundles disable the entry point. Installed release runtime unverified.
60. Emergency switches — PASS, local Worker. Creation, queue and explicit route requests returned 503 when disabled. Photo and TURN separate tests passed.

L. REGRESSION TEST RESULTS

- Application suite: 525 passed, zero failed or skipped. Backend suite: 67 passed, zero failed or skipped. The Worker bundle built.
- Isolated native campaign: 100 normal and 100 fault-injected matches, 199 rematches, 200/200 completion, 10/10 channel interruptions recovered and zero observed state divergence or duplicate result counts. End-to-end median 10.495 s, nearest-rank p95 10.562 s and max 10.562 s. Local initial join 0.867 s.
- Separate native Lightning and Quick Emotes smoke runs passed. Terminal private reload recovered in 1.877 s as guest and 17.961 s as host.
- Native snapshot crypto suite: 3 passed. In-process authorization, wrong-round associated data, ciphertext and tag tests plus a genuine encrypted fixture over a local WebRTC data channel.
- Native WebRTC uses a local PeerJS broker and simulated camera, not the staging authority. Recovery tests measure end-to-end interruption time. The 10-second heartbeat threshold dominates these samples. Detection, ICE, signalling, auth and state restoration were not separately timed.
- Authority tests use isolated SQLite with the actual Worker module. Production D1, TURN and physical device coverage was not run.

M. DEPLOYMENT REQUIREMENTS

- Stage the additive backend/p03-live-authority.sql migration before the Worker. No new binding is required. Default to disabled staging authority and disabled photo sharing.
- Migrate both game clients to live protocol 1 before enforcing it. Existing peer wire format remains compatible. To roll back, stop enrolling or drain authoritative games and leave the additive schema in place. Do not reclassify completed authoritative matches as legacy.
- No production deploy, secrets rotation or destructive migration performed.

N. BUILD INFORMATION

- Gradle signed debug APK /sdcard/Download/FingerFight-0.2.64-install.apk. SHA-256 79c0a5f900daae4604c5ace472287970320eb3f9cb1fef992074cd9237e186e6. APK and prior signing certificate match verified. Permanent and development package IDs unchanged.
- See Git commit for full source list. Updated PROJECT, HANDOFF, DECISIONS, RELEASE_CHECKLIST, SECURITY_THREAT_MODEL, SECURITY_FINDINGS, BACKEND_COST_MODEL and this report.

O. RELEASE CHECKLIST

- P01, P02, P03 remain IN PROGRESS. Client live authority, real Android repeat/reload testing, privacy and relay checks, abuse controls and staging resource-budget measurement remain release gates.
- P06 includes portal webcam, embedded origin/auth and privacy policy investigation. No portals were integrated.
- Next validate the migration with two isolated clients on staging before considering public rollout or changing the default camera policy.

P. HONEST LIMITATIONS

- No claim of production security, authenticator/device attestation or physical gesture proof. Production infrastructure and credentials remained untouched. The old public client was not updated.
- The native campaigns validate the existing peer path. The authority validates transitions of the new endpoint. The two are not wired together in the candidate.
- Full provider signalling/SDP abuse, cross-account snapshot replay, dedicated nonce reuse, real APK install and physical-device coverage are outstanding.

===== FINGER FIGHT PHASE 3 REPORT END =====
