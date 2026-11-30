# Multiplayer: Android and website

## What currently ships

The 0.2.0 update enables optional accounts and accepted friends on web/Android, friend invitations and server-recomputed, mutually confirmed match rankings. Notifications remain optional per device; browser Web Push is configured and Android FCM awaits owner configuration. See PUSH_SETUP.md. Guest matchmaking remains independent.

Android runs its bundled copy of the game in Capacitor, at `https://localhost`. It does not open or send gameplay to the GitHub website. Website players load that same game from GitHub Pages. Both use PeerJS's public `0.peerjs.com` service to introduce peers, then exchange encrypted WebRTC data-channel messages.

Private matches use a long random room code and allow direct connections, with TURN as a fallback. Random matches enforce TURN-only connections to hide the opponent's IP; updated clients receive temporary Cloudflare TURN credentials from the authenticated API. Provider secrets stay on the Worker. Old ExpressTURN credentials remain only for legacy clients until migration is accepted. Relay/network availability still affects whether a match connects.

APK 0.1.9 and the updated website share Cloudflare Worker/D1 guest matchmaking. The previous eight-slot random matcher is no longer used by updated clients. Old APKs do not randomly find new-queue players. Computer practice remains entirely local. New physical crossplay acceptance is still required; successful relay protocol and API tests are separate evidence.

## Ready controls and background deadlines (0.1.7)

Both P2P players press Ready after camera preparation. Editing cosmetics/view/rules cancels readiness; rematches return to the lobby. Computer matches keep their Start fight button. The in-game menu offers resume/forfeit without pausing the round.

Round timing uses absolute deadlines. Backgrounding locks the current hand before camera release; foregrounding catches up overdue callbacks. Validated phase/advance messages let the active peer drive progress when browser timers throttle. An unanswered round ends after a bounded 20-second wait. If both operating systems suspend the apps, no browser code executes until one resumes. Test Wi-Fi/mobile data, tab changes and native backgrounding on real devices; automated tests do not prove OS timing behavior.

## Shared server queue — enabled pilot

`backend/matchmaking.mjs` and `js/matchmaking.js` add one common queue for updated Android and website clients:

1. Get or reuse a guest session; an account is optional.
2. Obtain relay configuration from the authenticated API. Managed TURN credentials are short-lived; the provider API token stays on the Worker.
3. Request a unique opaque PeerJS ID, register it, then mark the ticket ready. Unregistered peers cannot be assigned.
4. Atomically claim two ready players in a D1 transaction. There is no fixed eight-slot limit. Account blocks are checked in both directions; each player has one ticket.
5. Both clients install the assigned peer identity and pairing secret before acknowledging. Only after both acknowledge does the guest dial the host.
6. Exchange existing validated game messages over WebRTC. Random matches still reject camera photos. The API receives identity/connection metadata, not camera frames.
7. Renew the connection lease every 20 seconds; cancel/reload/expired leases release the assignment. A late cancellation cannot remove a newer search. Existing peer reconnect secrets and grace periods still protect the seat. Relay refresh updates ICE configuration and coordinates a host-offered ICE restart over the existing authenticated data channel. Private rooms use the same managed relay as a fallback.

Waiting clients poll every two seconds and stop after two minutes. Initial assignment expires after 60 seconds, connected assignment after 120 seconds without renewal, and a waiting ticket after 90 seconds without polling. Cleanup runs on queue admission/readiness and through the scheduled handler. Limits remain finite: D1/Worker quotas, rate limits, signaling and relay capacity apply. The local concurrency test covers 40 clients/20 distinct pairs, not production load capacity.

A configured backend failure reports an error instead of mixing server-queue players into legacy slots. The common `API_URL` is now enabled. Old APKs will **not** randomly find new-queue clients: install the updated APK on both phones. The website updates via its service worker; Android needs a new APK/Play update.

## Enabled deployment and remaining checks

Worker fingerfight-api and D1 fingerfight-prod are deployed through the approved project-local CLI login. Both runtime secrets are validated. HTTPS/CORS/auth, real pairing/ack/cancel and bidirectional UDP/TLS relay smoke checks pass. Website deployment and APK package/signature/source/delivery checks pass. See backend/README.md and MULTIPLAYER_SETUP.md for the 800 GB usage guard, 1,000 period issuances, 20 requested-lifetime reservations, rate limits and explicit accounting dates. These are protective pilot limits, not unlimited production capacity or a guaranteed invoice ceiling.

Next acceptance: updated APK versus refreshed browser/second updated APK, Wi-Fi versus mobile data, including a match over ten minutes, background/reconnect, cancellation and rematch. Old ExpressTURN retirement follows successful acceptance. No support case or further owner token setup is required.

Queue allocation alone does not credit wins. The game still resolves peer hand messages locally, then both participants submit a compact terminal round transcript. The server recomputes it and credits a match only when both agree; a participant may also explicitly concede its own loss. Rankings are friend-scoped and are labelled confirmed, not camera-verified or cheat-proof. Completed scored queue matches close their lease without a disconnect warning. Native account sign-in uses a hosted browser ceremony and one-use PKCE grant; permanent bearer tokens never enter the deep link. Registered accounts can be deleted after recent authentication; unregistered device profiles can be deleted directly.

## Verification

Automated tests use the real Worker handlers and SQLite transactions with fake PeerJS transport. They cover 40 simultaneous entrants, native/website CORS origins, both controller seating orders, secret/peer checks, server relay configuration, two-ack activation, cancellation during registration, ticket ownership, blocks, expiry, lease renewal and orphan cleanup. This validates the application protocol, not real ICE/TURN connectivity or device camera/FPS.

As of 0.2.5, friends and invitations work with a saved device profile; sign-in is optional recovery/sync. Add an opponent in the lobby, game menu or results, then explicitly accept the friend request. Invite accepted friends directly into the existing private lobby. Guest sessions renew near expiry when used; storage loss without a linked recovery identity loses access to that device profile. Google sign-in remains gated on owner public OAuth setup; legacy passkeys remain optional.

## 0.2.53 stability playtest

### Failure analysis

| Symptom | Reproduced or identified path | Change in this build |
|---|---|---|
| Track lost, round stays locked | The timer changed the phase to waiting before camera snapshot and cleanup. An exception at that point could bypass both input transmission and the watchdog. The emergency no-hand message also lacked required landmark and aspect fields and was rejected by the receiver. | Arm the watchdog first. A failed snapshot becomes a protocol-valid missed input. Photo composition can fail independently. |
| Both previews wait indefinitely | Each input was sent once. Reconnect could clear the unresolved round, while delayed input had no round ticket. An unset peer input was required before scoring could proceed. | Compatible peers ticket, deduplicate, acknowledge, and retry the immutable lock. The finish path is scheduled before drawing the reveal. |
| Temporary network interruption cancels the round | The old reconnect path invalidated the timer, released the camera, and rewound an unresolved round even when a client had already locked. | After a countdown starts, compatible peers keep the existing deadline and local locks. On reconnect they replay unacknowledged locks. Private and random transport recovery use a 60-second grace period. |
| Host or guest reload cancels the fight | The saved private room previously held seat and signalling credentials only. Re-entering an occupied room had no live state and used the legacy abort handshake. | Save matching-round state, health, and locked inputs without photographs, and restore a recent compatible private checkpoint. A reload before the local lock retains the old deadline and counts that interrupted input as missed. |
| Opponent appears as default fighter | The live renderer read in-memory lobby appearance. The start message carried no host appearance and the saved room discarded the remote look. | Carry the host look with match start and retain the validated opponent configuration in the private room checkpoint. |
| `music.setArena is not a function` | The lobby music builder shadowed the audio controller with the picker DOM element on the guest preview path. | Rename the DOM reference and isolate arena-track failures from game transitions. |

### Rules and diagnostics

- A processed hand needs two agreeing samples from the current round, no more than 800 ms old, on compatible live peers. Zero is valid when the current minimum permits it. A snapshot failure or an expired sample sends a missed input with an empty photo and no landmarks. A retained pose can outlive tracking briefly but does not produce a photo when the current frame has no hand.
- A missed guess or missed defensive selection deals no damage under the deployed scoring rules. Two misses resolve as a no-damage round. Three consecutive misses by only one player cause an idle forfeit in standard compatible live matches. A private room explicitly configured to continue by turns keeps its existing idle grace. The other player's input cannot turn a missed defensive selection into a guess of zero.
- In a later round, a compatible player's unavailable camera can enter explicit missed-input mode after a bounded retry period. An interruption during an active countdown gets one camera recovery attempt while the existing deadline continues. Cold readiness failures still return to the lobby with a retry message.
- A round lacking confirmation after 60 seconds ends explicitly. Private rooms retain the seat where available. The old turn-based continuation flow is still available when enabled. Reload does not renew the original locked input's watchdog.
- In a development session opened with `?dev=1`, **Copy diagnostics** in the match menu exports a bounded ring of timestamped events. The export includes opaque diagnostic session and round identifiers, local phase, and input, transport and subsystem events. It contains no authentication tokens, private room codes, camera pixels or names.

### Remaining release blockers

The live score path still uses PeerJS between phones. The deployed Worker authenticates players, pairs them, issues TURN credentials and confirms terminal transcripts. It has no authoritative live clock, lock ledger or presence snapshot for these games. The new local checkpoint can restore the same compatible private round, but it cannot reliably reconcile divergent checkpoints or restore every reload phase, random match reload, or simultaneous restart. Camera readiness and terminal abandonment can still diverge under a persistent network partition. A single missed defensive selection still follows deployed no-damage scoring.

For durable coordination, the next protocol revision needs a server-owned match and player-seat binding for both private and queued games, plus round phase/deadline, lock and result rows with revision-checked writes. Clients should submit immutable per-player input IDs, receive state snapshots on reconnect, and treat animations and peer photos as presentation. Resolve expired rounds and abandonment in server-side transactions, with WebRTC retained for permitted photos. Ship the migration, capability negotiation and deployed-worker tests before switching the APK to those routes. This build introduces no Worker route or migration dependency.

Known coverage limits include live ICE/TURN reconnection on Android, system sleep, simultaneous reload, divergent snapshots, one-off missed-defense scoring, and delayed or failed cosmetic asset fetches. The fault harness uses the real host controller with a scripted opponent and injected PeerJS events. It is not a two-phone or two-independent-client test.

### Verification

The controller harness completed 100 randomized matches and 30 fault-injected matches across 1,172 rounds. The injected cases exercised missing hands, dropped acknowledgements, duplicate and stale input, latency, and token-based reconnection after input lock. Separate tests covered the grace-period expiry, reopening the host with a locked input and the guest appearance intact, and the difference between a retained fresh fist and an expired or out-of-range sample. The signed Android debug APK was checked against the current staged web assets. Physical Android playtesting remains open.

## 0.2.54 recovery settings

- Live peer recovery and the round confirmation watchdog use a five-minute limit. Private match checkpoints are eligible for restoration for five minutes. The reconnect badge counts down from the transport's actual deadline. The match menu's **Check connection / Reconnect** action checks the existing link and prompts an eligible redial without reloading, clearing locked input, or restarting the grace period.
- Compatible peers warn after four consecutive misses and forfeit a single idle player on the fifth. Seeing a hand resets the streak. Two idle players still do not forfeit each other. Mixed-version matches retain the three-miss rule so both peers score identically. The explicit private continue-by-turn exemption still applies.
- Most completed results continue to use the deployed transcript format. A result that continued past a legacy three-miss forfeit needs the five-miss transcript capability in this commit's Worker. That Worker change requires deployment, with no schema migration. Until deployed, those results can finish locally but online confirmation can fail.
- Asynchronous turns are stored by the service and use a separate seven-day deadline and revision check. Reopening the match fetches the committed turn and rejects stale submissions. An unsubmitted choice is local. Real Android crash/reopen testing and authority for live matches remain open.

## 0.2.56 live playtest wire fix

PeerJS BinaryPack decodes properties with undefined values as null. In the live match, the Android guest rejected the Playtest host's locked input because its optional pose fields arrived as null. The host retried the original lock but did not get an acknowledgement. The receiver now accepts null for absent pose fields while still validating arrays, and the sender leaves those fields out when no pose data is available.

A separate test-host interoperability problem sent ICE candidates before the SDP answer. A browser rejected them with `InvalidStateError: No remoteDescription`. The test host switched to native WebRTC bindings and ordered outgoing signalling. The existing Android client then joined the room. This was a change to the test host, independent of the app's wire fix.

In the observed Android match, resending the same locked input with absent fields omitted advanced the existing fight without a reset. The host trace recorded actual transport interruptions and restorations in rounds 1 and 5. Round 6 resolved and the five-miss rule awarded the Android player the win. The simulated hand belonged to the test host. Radio handoff and device sleep were outside this run.

The live rematch exposed a separate camera-start acknowledgement timeout in round 4. The host now schedules at least 900 ms ahead, allows more processing margin on high-latency links, and retries the same schedule once if the guest has not acknowledged it. An updated guest acknowledges an identical retry without changing its deadline. The original camera readiness timeout still bounds preparation.
