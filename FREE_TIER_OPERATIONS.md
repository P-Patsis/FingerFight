# Finger Fight zero-recurring-cost operations

Target £0/month. The actual Cloudflare, Firebase and hosting subscriptions were not accessed during P03B. No deployment or billing changes were made. Verify the account tier before authorizing online rollout.

## Verify and monitor

1. In the Cloudflare dashboard, select the account that owns the Worker. Open **Billing > Subscriptions** and **Billing > Invoices**. Check that Workers/D1 are on Free and that no paid products or automatic overages are enabled. Ask the owner to resolve unexpected subscriptions before rollout.
2. Open **Workers & Pages > Overview** and select the Worker’s **Metrics** view. Check requests, CPU, subrequests and 429/503 errors. Free Workers allows 100,000 requests/day, with rejection after exhaustion. Select the database under **Storage & databases > D1** and open its analytics. Compare rows read, rows written and storage against 5 million reads/day, 100,000 writes/day and 5 GB total on Free. Watch indexes and fixed rate-limit writes. Check the reset at midnight UTC.
3. In **Realtime > TURN**, inspect every key and the account-wide **Realtime** usage. Check monthly outbound traffic alongside SFU usage. Also inspect **Billing > Usage** for the combined Realtime line item. Set an owner alert or scheduled operations check at 500 GB and 600 GB. Treat delayed analytics and unrecognised keys as reasons to pause. The published 1,000 GB allowance is shared and the published overage is US$0.05/GB. Neither an alert nor a Worker flag is a provider billing cap.
4. Control Worker admission through **Workers & Pages > Finger Fight Worker > Settings > Variables and Secrets** after approval to deploy the code. Keep `TURN_RELAY_ENABLED`, `PHOTO_SHARING_ENABLED` and `LIVE_AUTHORITY_ENABLED` unset or set to `false` for zero-risk launch defaults. `DISABLE_RANDOM_MATCHMAKING=true` closes queue admission. `DISABLE_ACCOUNT_CREATION=true` pauses onboarding. `DISABLED_API_ROUTES` takes comma-separated exact entries such as `POST /rtc/config`. These are Worker controls and have no effect before the candidate Worker is deployed. Worker requests can still consume quota after an app switch is used.
5. For any explicitly approved relay trial, set UTC billing-window dates `TURN_BUDGET_START` and `TURN_BUDGET_END` as YYYY-MM-DD with an exclusive end. Default thresholds are `TURN_WARN_BYTES=500000000000`, `TURN_ELEVATED_BYTES=600000000000` and `TURN_BUDGET_BYTES=700000000000`. Set `TURN_MAX_ACTIVE_CREDENTIALS`, `TURN_MAX_CREDENTIALS` and `TURN_RESERVE_PER_SLOT_BYTES` based on the approved trial. Defaults are 20 active, 1,000 per window and a modeled 1 GB per overlapping slot. Review the logs for threshold events. The active/per-window caps and reserve model can pause admission far below 700 GB.
6. In **Notifications** or **Billing > Usage notifications**, create any available account usage alerts. If the account is on Workers Paid, review the Worker spending limit before rollout. It can stop Worker requests under its own charge scope and has no control over TURN, D1 or other products. Do not upgrade to use it for this launch.

## Emergency shutdown

1. Stop new relay issuance with `TURN_RELAY_ENABLED=false` and stop new random searches with `DISABLE_RANDOM_MATCHMAKING=true`. Keep photo sharing and authority disabled. Existing direct peer connections can continue even when the Worker is unreachable.
2. Keep the scheduled relay monitor and credential-revoke permission available long enough to process issued credentials. A 204 is acknowledgement of the revocation request. A 404 or error is retried within the bounded monitor path and is no proof of termination.
3. In **Realtime > TURN**, identify the affected keys and inspect the available provider revoke/delete controls. Obtain operator approval before disabling keys or related products. If ongoing traffic fails to stop, contact Cloudflare and inspect account-wide usage, including other apps and keys. Revoking a Worker API token only stops future calls using that token. Do not assume disabling the Worker terminates already established allocations.
4. Cloudflare documents that TURN credential expiry stops billing and analytics immediately and disconnects the allocation shortly afterward. Its public revoke endpoint documents credential revocation, with no verified timing guarantee for existing allocations. Check usage after the maximum allocated TTL and analytics lag. Retain the evidence. Keep billable TURN disabled if the owner requires an enforceable zero-overage guarantee.
5. Use `DISABLE_ACCOUNT_CREATION` and the exact-route switch for abusive inbound operations. These switches stop application work. Use provider rate limiting or disconnect the Worker route after explicit approval if requests themselves are exhausting quota.

## Other services

- Current production static hosting is GitHub Pages. Confirm **repository Settings > Pages** and repository usage. Published sites have a 100 GB/month soft bandwidth limit and may be throttled or unavailable. No usage-based overage path is assumed. To stop publishing, use the Pages deployment settings after approval. If moving to Cloudflare Pages Free, check account tier and the 500 builds/month limit. Static requests are free, while Pages Functions count against Workers quotas. Do not attach paid products.
- For notifications, verify the Firebase project’s plan under **Firebase Console > Usage and billing**. FCM is a no-cost product, with provider quotas and throttling. Worker and D1 operations around push still consume quotas. Coordinate provider shutdown or removal of push configuration with the owner. Push failure should not stop gameplay.
- External signalling uses PeerJS Cloud. The provider describes its public endpoint as free and recommends self-hosting for production. No operator-enforced account quota or SLA was verified. If it is unavailable, new peer connections and some reconnects fail. Established links and CPU can continue. Do not provision replacement infrastructure without approval.
- Public web may fetch model/CDN assets. Android packages the model locally. No Durable Objects, paid storage or other new infrastructure were added. Google OAuth and passkeys use the existing providers. Check account billing and OAuth quotas separately if changed.

Sources: [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/), [TURN FAQ](https://developers.cloudflare.com/realtime/turn/faq/), [TURN credential revocation](https://developers.cloudflare.com/realtime/turn/generate-credentials/), [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [Firebase pricing](https://firebase.google.com/pricing), [PeerJS Cloud](https://peerjs.com/server/getting-started).

## P04 credential-cap follow-up

The 1,000-per-window cap is application configuration (`TURN_MAX_CREDENTIALS`),
distinct from Cloudflare's 1,000-GB combined Realtime allowance. Both private
relay and random relay admissions use the same atomic D1 counter. A committed
reservation consumes one count even if the provider mint fails. The cap counts
reserved issuance attempts, rather than players, packets or completed matches.
There is also an independent 700-GB cutoff on analytics plus conservative
concurrency reservations. Either condition can close admission.

The ten-minute credential is cached by account and match scope in the app
until one minute before expiry. Retry or reconnect on the same live peer
usually reuses the ICE configuration. In-room rematches can reuse credentials
while scope and validity are unchanged. A new admitted match ID, expired
credentials or app restart can require new issuance. A rematch does not
inherently require renewal. Extending TTL or relaxing renewal can increase the
amount of unauthorised usage a credential permits. No cap or TTL was changed.

In **Billing → Subscriptions**, confirm the account plan and any active paid
Realtime or Workers subscriptions. In **Realtime → TURN**, inspect issued keys,
per-key metrics, and the connected account's usage. Compare combined SFU and
TURN egress with **Billing → Usage** and **Billing → Invoices**. Under the
Worker's **Settings → Variables and Secrets**, confirm the deployed values of
`TURN_RELAY_ENABLED`, `TURN_MAX_CREDENTIALS`, and `TURN_BUDGET_BYTES` without
copying any secret. Confirm the actual supported usage notifications and any
product-specific hard controls in Billing. An alert, a staging Worker cap, or
a Workers spending limit is no guarantee against Realtime overage. Keep Realtime
issuance disabled pending the approved account review if zero billable usage is
required. [Cloudflare Realtime TURN FAQ](https://developers.cloudflare.com/realtime/turn/faq/)

## Staging closure

Owner dashboard confirmed Workers Free, Realtime active with 1,000 GB included
and zero displayed billable usage at inspection, a registered payment method,
and no exposed hard Realtime spending limit. Staging sets
`TURN_MAX_CREDENTIALS=160000` and retains the 700 GB admission ceiling, 20
active credential slots, per-account safeguards and fail-closed analytics.
Staging deploys with issuance and random matchmaking off. This change neither
modifies the production cap nor permits stage relay charges. An approved relay
test should use a much lower temporary issue/slot cap, separate key and a live
minute monitor. Analytics in the current implementation read TURN usage
account-wide; separately watch shared SFU consumption in billing because it
draws from the same allowance.
