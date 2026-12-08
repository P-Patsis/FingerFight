# Finger Fight staging playtest

Browser and API: https://fingerfight-stage.fingerfight-ppatsis.workers.dev/

Android: `/sdcard/Download/FingerFight-0.2.77-staging.apk`, version code 88, isolated package `io.github.ppatsis.fingerfight.staging`. Look for **Finger Fight Staging**. Both clients advertise gameplay protocol 2 and snapshot protocol 2. Private stage rooms use a different PeerJS prefix. Use staging passkeys and test identities. Google sign-in and push are outside this staging configuration.

## Deployment and test switches

From the repository root, using the existing project-local Cloudflare login:

```sh
bash tools/cf.sh auth whoami
node tools/public-web.mjs --staging
npm run build:backend
node tools/deploy-staging.mjs
bash tools/android-build.sh staging
```

The deployment helper selects only `fingerfight-stage` in the existing account, creates the distinct D1 database if absent, checks the database binding against production, applies idempotent additive tables/indexes/triggers from `backend/schema.sql`, uploads the staging runtime allowlist as Workers Static Assets, and exposes the staging workers.dev endpoint. Browser and API are same-origin. Android uses `https://localhost` for WebView CORS. The staging hostname is its own passkey relying party. The existing production Worker, database, site, authentication and Android identifiers are preserved. There are no paid products or schedules in this staging deployment. The endpoint is public and intended for small adult test sessions.

Default staging config disables TURN, random queue admission, snapshots and live authority. For a supervised adult private-photo session, deploy with `node tools/deploy-staging.mjs --adult-photo-test`. Re-run without the flag immediately after testing. Keep production snapshots off. Snapshot enablement does not enable TURN. The staging deploy helper reapplies safe defaults and does not preserve operator-added bindings. Finish any special test window before redeploying.

### Relay-only test requires approval

TURN egress can become billable, including on Workers Free. The staging default is no TURN. Once the owner accepts the residual exposure for a bounded adult test window, use a dedicated staging TURN key and scoped analytics/API secrets in the staging Worker dashboard only. Set the current billing window start/end using actual account boundaries and set `TURN_ACCOUNT_ID`, `TURN_KEY_ID`, `TURN_API_TOKEN`, and `TURN_USAGE_API_TOKEN`. Configure the minute monitor before enabling `TURN_RELAY_ENABLED`, verify its analytics, and switch `DISABLE_RANDOM_MATCHMAKING` off only for the window. Use a small staging credential/slot cap for the physical test instead of the modeled cohort cap. Check account usage before and after. Turn random off and stop new relay issuance after testing, then monitor existing allocations until expiry. The existing revoke capability and bounded TTL still apply. See [FREE_TIER_OPERATIONS.md](FREE_TIER_OPERATIONS.md).

## Device matrix

1. Install the staging APK on two Android devices. Open the staging URL as a top-level page on the laptop in desktop Chrome or Firefox and on iPhone in Safari. Use distinct staging profiles. Allow camera only when testing gameplay. Confirm CPU works, then try a denied permission and grant it again. On iPhone, keep the game in the foreground and test a return from a brief background or lock separately.
2. On Android host, create a private room and send its code. On the other Android device choose Join and accept on the host. Repeat Android versus desktop and Android versus iPhone Safari in both host directions. Use room codes as the fallback if a supported deep link does not open. Test same Wi-Fi and separate networks. Direct play is subject to NAT and school firewall restrictions.
3. Confirm the lobby names, game start, visible local camera, missing-hand input, Lightning, round progression, results and rematch. During a non-final round, interrupt one device’s network for a few seconds, restore it, and record the outcome. Test foreground return on each platform. Use a separate round or rematch when testing camera permission revocation.
4. In a staging-only adult photo window, register two passkeys, exchange friend codes and accept the friend request. Use a tracked invite from a private lobby. With a printed colour card in frame, enable Share on one side and Receive on the other. The non-local image should appear only on revealed rounds, with the correct direction. Turn either side off and check the next reveal, history and rematch. Repeat with one setting off, a code-only stranger, and after disconnect. Close the test window.
5. During an approved relay window, use random matchmaking and confirm diagnostics report `selected-transport` as relay. Equip Chameleon or Ghost and place a distinctive synthetic card behind the hand. Neither side should see the other's camera or card. Shut off relay admission and confirm random reports unavailability without attempting a direct opponent connection.
6. In a tracked staging match, report the peer from the match menu or results. Verify the staging D1 `match_reports` record, repeat and check that no duplicate is created. Block the peer and verify invitations fail. In the staging-only operator dashboard or CLI, suspend a synthetic account, verify protected online requests fail and CPU is still available, then reverse the restriction. Confirm guest and passkey profile deletion separately with accounts created for deletion. Never run these mutations on production D1.
7. Select **Copy diagnostics** in the match menu, on results, or under Profile → App settings → About. The export contains app/protocol markers and bounded lifecycle events. Paste or attach it with device/browser versions, test pairing and observed time. If clipboard access fails, the app offers a JSON download. Avoid including names, account codes or photographs in the accompanying notes.

[Announcer auditions](https://fingerfight-stage.fingerfight-ppatsis.workers.dev/announcer-preview/) run separately from gameplay.
