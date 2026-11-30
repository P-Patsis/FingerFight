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
