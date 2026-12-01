# P03 security findings and endpoint inventory

| ID | Severity | Finding and impact | Evidence | Remediation and status |
| --- | --- | --- | --- | --- |
| FF-P03-01 | HIGH | Peers can influence regular hidden inputs, live scoring and recovery. Legacy confirmed transcripts can be jointly fabricated. | js/main.js receiveRoundInput, tryResolve, applySync. backend/confirmed-results.mjs confirmedResult. | Opt-in Worker/D1 authority with immutable commits, revisions, timeouts and atomic results. Shipped live clients still use the legacy path. OPEN for production. |
| FF-P03-02 | HIGH | PeerJS parsed unbounded BinaryPack container sizes and accumulated chunks before application checks. | vendor/peerjs.min.js binary unpacker and eX data handler, line 1. | Bound raw frames, arrays, maps and assembly. Reject malformed packets and close the channel. Native sustained malformed traffic and signalling remain OPEN. |
| FF-P03-03 | HIGH | A release could enable the hand simulator with a URL parameter. | js/main.js:74, js/dev-tools.js, tools/android-web.mjs and tools/public-web.mjs. | Release asset exports disable developer entry points. Local debug deliberately retains them. The old public deployment remains OPEN. |
| FF-P03-04 | MEDIUM | Bearers and resume tokens are readable by code executing on the same origin. Account switching could reuse a saved room. | js/service.js:5 and js/main.js loadSession. | Bind new persisted private resumes to local account identity. Use HttpOnly Secure SameSite cookies plus CSRF design on first-party web, and evaluate Android Keystore-backed encrypted storage with a narrow bridge. Current credentials and old ownerless checkpoints remain OPEN. |
| FF-P03-05 | HIGH | Distributed bots and up-front rate-limit writes can drive costs. TURN lease credits are credentials, not a peer-destination ACL. | backend/worker.mjs rate and rtc/config, backend/turn-budget.mjs. | Emergency flags, layered limits, bounded cleanup and TURN admission/revocation. Provider WAF, session ceilings, billing and distributed-load validation remain OPEN. |
| FF-P03-06 | HIGH | Public legacy private photos lack the verified-friend protocol. A cooperating authorized recipient can copy images. | js/match-privacy.js and backend/worker.mjs photo permission route. | Default-off switch, authenticated direction/round scopes and negative AEAD fixtures. Public rollout and device validation remain OPEN. |
| FF-P03-07 | MEDIUM | Shipped clients hold cosmetics and practice statistics locally. Modified peers may invent plausible finger inputs and collude on results. | js/cosmetics.js, js/main.js inventory and confirmed results. | Staging authoritative validation prevents setting health or winners directly. Server-owned inventory and provenance work remain OPEN. Avoid automatic gesture-based bans. |
| FF-P03-08 | HIGH | Registry audit flagged build dependencies cross-spawn 7.0.6 (registry critical) and glob 14.0.3 (moderate). Impact is on toolchain invocations with relevant inputs. | package-lock.json, npm audit and the two linked advisories in PHASE_3_REPORT.md. | Updated within the installed dependency ranges to 7.1.2 and 14.0.7. Registry audit passes. Vendored code and third-party runtime assets are outside npm audit. |
| FF-P03-09 | MEDIUM | Random ICE is relay-only in the candidate. Private direct ICE can expose candidate addresses. | js/net.js:37 and js/main.js makeLink. | Keep existing default. Relay-only private would mask direct addresses at the expense of dependency on relay capacity, latency and cost. No private default change. |
| FF-P03-10 | MEDIUM | Snapshot-derived keys are bidirectional and current AES-GCM IVs are random 96-bit values. | js/match-privacy.js receive and reveal. | Random IVs, short leases and small event counts limit collision risk. Directional HKDF separation and broader nonce/key ceremony tests remain OPEN. |

## Worker endpoint inventory

JSON mutation requests are capped at 20,000 bytes. Authenticated endpoints also have a user quota of 100/minute. An IP bucket precedes most API routes. Play routes have the higher shared-network allowance. Prepared statements bind player-supplied data. The schematized fields below are a route inventory. Several legacy handlers accept and ignore extra fields. Route groups share the same boundary.

| Method and path | Identity, input and route limit | Data access, output and abuse controls |
| --- | --- | --- |
| OPTIONS all | Configured Origin | CORS methods and headers, no D1 |
| GET /join, /join.js, /auth/google, /auth/google.js, /.well-known/assetlinks.json | Public static routes | Static metadata, origin/script restrictions |
| /health | Public health | Constant response, no D1 |
| POST /players/session, /auth/guest | Optional name. Network 120/h and 5/h respectively | Create guest and token. Emergency switch, expiry cleanup. |
| POST /auth/login/options, /auth/login/verify | Challenge request or ID and assertion. Options 20 per 5 minutes/network | Challenge and passkey counter, new bearer. Verification uses configured RP, origin and user verification. |
| POST /auth/register/options, /auth/register/verify | Own guest bearer. Challenge request or ID and attestation | Consumes challenge, upgrades account and revokes prior sessions. Creation switch. |
| POST /auth/native/start, /auth/native/options, /auth/native/verify, /auth/native/exchange | Start requires own bearer and action/PKCE challenge, 5 per 5 minutes/account. Other actions require short-lived handoff, assertion or grant/verifier, 30 per 5 minutes/network | Handoff and challenge tables. Exchange is single use, registration can be disabled. |
| GET /auth/methods, POST /auth/google/start, /auth/google/options, /auth/google/verify, /auth/google/exchange | Methods and start use own bearer. Start takes action, platform and challenge. Other steps use handoff, credential or code/verifier. Public steps 40 per 5 minutes/network | Google identity and handoff, nonce/audience/issuer and fresh reauthentication for linking. New Google account upgrade respects creation switch. |
| POST /auth/logout | Own bearer | Deletes own session and matching handoffs. |
| GET, PATCH, DELETE /me | Own bearer. Update name only, deletion requires confirmation and fresh registered auth | Own public profile fields, update or delete own data only. |
| POST /contacts/card, /friends/from-match | Own bearer. Room-bound card or authorized match reference. Card 60/h, friend mutation 20/h | Short-lived room proof, friendship and block checks. |
| GET, POST /friends, PATCH, DELETE /friends/:id | Own bearer. Friend code or accept flag. Create 20/h | Rows limited to current participant. Pending recipient accepts, either participant can remove. |
| GET, POST /blocks, DELETE /blocks/:id | Own bearer. Target UUID | Own block entries. Block cancels related interactions and pending invites. |
| GET, POST /invites, PATCH, DELETE /invites/:id | Own bearer. Friend target, room code and optional match ID. Sender 20/h | Active friend, recipient accept, sender cancel, bounded expiry and push outbox. |
| POST /reports | Own bearer. Target, reason, bounded detail and optional match | Moderation records, reporter quota. No public read endpoint. |
| GET /notifications/config, /notifications/devices | Own bearer | Provider capabilities and current session device IDs. |
| POST /notifications/subscribe, /notifications/unsubscribe, /notifications/revoke | Own bearer for subscribe/unsubscribe, device capability for revoke. Mutation 30/h per account or revoke network | Provider allowlist, session-scoped device changes, hashed revoke capability. |
| POST /queue/{join,ready,poll,ack,cancel} | Own bearer, client UUID and match ID on acknowledgement | One ticket per account, seat checks and short leases. Queue switch leaves cancellation available. |
| POST /rtc/config | Own bearer and empty object, 12/h | Managed lease with analytics budget, issuance and slot caps. Provider credentials remain server-side. |
| POST /matches | Own bearer, accepted opponent and normalized settings, 30/h | Creates pending tracked match. |
| GET /matches/:id | Own participant bearer and block check | Match, roles, health and legacy turn markers. |
| POST /matches/:id/{accept,turn,cancel,result,concede} | Participant. Guest accepts pending private seat. Turn takes commitment or value/nonce. Result takes bounded transcript. Concede uses authenticated side. | Legacy match, turn and transcript writes. P03 blocks these mutations for authoritative matches. Legacy results can be disabled. |
| POST /matches/:id/photo-permissions | Registered participant, accepted friendship, live private, snapshot protocol 1, keys, revision and preferences, 90/min | Stores short-lived permission metadata. Default-off global switch, no media bodies in D1. |
| GET, POST /matches/:id/live | Participant, staging switch. POST requires protocol 1 and explicit action schema, 80/min | Revisioned readiness/commit/reveal snapshot. No private input or digest exposure before completion. |
| GET, POST /async-matches, POST /async-matches/room, POST /async-matches/redeem | Own bearer. Friend target/settings or expiring room code, operation quotas | Bounded list, room claim and friend/block rules. Server manages turns. |
| GET, POST /async-matches/:id | Participant bearer. Revision plus accept or finger count | Turn actor, deadline and atomic score updates. |
| POST /async-matches/:id/{checkpoint,continue} | Participant and accepted friendship. Peer transcript or continuation request | Reconciles legacy checkpoints only. Authority-backed match IDs are refused. |
| GET /leaderboard | Own bearer | Results aggregated for current account and accepted friends, bounded rows. |

Production WAF and operator secrets were outside this local audit. Session cookies and Keystore storage were evaluated as design options. Browser cookies would need a first-party hosting topology and CSRF/origin validation. Keystore backing protects at-rest keys and still leaves a compromised active WebView in scope.

## P03B update

- FF-P03-01: Peer timing and scoring are accepted casual-game trade-offs. Compatible peers now commit to the value before opening it, and ambiguous disconnections produce no automatic win. Legacy peers use the prior wire behaviour. Conflicting terminal peer state is marked unconfirmed. The authority remains available for isolated historical experimentation with its flag off.
- FF-P03-05: Relay admission is match-bound and budget-reserved with a 700 GB default cutoff. The provider bills above the shared allowance. Analytics, TTL, revocation, request quotas and reservations do not provide an enforceable account-wide bandwidth cap. Keep TURN off for an uncompromised zero-overage policy.
- FF-P03-10: Snapshot protocol 2 uses separate HKDF-derived AES-GCM keys for each sending direction. Production remains disabled. Native camera and mixed-version verification remain open.
- Match reports now derive the subject from a tracked match. Operator actions use a separate secret and leave an audit record. Blocking and sanctions protect future authenticated actions. Existing peer connections and replacement guest accounts require further P05 review.
