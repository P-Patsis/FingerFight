# Finger Fight security threat model

## Assets and trust boundaries

| Boundary | Asset and security objective |
| --- | --- |
| Camera and browser/Android WebView | Raw capture, reveal snapshots, consent, session credentials and match resume credentials. Keep camera processing local and ensure a photo crosses the boundary only after authorization. |
| Peer, signalling and TURN | Preserve seat identity, input confidentiality, message bounds and relay-only random ICE. Signalling identifies connections. An authenticated transport still carries untrusted application data. |
| Worker to D1 | Account, friendship, block, push subscription, result, quota and authoritative match records. Membership and identity are derived server-side, and state transitions and rate reservations must be consistent. |
| Platform and dependencies | Install/update signing, build inputs, public static assets, Firebase/Google/passkey integrations, npm and vendored libraries. An origin or build-chain compromise can bypass client protections. |
| Operations | Retention, logs, spending, credentials, backups, moderation and emergency control. Keep private images, raw credentials and unnecessary identifying data out of logs. |

## Actors and consequences

| Actor or capability | Consequence | Control and residual risk |
| --- | --- | --- |
| Malicious random opponent or WebRTC peer | Image injection, data-channel resource abuse, hidden input manipulation, identity spoofing | Synthetic-only incoming renders, paired-seat checks, parser limits and relay-only ICE. Network allocations and legacy live scoring still require validation. |
| Registered malicious friend | Friend or invite spam, coercive sharing, snapshot copying | Membership and block checks, directional opt-in, encrypted ephemeral snapshots, dispatch budgets. Consent can be revoked, and a recipient can copy displayed pixels. |
| Modified APK or browser | Fabricated hand values, cosmetics, wins and local statistics | Treat every value and field as untrusted. The staging authority validates game inputs and state. It cannot prove physical hand use. Local inventory is editable. |
| Automated bot or anonymous client | Account, matchmaking, invitation, push, TURN and database cost abuse | Network/account quotas, expiring leases, bounded request bodies and operator controls. Distributed abuse and origin traffic can still incur cost. |
| Credential thief or impersonator | Account access, photo permissions, push subscription and match manipulation | CSPRNG opaque bearer, stored hashes, origin-bound authentication, PKCE handoff, expiry and logout. An unexpired stolen bearer remains usable for its own account. |
| Compromised dependency or origin script | Access to storage, camera and runtime credentials | Pinned lockfiles, release gating and local Android assets. Browser localStorage and runtime JS remain exposed to origin compromise. |
| Data or log access | Personal information exposure | Limit collected fields, sample coarse security codes, document retention and review production log configuration in P04. |

Attackers can inspect every shipped asset, change their own client and submit arbitrary messages. No control depends on keeping the client code secret. The Worker, its deployment credentials, D1 bindings and signing infrastructure are trusted. Device compromise and coordinated match farming remain in scope as residual risks. None of the isolated test results validates production exposure.
