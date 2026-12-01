===== FINGER FIGHT PHASE 3B REPORT BEGIN =====

A. BASELINE

- Starting version: 0.2.64-prototype, Android code 75.
- Starting commit: 9536dc6.
- Final version: 0.2.65-prototype, Android code 76.
- Final commit: See the commit containing this evidence.

B. ARCHITECTURE

- Active gameplay: WebRTC peers own round clocks, camera-derived input, scoring, effects and local recovery. CPU uses local assets.
- Dormant authority: P03 staging implementation remains in the repository. There is no call from live gameplay to its endpoint. Keep LIVE_AUTHORITY_ENABLED off.
- Cloudflare: Accounts, friendship, invites, random matching, match-bound relay credential issuance, peer-confirmed results, reports and async matches.
- Backend during live rounds: No scoring requests or live round writes. The optional private snapshot permission path, explicit player actions and relay renewal when needed can contact the Worker. Turn-based continuation uploads agreed checkpoints at handoff.
- Competitive limits: Peers can send plausible fabricated gestures and collude. Peer-confirmed outcomes are not independent competitive verification.

C. MULTIPLAYER RELIABILITY

- Transport liveness now uses monotonic time, 1.5-second heartbeats and a 4.8-second silence threshold. Direct reconnection tries an initial short dial and uses bounded backoff after failure, while retaining the existing grace period. Silence alone does not award a win.
- Private terminal reload passed locally for guest (2.572 s) and host (17.934 s). A peer disagreement at a settled checkpoint marked the result unconfirmed. Mid-match checkpoint disagreement interrupts play without a new winner.
- Random remains relay-only, and active links can retry their admitted seat. Random cold reload was not implemented or verified. Untracked private code matches are direct and require no Worker. Tracked private invitations can obtain relay fallback.
- Native testing used a local broker and simulated camera. Reconnection stages collect detection, dial, new signalling socket when applicable, ICE, channel open and restored callback. Samples do not separate provider auth latency.
- Ten controlled one-second interruptions: median 2.754 s, nearest-rank p95 2.887 s, maximum 2.887 s. Median observation of the close was 110 ms, detected-to-first-dial 1 ms, final dial to channel open 240 ms and channel open to restored callback 21 ms. Final dial-to-open includes signalling and ICE. A separate ICE-stage duration was not reliably available. No new signalling socket was needed in these samples. Longer five-second outage scenarios completed with 8.295–8.584 second overall recovery.
- Rematches remain on the existing peer path. Physical Android radios and production signalling are outstanding.

D. LIGHTWEIGHT ANTI-CHEAT

- New peers negotiate normal commit/open. SHA-256 uses a canonical tuple of shared match context, round ticket, number, seat, role, numeric input or absent marker, and a CSPRNG nonce.
- Only the digest is sent until both commitments exist. Numeric value, puppet geometry and nonce travel together after the barrier. Replaced digests, invalid roles, stale events, values outside the effective range and mismatched openings cannot score.
- A missing opening has a 20-second connected watchdog with one bounded transport-grace extension. Unresolved rounds end unconfirmed. Explicit withdrawal stays distinct. Lightning continues its established commit/reveal flow.
- Legacy peers lack the normal barrier and use the prior protocol. Neither peer validation nor matchmaking proves hand provenance.

E. PLAYER PRIVACY AND SECURITY

- P02 privacy checks and P03 PeerJS frame/parser hardening remain. Random is synthetic-only and has no direct fallback.
- Snapshot protocol 2 uses fresh P-256 shared material with HKDF-SHA-256 and per-sender AES-GCM keys. Match binding, directions, permission epochs, reveal gating and authenticated headers remain. Old snapshot peers fall back to puppets.
- Production sharing remains off. Native crypto fixtures passed. Real Android pixels, revocation and mixed-version deployment remain release gates.

F. MODERATION

- In-match and results menus support tracked-match reports and blocking. The server derives the other participant, retains one report per reporter/match, limits attempts, stores only category and necessary metadata, and sweeps older reports in bounded batches.
- Blocking excludes future matchmaking and invitations. Operator-only CLI can review, suspend, ban and reverse. A separate hashed credential gates the route. Sanctions deny authenticated calls and new TURN credentials. Reports do not trigger automatic bans.
- Current links and already issued credentials are governed by their transport and provider lifetime. Replacement guest accounts, appeals and child safety remain P05 work. Untracked rooms have no verified report target.

G. FREE-TIER AUDIT

- Live plans were not accessed. Workers Free provides 100,000 daily requests and then rejects. D1 Free provides 5M reads/day, 100,000 writes/day and 5 GB total, then applicable operations are rejected. Check account subscriptions and reset and usage dashboards.
- Realtime TURN/SFU shares 1,000 GB monthly and then bills $0.05/GB. App-side limits and alerts do not cap billed spend.
- GitHub Pages current host has a 100 GB/month soft bandwidth limit. Cloudflare Pages is an unused alternative with free static requests, 500 Free builds/month and Worker quota for Functions.
- FCM is no-cost as a product. Its quotas and Worker/D1 usage still matter. PeerJS public signalling is free with no verified SLA or owner quota. Existing Google OAuth, passkeys and CDN assets retain their provider dependencies.
- See FREE_TIER_OPERATIONS.md for exact operator checks, switches and emergency procedures.

H. TURN BUDGET

- Default off. An online authenticated participant in a valid recent match is necessary to mint. A lease lasts 600 seconds, is cached by account and match, and is bounded by overlapping per-account, global active and window caps. Reservations and issuance counts use one database transaction.
- Account-wide analytics drive warning at 500 GB, elevated warning at 600 GB and sticky cutoff at 700 GB. Reserve is 300 GB below the shared allowance, with estimated reservations for in-flight overlapping leases. Lower/regressing totals or failed analytics refuse minting. Provider lag and stale-but-unchanged totals remain residual risks.
- Provider documents expiry stops billing and disconnects the allocation shortly after. Revocation 204 acknowledges revoking the credential. Existing allocation termination timing after revocation was not measured.
- Zero overage cannot be guaranteed with billable TURN enabled. Malicious clients can exceed reservation estimates and other account traffic counts. Keep TURN disabled until explicit acceptance of the risk. Do not fall back to direct random play.

I. MEASURED RESOURCE USAGE

- Isolated Queue Worker fixture for two users, one poll each: 10 requests, 100 SQLite statements, 31 returned rows, 35 changed rows, two stub credentials. Two result submissions added 2 requests, 32 statements, 8 returned and 9 changed rows. Cancellation used 1 request, 8 statements, 2 returned and 5 changed rows.
- Direct native match measurements count application JSON and exclude ICE, DTLS, SCTP, heartbeat traffic and provider overhead. Across 200 direct matches, 1,877,554 application bytes and 10,707 messages were counted, averaging 9.39 KB and 53.5 messages per match including setup and rematch traffic. A Lightning match used 99 messages and 16,645 application bytes including setup.
- Idle paired lobby: zero queue requests in fixture. A signed-in menu inbox refresh is two requests and changed four SQLite rows in the fixture, at up to one refresh per minute.
- Packaged CPU smoke completed with zero remote attempts and zero signalling peers using a simulated camera.
- No provider-billed bytes or D1 physical rows read were measured. Relay/random device traffic, representative session wall duration and private camera snapshot egress are unverified. Isolated snapshots used a synthetic JPEG.

J. FREE-TIER CAPACITY

- At 100 DAU all modeled activity levels fit Worker/D1 free quotas. At 500 and 1,000 DAU the two-match scenario fits, while five and ten exceed modeled D1 writes. At 5,000 and 10,000 DAU every modeled scenario exceeds D1 writes.
- Modeled DAU ceilings for two/five/ten participations per player per day: Workers 5,555/2,380/1,219; D1 reads 29,761/12,254/6,188; D1 writes 1,190/490/247; modeled storage 40,650/16,501/8,291. TURN at 100% relay is 116,666/46,666/23,333 DAU at the modeled 0.20 MB/match; 50% relay doubles those ceilings and 0% consumes no TURN.
- D1 writes bind first in the traffic model. Operator credential admission can bind earlier. Full daily counts, estimates and storage assumptions are in BACKEND_COST_MODEL.md.

K. GRACEFUL DEGRADATION

- CPU works with network off. Direct existing matches can finish through a Worker outage. Untracked private rooms start using signalling alone.
- Worker or D1 capacity errors surface a CPU fallback message. Requests preserve Retry-After on HTML and JSON errors. Random search stops when paired, cancelled, offline, backgrounded, timed out or rejected. Renewal errors back off.
- Relay exhaustion stops new admissions. Random never falls back to direct. Existing direct play does not need a relay credential. Do not activate a paid tier.

L. TEST RESULTS

- Application suite: 527 passed. Backend suite: 71 passed. Zero failed or skipped in either final run. Worker bundle built. Native WebRTC completed 100 normal and 100 fault-injected matches with 199 rematches and 10/10 interruption recoveries. Earlier candidate runs exposed false reconnections on clock jumps. The final monotonic-timing run passed.
- PASS: mocked Worker quota, simulated D1 quota, TURN cutoff and regressing/unavailable analytics, concurrent protected headroom, request quota, renewal backoff, queue shutdown, packaged simulated CPU, native direct play under simulated API outage, invalid/stale normal openings, native Lightning fault fixture, both private terminal reloads, conflicting settled checkpoints, reports/duplicate/outsider/spam, block, ban, suspension, reversal and separate operator authorization.
- PASS: no live authoritative endpoint use in local peer campaigns. The normal barrier adds peer messages only.
- UNVERIFIED: mixed-version deployment on hardware, real mobile camera and radios, native random cold reload, live managed TURN allocation lifetime/revocation, exact billed traffic and dashboard plan. Mocked quota exhaustion was isolated from production.

M. BUILD

- APK version 0.2.65-prototype, code 76. Gradle assembly, archive comparison and signing checks passed. The signer matches 0.2.64. Location /sdcard/Download/FingerFight-0.2.65-install.apk. SHA-256 6ab99824a28b8f9856719f5dae7ff32990e200e28ecd553d95196a0cdbbb4997.
- Documents updated: PROJECT, HANDOFF, DECISIONS, RELEASE_CHECKLIST, SECURITY_FINDINGS, BACKEND_COST_MODEL, FREE_TIER_OPERATIONS, MODERATION_OPERATIONS and this report.

N. RELEASE CHECKLIST

- P01, P02, P03 remain IN PROGRESS. P05 moderation implementation started, with policy and safety verification still open.
- Apply backend/p03b.sql first on isolated staging. Current public Worker and website are unchanged. Match-bound credential requests and snapshot v2 need coordinated deployment. Keep billable TURN, photo sharing and authority off until the corresponding gates are decided.
- Next: verify free-plan subscriptions, real Android and mixed-version privacy, tracked relay and random offline recovery on staging. Keep admissions conservative.

O. HONEST LIMITATIONS

- Random cold reload, real radio fault distribution, installed-device CPU capture, true usage billing and production account settings were not verified.
- Untracked private rooms now use direct connections, so some NAT pairs will require a tracked invitation and an enabled relay. New random admission needs the matching Worker. Short controlled disruptions do not predict all mobile recovery times.
- No provider hard zero-overage guarantee was verified for enabled TURN. Account plan verification and acceptance of continuing relay exposure require owner action. Production was not deployed, billed settings were untouched and no production signing material was generated.

===== FINGER FIGHT PHASE 3B REPORT END =====
