# Finger Fight: decisions

## 2026-11-18 — Device friends first; optional recovery identity

- A saved authenticated device session is sufficient for friends, accepted-friend invitations, notification opt-in and friend rankings. Renew near-expiry sessions on use; an optional account recovers identity after storage loss or on another device. Do not require a passkey before the normal private-code flow. Clearing app data without linking a recovery identity can lose access to that device's friends.
- Expose one contextual Add/Accept friend action across lobby, game menu and results. Private opponents exchange bounded, expiring room-bound opaque contact cards; random opponents are resolved through server match membership. Never send account bearer tokens over the gameplay channel. Friend approval remains explicit and blocks apply in both directions. Reuse the current private room when inviting from its picker.
- Keep the owner-supplied Google Web client ID as a public deployment binding in repository metadata; no OAuth client secret is needed for the verified ID-token flow. Availability comes from the backend, so enabling the configured client does not require a new APK. Google-side JavaScript-origin authorization remains an owner admin setting.
- Google sign-in uses the official GSI browser UI on the API origin and fixed Google JWKS verification, with an initiating nonce and one-use PKCE return grant. Store the Google subject only, not email or profile photo. Upgrade a new guest in place; do not silently merge an existing account with a different guest. Explicit Google linking needs recent authentication and unique subject/profile mapping. Preserve the legacy passkey RP origin for existing credentials. Keep Google hidden until public OAuth configuration is complete.
- Revoke the old device notification opt-in when switching identities; silently refresh it after an in-place account upgrade. Never carry notification permission intent to a different profile.
- Keep app and optional browser-popup state separate per tab, validate both popup origin and source, cancel pending sign-in when explicitly leaving or starting a match, and revoke any late exchanged app session. Keep the hosted Google popup's opener available for the strict postMessage return; frame-ancestors blocks embedding. No ID token or app bearer in redirect URLs.

## 2026-11-18 — Keep native startup artwork aligned with the launcher

- On API 31+, clear the hardcoded splash icon so Android resolves the launched activity/alias icon; provide app-name branding through the system branding-image attribute. Use a composed puppet/name mark on older supported Android versions and preserve the post-splash app theme. Prefer native version-qualified resources over a second splash activity, JS loading blocker or artificial delay.
- Keep the startup wordmark original and code-generated, and guard the theme parent chains in tests so a launcher artwork update cannot silently leave the old splash reference behind.

## 2026-11-18 — Local native launcher icon rotation

- Use a finite, packaged set of activity-alias icons from actual puppet rig geometry, not a fake web favicon timer. Keep alias names stable across upgrades. Target an hourly battery-managed JobScheduler cycle, accepting OS/launcher delays; defer while visible and catch up after leaving. Keep the real activity/deep links enabled and preserve one launcher entry during switching. No WorkManager dependency, exact alarms, new network traffic or per-frame work.
- Route supported-APK push taps directly to a stable activity action, independently of the current alias. Gate the FCM click_action on a strictly validated per-device capability so older APK notifications remain compatible. Refresh existing opt-ins silently after native readiness; never prompt on startup.

## 2026-11-18 — Preserve browser receiver semantics in transport tests

- Bind the API transport to the browser global, including injected transports. Native browser functions must not inherit the Service instance as their receiver. Exercise the actual Service request path in queue/controller integration tests; mock only fetch/server I/O and enforce browser-compatible receiver semantics, rather than replacing the method under test.
- Give Account & friends an opaque app-theme background so arena colours cannot determine text contrast. Keep the existing layout and scope native dark form-control styling to that screen.

## 2026-11-16 — Optional identity and invite notifications across web and Android

- Keep guest play independent. Use existing passkeys on the website. On Android use a browser-hosted passkey ceremony and a five-minute initiating handoff; return a one-minute, one-use PKCE-bound grant through a fixed deep link. Keep bearer tokens out of URLs and persist the resulting app session locally. No unimplemented native Credential Manager/Digital Asset Links dependency is required for this browser flow.
- Friend rankings count server-recomputed terminal transcripts only after both authenticated participants agree; explicit authenticated concession can record its own loss. Keep gameplay timing/P2P hand rendering independent of result submission. Never upload old local win totals or label these camera-verified/cheat-proof scores.
- Push is optional per device/account: no permission prompt on app launch, accepted-friend invitations only, no room code or account credential in a push, user taps Join separately. Web Push uses the WebCrypto-compatible RFC 8291/8292 library on Workers. Android uses the official Capacitor FCM plugin; disable default auto-init and analytics collection, and gate availability on both app and server configuration. FCM requires owner Firebase configuration; do not fake native delivery or replace it with periodic foreground polling.
- Bound outbox work to four device deliveries per dispatch and recheck expiry/friendship/blocks. Avoid arbitrary outbound URLs and redirects. Revoke per-device delivery on logout/delete; use a device-scoped HMAC revoke secret for pending opt-out after sign-out instead of storing an old account token.

## 2026-11-16 — Use documented billing semantics for guarded pilot; withdraw premature escalation

- Treat post-expiry connection acceptance as an enforcement observation, not proof of billable overshoot. Provider documentation explicitly separates billing/analytics cessation from delayed disconnect. Requiring immediate connection rejection as a prerequisite for any pilot was too strong. No owner support case is required to proceed. Preserve evidence and uncertainty; no independent billing-stop, instant-revocation or guaranteed-zero-charge claim.
- Enable the authorised pilot using verified admission/usage guards and server-issued credentials. The 800 GB headroom and quotas remain protective rather than a provider invoice ceiling. Publish common website/APK queue together, require real-device acceptance including a game exceeding ten minutes, and keep legacy credential retirement separate so old clients are not silently broken.

## 2026-11-16 — Renew active ICE and bound pilot credential bursts

- Full gathered SDP for ICE renewal travels over the existing authenticated data channel. Only host creates offers; guest can request renewal. Correlate answers, cap SDP size, roll back failed offers and ignore departed connections. Do not depend on PeerJS private methods or its initial trickle-candidate handler, which can be disabled after ICE completion. Preserve relay-only transport policy.
- Atomically reserve at most 20 unexpired credentials plus the existing period quota; each reservation can yield one distinct provider username only. Retain capacity through credential TTL plus mint-time margin even when revocation returns 204. Failed mints conservatively retain their reservation. This limits bursts without treating an acknowledgement as traffic shutdown.

## 2026-11-16 — Require evidence for relay shutdown; retain a conservative pilot

- Mint ten-minute credentials, refresh before expiry and retain the 1,000-issuance pilot quota and 800 GB account-wide TURN high-water cutoff. Unknown usage and invalid/expired accounting periods fail closed. Never automatically infer a renewed billing allowance.
- Provider HTTP 204 is acknowledgement, not proof that traffic or new allocations have stopped. A controlled fresh allocation still succeeded 30 seconds afterward. Keep migration unpublished and relay disabled pending provider diagnosis/expiry and long-session acceptance. Retain only the documented revocation endpoint; 404 remains pending, not marked successful.
- Workers Free remains selected. Shared Realtime free usage and analytics delay prevent a guaranteed-zero-charge claim. Do not enable unrelated SFU/MoQ services, paid Workers upgrades or unverified social functionality for this rollout.

## 2026-11-13 — Deploy through a project-local, scoped CLI login

- Custom Codex UI did not display connected-app consent; after explicit user approval, use Cloudflare's browser/device CLI login rather than requesting a token in chat. Pin CLI 1.0.0-beta.31 in .git/cloudflare-cli, isolate XDG state in .git, disable telemetry and keep credentials untracked/private. Do not change HOME, global packages or shell configuration.
- Request only account/profile read/background access, Worker script write, D1 write, account analytics read and Calls read. Keep billing/DNS/token-provisioning permissions excluded. User enters permanent TURN/runtime analytics tokens directly into Cloudflare Worker secrets; do not reuse the expiring CLI OAuth credential as a runtime secret.
- Provision dedicated fingerfight-prod/fingerfight-api resources. Use the CLI for supported resource commands and official multipart REST upload for the prepared module bundle; preserve existing encrypted secrets on subsequent uploads. Record public resource IDs and URL in deploy-target.json.
- Keep relay disabled and client API_URL empty until actual HTTPS, permanent secrets, usage-monitor/cutoff and crossplay checks pass. Management-API success is not an HTTP/matchmaking acceptance test. HTTPS handshake failures are unresolved; do not weaken TLS or claim a known provisioning cause.


## 2026-11-13 — Add a protective cutoff before enabling usage-based TURN

- Default managed relay issuance off. Gate the production route on trusted server-side account TURN egress, with an 800 decimal GB threshold and persistent stop latch; browser counters are not trusted for billing. Aggregate all TURN keys, not just one game key. Missing/failed analytics and stale billing dates deny credentials.
- Use explicit real billing-period dates, not an assumed calendar-month reset. Start with a conservative atomic credential quota (1000 per period, configurable up to 10000). Failed mint attempts consume capacity. Never let a static relay configuration bypass this production guard.
- Track only issued username/key/expiry/revocation state; revoke on stop and retry bounded batches through a one-minute monitor. Recheck stop state after minting. Preserve daily cleanup separately. Use provider expiry as a backstop, not a promise that revocation always succeeds immediately.
- Keep deployment disabled until account permissions, GraphQL query, schedules, real relay revocation and billing period are verified. No changes to the working public legacy relay or Android/website settings. This cannot promise zero charges: provider-side metering/enforcement and other account services remain outside our control.


## 2026-11-11 — Use the main lobby action for Done and Ready

- Keep one primary action in the original Start fight position: Done during preview/editing, Ready/Cancel ready in P2P, Start fight for computer. Done is enabled independently of camera/peer readiness and closes editing rather than launching a game. Retain the compact viewer Done too.
- Hide the random-only privacy notice for other match types; constrain the two lobby panels to the same responsive width.
- Reset decorative preview angle/clock on opening/changing hands, reduce automatic movement and keep a minimum projected width for direct rotation. Do not change tracked/networked landmarks.
- Provide a local prototype-only Store reset behind a labelled Developer tools disclosure and confirmation. Preserve free items/profile/looks/stats, revoke only local unlocks, and disable the UI/action in release bundles.
- Prepare a release AAB with optional private upload signing; unsigned output is labelled and cannot be treated as a Play submission. Keep the existing debug key/package for testing. Defer cloud activation to renewed account permission and actual relay secrets; migrate clients before retiring public legacy TURN credentials.


## 2026-11-11 — Explicit readiness, resilient camera sessions and honest Store previews

- Require both P2P players to press Ready; camera permission is preparation, not consent. Customisation/camera/rule changes revoke readiness. Keep computer starts immediate. Rematches re-enter the ready lobby.
- Keep lobby/result editing inline. Coalesce tracker loads, invalidate old RAF generations and restore drawing state on failure. Use CPU-backed thumbnails and redraw on camera/context changes rather than sharing fragile GPU-backed surfaces.
- Use absolute round deadlines with foreground catch-up, validated phase/advance messages and a bounded unanswered-round timeout. Browser/OS suspension cannot be bypassed; an active peer may advance or end the match. Forfeit is explicit and recorded once.
- Preview locked Store cosmetics through temporary loadouts, never ownership mutation. Disable the default instant-grant demo provider in production. Real rewarded-ad and optional one-time purchase integration await actual account/product configuration; never show a pretend ad reward or checkout.
- Animate idle landmark geometry with stable open-hand framing, not canvas transforms overridden by the rig. Preserve reduced motion, real tracking, network validation and existing particle budgets. Pointer dragging suppresses the subsequent painting click, including many small movements.


## 2026-11-06 — Store sections retain their height

- Give Store's direct scrolling sections fixed flex shrink behavior, and use a column inside the pinned group with non-shrinking preview/colour/category children. Category rows retain a 44px minimum; the item carousel retains its natural height. Expanded controls overflow by scrolling instead of squashing the rows below them. Scope these rules to Store.
- Track fitting disclosure state independently for Profile and Store so opening Profile's controls cannot unexpectedly expand Store's sticky panel. Fitting values remain shared and validated as before.
- Match Saved looks to the size menu's 14px bold text and 44px touch target, centre its label, give it a 104px slot and preserve full-width sliders with the updated toolbar offset. Keep the rest of Profile's layout intact.


## 2026-11-06 — One identity row and collapsed saved looks

- Keep Name, its input, Country/toggle and its optional input in one non-wrapping horizontal row. Let the name consume remaining width; constrain the country input to 48px and use GR as its placeholder. Preserve country-name/code parsing and flag privacy preferences.
- Put an accessible Saved looks disclosure button between the colour picker and Adjust Hand Size. Keep the actual saved list/edit strip in a full-width panel below the toolbar, initially hidden; open state survives colour/fitting rerenders, then resets on leaving customisation. Park its persistent DOM before rebuilding colour controls so look IDs/editing remain valid. No empty saved-list strip below the preview.
- Preserve full-width fitting sliders under the new three-control toolbar, the Save preview icon, persistence/validation, Store acquisition and hand rendering.


## 2026-11-06 — Compact identity controls, reachable picker and bundled music

- Put Name/input and Country/toggle/optional input on their own horizontal rows. Sound toggle and Volume share one row. Move Save look to an accessible icon inside the preview; keep the saved-look list/edit strip below it. Saved/renamed/updated notices expire after three seconds, deletion clears immediately, and leaving customisation clears the notice.
- Keep the picker in layout flow so the sticky scroll height includes the entire colour panel. Route vertical input over an unpinned sticky panel to its screen first, then its own overflow, then back to the screen at the end. Preserve horizontal carousels, colour/size gestures and native touch momentum when already pinned.
- Use one notice explaining random-match camera privacy; remove duplicate photo warnings/button hints and computer-practice prose. Keep actual private photo choices, consent preferences, local computer snapshots, random photo rejection and separate computer statistics unchanged.
- Bundle the five existing credited Ogg tracks into Android, and verify their presence in generated assets and the built APK. Do not permanently cache a transient 404 as a missing song. No new music, libraries or licensing changes.
- The previous GitHub Pages commit/build succeeded; its deployment stayed queued/updating until the ten-minute timeout. Retry publication with the new tested source and check the live files; do not misdiagnose a source/build error or silently change hosts.


## 2026-11-06 — One guest-first queue for Android and website

- Keep the APK's bundled web game and existing validated PeerJS/WebRTC protocol. GitHub Pages hosts files; it is not the game relay. Both updated clients will use the same API URL and signaling service.
- Replace fixed public random slots only when a verified backend is configured. Use ready tickets and an atomic D1 batch to claim two seats/create a pairing, with unique peer IDs, pairing secrets, both-client acknowledgement, blocks and expiring leases. Avoid another coordinator/dependency. A 40-player local test is not a production capacity guarantee.
- Require relay-only ICE for strangers. Mint managed TURN credentials server-side; the provider API token never ships to clients. Do not fall back to legacy slots or direct ICE if the configured service fails. Keep legacy behavior while API_URL is empty, and require an APK update when activating the new queue.
- Preserve peer reconnect behavior and photo rejection. Queue records are not verified scores; leaderboard activation still requires the separate round commit/reveal/recovery bridge. Hide native account UI until native passkeys are integrated, independently of guest matching.
- Cloudflare GET /accounts was explicitly rejected (`user rejected MCP tool call`). Finish implementation, test and package locally; do not retry through another credential or imply deployment. Obtain renewed approval for the concrete deployment before setting a real API URL. No resources or paid plan were created.


## 2026-11-06 — Gesture-powered cosmetic effects and a compact preview workspace

- Keep only the custom colour picker in the toolbar; put hand fitting beside it, and Original reset inside the picker. Put labelled icon controls inside the preview rather than below it. Replace misleading Store Snapshot with a true camera toggle. Mirror Customise's sticky preview/categories + horizontal items layout in Store; move the equipped stack/Clear all below the items.
- Implement charge/release as a local graphics state machine on the existing tracking loop, not a new gesture/counting model or network field. Hold a fist, debounce, build power, then release on any deliberately extended finger (including one/two-finger floor choices). Cancel on lost tracking, reduced-motion or camera stop, and reset on skin/element changes.
- Give Sand warm Earth-style tiles and extra dust while preserving existing shake/reassembly and particle accounting. Water/Fire/Earth/Air and other skin families get themed charging/release feedback, with no extra timers, dependencies, copyright art or particle-cap exceptions. Share current live tile geometry where coordinate identity is valid; snapshots recompute their own geometry.
- Canvas-exported review images and proxy-context CPU timings are useful checks, not substitutes for actual Android/browser screenshots and FPS. Keep those phone checks explicitly open.


## 2026-11-06 — Local practice is not a stranger match

- Restrict camera views only for random online matches. Local computer practice may show the player's own camera and local result JPEG; never start a peer for this. Keep private incoming-photo display preferences separate from local practice pictures, and use honest local-only hints.
- Remove idle intensity UI and ignore old saved intensity; use max 10/10 with existing reduced-motion/frame-rate protections. Keep Fire intensity separate.
- Store is for acquiring unowned items; Customise is for selecting and styling owned items. Filter using the existing Inventory.owns rules on every Store grid refresh, remove obtained cards immediately, preserve rejected unlocks, and provide a direct owned-collection button. Do not change the demo unlock provider or add monetisation.


## 2026-11-06 — Compact hand fitting controls

- Hide Finger width, Palm width, Coverage and Reset fit behind an initially collapsed **Adjust Hand Size** disclosure. Preserve its open state during editing rerenders; leave the fitting values, live camera path and validation unchanged.


## 2026-11-06 — Package the existing game with Capacitor

- Use current Capacitor 8 and bundled local web assets on secure https://localhost, retaining the existing rig/MediaPipe version/P2P game. Do not point a production wrapper at a remote server.url. Keep model/assets offline-capable and native updates APK-based; PWA updates remain independent.
- Capacitor is the Android container/plugin bridge. Cloudflare is a separate optional backend host; building the APK does not require deploying accounts/social services. Native passkeys need their own verified origin/Digital Asset Links integration before accounts can be enabled.
- Keep the debug app separate with .debug applicationId, stable ignored project-local keystore, no microphone permission and no device/network discovery. Camera shutdown uses the existing pagehide path; resume nudges reconnect. Hardware Back preserves existing room-leave confirmation.
- Build in project-local SDK/cache directories with Java 21, Gradle 8.14.3, SDK 36, one worker/1 GB heap and a pinned project-local ARM aapt2 35.0.2 override (the older shared binary cannot read SDK 36 resources). Do not change shared build tools. Compile success is separate from real-phone permission, camera, peer/reconnect and FPS acceptance.


## 2026-11-05 — Paired reductions and backend deployment gate

- Simplify match setup to one Arena carousel and independent scrolling Music inside a collapsed Match settings disclosure. Always approve private joins. Put shared Customise/Try on and editor Try on/Stop camera/Done under the preview; keep camera controls explicit and comfortably sized.
- Reduce per pair after the opening four rounds so both players use the same cap: 5/5/5/5, 4/4, 3/3, then 2. At that floor disallow zero; never silently turn a detected fist into one finger. Computer chooses one appearance per match.
- Implement the backend as portable Worker/D1 modules with a Node/SQLite development adapter and a maintained passkey verifier; keep server dependencies out of the frontend. Sessions/challenges/authorization/rate limits and real crypto verification are required. Server match commits prevent post-disclosure changes; do not claim camera anti-cheat or import local/solo wins.
- Respect the declined Cloudflare account lookup. Build/test locally and leave API_URL empty until deployment is approved and verified. Gate leaderboard UI until authenticated peer matching, server result use and reconnect/cancellation are wired into live matches. No fake online-account status or production backend claim. backend/README.md records the concrete remaining steps.


## 2026-11-05 — Reuse customiser and match loop for local computer practice

- Reuse the shared Profile/try-on editor from lobby and final results. Preserve the room/result on return, signal not-ready during editing, and restore readiness/camera handlers before playing. Keep the editor before/between matches so it cannot consume an active round's camera or countdown. Re-arm random autostart after editing.
- Computer is an explicit local practice mode, not a fake remote player. Choose answer and RNG guess before seeing the human snap, use the current shrinking limit, randomise the bot puppet and reuse the ordinary game loop. No signaling service, native build, extra model or new dependency. Store practice statistics separately; they cannot feed player leaderboards.
- Expose only an inactive ad-space label under the result carousel. Advertising integration is a separate decision.
- Keep accounts optional/guest-first. Record a concrete social plan rather than shipping nonfunctional friends/report/invite buttons. Real identity, moderation, invitations/push and shared standings need backend authorization and operational ownership; current P2P counts are not cheat-proof ranked results. See SOCIAL_PLAN.md for staged scope and primary references.


## 2026-11-05 — Default two lives, shrinking finger limit after round four

- New match defaults are 2 hits/lives, 5 fingers and shrink enabled. Interpret “after round 4” as round 5 reducing to 4, round 6 to 3, round 7 onward to 2. Keep custom host settings, explicit Off and limits already below the floor.
- Use the existing round-start overlay for the exact **Fingers reduced to X** notice, promoted to its primary text, with the round as secondary text. Announce only an actual change; preserve the separate reconnect badge and existing round timing. Both peers derive the limit/notice from synchronized settings and round number.


## 2026-11-05 — Manual fit before automatic edge estimation

- Expose independent finger fatness and palm width, plus a small coverage margin for edges/tips. Defaults reproduce existing proportions. Keep compact controls in Hand, persist locally, and provide Reset fit.
- Apply fitting to drawing/mask geometry only; never change tracking coordinates, facing or scoring. Preserve finger mount positions and lengths when changing fatness; fit accessories on the same matrices. Procedural elements and cloak masks must share the preference.
- Send optional validated bounded `fit:{f,p,c}` metadata so proportions match in received stills. Omit defaults and ignore receiver preferences when incoming data lacks fit. Add no new inference/model/readback loop; automatic fitting remains a separate future step requiring phone performance/edge testing.


## 2026-11-05 — Camera-derived hand isolation and procedural materials

- Correct the prior mode interpretation: Puppet-only Ghost/Chameleon means camera-derived pixels INSIDE the hand, with the rest hidden, not cartoon fallback art. Photo + puppet retains the full camera scene. Clamp effect alpha to the current hand mask so temporal feathering cannot leak the surroundings; show the current real hand where Ghost has no learned background. Existing non-photo peer payloads remain image-free.
- Counter selfie mirroring for comic glyphs and mirror event positions once in photo/wire snapshots. Palm-relative size/placement is preferable to large screen-relative bursts. Queue stable counts through word cooldown; include initial and decreasing counts, zero and ten. No permanent finger labels.
- Replace Elemental's recoloured segmented body with material-specific geometry while preserving the accessory rig. Water is rounded connected fluid volumes; Earth is explicit source tiles; Fire is layered flame tongues; Air is filaments without a solid glove. Use the same procedural material geometry for static pictures. Share Earth tile geometry between source, detached chunk and spring target.
- Inspect rendered states before delivery. A simple local rasterizer supports visual inspection without installing a browser/system package; it is not evidence of phone/GPU fidelity. Cap and soften air wakes after reviewing their clutter.


## 2026-11-05 — Element-specific motion response

- Water uses liquid deformation, on-body currents and momentum/gravity droplets; Air uses historical free-space wakes. Do not reuse hand-following orbit rings as both materials.
- Keep material physics drawing-only and bound spring/velocity state; preserve all original landmarks for counting/facing. Reuse caller update/draw and existing particle cap, including worn items. Static peer snapshots do not gain physics state.
- Earth sheds independently randomized chunks with local source-part loss and expanding dust, preserving its palm core. Remove the timed whole-hand dissolve; leave the separate Sand skin's shake/reassembly unchanged.
- Fire momentum and lean respond to hand speed/direction, with world-space released particles. Air wakes retain their birth centres and expire instead of following the hand. Increase shedding with movement for all elements, within shared caps.
- Review actual rig/particle states as a vector artifact and report CPU costs separately from unmeasured camera/GPU/phone FPS.


## 2026-11-05 — Camera mode boundary correction

Ghost and Chameleon respect the selected view: **Puppet only** hides the camera, uses authored puppet art and never samples/draws Vanish textures. **Photo + puppet** explicitly enables the camera scene and Vanish background replacement/adaptation. Leaving that mode clears cached image/model buffers. This supersedes the earlier local-camera exception for puppet-only mode. Outgoing ordinary puppet pictures remain data-only.


## 2026-11-05 — Respond to phone feedback on effects

- Use a bounded grid for compact category controls; a range must shrink within its parent.
- Comic callouts are brief motion/extension events in screen space, never constant finger labels. Send only max-two strict label/position records with a picture; opponents remain still snapshots.
- Give Elemental spatial presence using shared capped particles and stream arcs; Earth reuses Sand collapse/reform and the same pool, without changing landmarks or scoring.
- Local Ghost/Chameleon puppet views show the camera behind the composite. Ghost substitutes actual learned room pixels and leaves unlearned areas alone. Chameleon deliberately approximates the room with slow phased coarse triangular colours. No puppet body covers these effects; accessories remain.
- Start Vanish at 320 px and adapt downward on sustained slow samples, retaining the learned background. Keep <=10 Hz sampling and local-only camera data. This supersedes the previous tinted/translucent 160 px treatment. Device appearance and readback cost remain unverified.

## 2026-11-05 — Nails, generic comic/elemental art and Vanish reuse

- Rename only the Nails category label, retaining layer/id/storage compatibility. Use one saved 0–10 length preference, with checked optional `nl` on pictures; default 5 stays omitted. Scale authored nail tips about their mounts and knuckle blades about their palm anchor; keep metal sleeves fixed. Zero removes nail layers from the draw recipe. Paw intrinsic claws share the preference. Check authored oversized-item fitting points and transform them using the real rig matrices.
- Redesign animal claws as keratin talons; add a thumb to Scissor fingers and a separate free generic Knuckle claws item with three large palm-mounted metal blades. Preserve back-only nail/polish policy and both-side projecting claws. Keep the selected base hand/ownership when Clear all removes worn layers; move it above the list for discoverability.
- Hotdog: use stable per-finger curve variation, per-finger spring response and small time-based flutter rather than frame-by-frame random positions. Choose a stable sag side near vertical to prevent tracker-noise flips. Warm tan is the new authored default; saved explicit colours remain untouched.
- Comic: count/word starbursts use the existing tracking count or validated finger-state data; never infer a score from the puppet. Original generic ink/halftone art and POW/BOOM/ZAP labels only. Leave normal skeleton annotations unchanged.
- Elemental: one generic hand id with four enum modes (Water, Fire, Earth, Air), generated ordinary shapes and existing capped particles. Persist locally and send checked `el`; Fire reuses the fire-intensity control. No branded characters, logos or trademarked hand names.
- Adapt the user's Vanish background/engine code (dc529d777ee45b447a6599299db6b5c46cdaf32d). Reuse existing hand landmarks as the mask, avoiding another inference model. Limit camera readback to 160 px long edge and 10 updates/s; learn even when the hand leaves, reset on camera/skin changes and release all pixel buffers on pause. Vanish cannot invent a background never observed; use surrounding colour until learned.
- Chameleon/Ghost camera textures remain local. Stranger puppet snapshots remain safe authored vector hands, not textures or photos. Existing opt-in private photo modes retain their JPEG rules and can include the local composite. Preserve masks/temporal smoothing without a new timer/stream; report pixel math separately from unmeasured camera readback/GPU cost.
- Ship a static vector review sheet and require phone review of cloak edges, large blades, hotdog dynamics and comic/elemental styling. The bounded JS benchmarks are not evidence of real camera FPS or successful raster appearance.

## 2026-11-05 — Correct facing from phone feedback, retract Paw claws, compact controls

- The previous label inversion put nails on palms on the user's phone. Use handedness labels directly against raw camera landmarks (`LABEL_MIRRORED=false`), separate from CSS display mirroring. Preserve stable-side hysteresis and existing `bk` snapshots; do not reverse each nail item individually. Allow validated per-shape `side` metadata so Cartoon's built-in nail lines follow the same back-only policy.
- Move Paw's static claws into five dynamic tip overlays using the existing finger-extension rig. They show/project from either side, shrink/hide on curl, and ride extension endpoints; counting remains based on the original landmarks.
- Remove redundant idle/Painting help and arena/music parentheticals; make slider label/range/value a single non-wrapping row with a shrinkable input. Keep accessible range labels and existing persistence.
- Category switching resets new content after rebuild: horizontal/top position in the card container and vertical screen alignment beneath sticky category controls. Keep Store filters visible and do not reset scroll merely for equipping/colour changes.

## 2026-11-04 — Material pass, local idle strength and world-space Sand

- Use bounded normal rig paths for material shading/glints, not shaders, images, gradients or extra particle emitters. Polish 23 metal, glove, nail/ring and Sand assets while retaining base silhouettes, draw order, side policy, dynamic extensions and colour roles. A final idempotent authoring pass is easier to maintain than rewriting every historical generator.
- Add a local saved 0–10 idle-strength preference in the Hand category. It scales existing shape animation, with 0 still and 5 default, and affects existing camera dynamics immediately. Do not send it: opponent pictures remain still. Reduced motion overrides it. Fire intensity and shake/spring physics remain separate controls/behaviours.
- Replace Sand's live landmark-relative scatter with bounded world-space grain state. Release inherits measured hand velocity; drag/gravity and a small curl act in flight; critically damped springs return grains to current homes. Substep at <=16 ms, clamp frame delta, and reset distant/changed-partition grains. Keep the original shake/calm thresholds and 84 shared-grain/90-total/6-emitter budgets.
- Dissolve Sand by part (tip, mid, base, palm), apply that alpha to worn layers too, and update body/swarm in the same frame. Reassembly reverses the dissolve, returning palm first. Still pictures and reduced motion draw the complete static texture.
- Provide a static vector review sheet from the actual rig and animation transforms. It supports art review but cannot establish real-camera appearance, browser raster cost or motion feel. Report JS-only timings separately and require phone review for the material/physics look.

## 2026-11-04 — Follow-up interactions and thumb-web root

- Swap the menu positions of Profile & settings and Store.
- Painting rerolls on its owned tile/large fitting-preview click and on entry into a deliberate fist. Debounce closure and reopening at 150 ms, latch while closed, and never treat a missing hand as a fist or reopening. Regenerate only at the gesture transition, from the existing tracked count. Keep the generated seed in the existing validated `sd`; simulator snapshots now carry generated parameters too.
- Add a shared saved 1–10 Fire intensity control for Flaming/Burning Bone, stronger default 7. Keep the 90-particle/6-emitter and per-emitter limits; increase coverage through bounded particle size as well as spawn rate. Carry optional validated integer `fi` so opponent stills use the sender's intensity. Reduced motion remains the static authored flame look.
- Root all webs at finger bases, with thumb CMC (landmark 1) to index MCP (5), rather than the earlier shallow thumb-MCP root. Keep tucked-thumb and palm-boundary checks. More distal reach improves thumb/index coverage while open; photos remain the authority for visual tuning.
- Broader Sand/all-cosmetic polish is an idea list for a later visual pass, not an unreviewed catalogue rewrite in this interaction change.

## 2026-11-04 — Camera idle animation, generated-colour cache, web and skin fixes

- Keep cheap idle shape transforms running at the camera's tracking cadence even below 20 fps. The existing `HandCam` render path already advances/passes the clock; the bug was `HandDynamics` freezing it at the spring-physics cutoff. Reduced motion freezes both; slow frames still disable springs. No second inference pass or animation loop, and opponent snapshots remain still.
- Cache recolours by source object identity with weak ownership. Geometric levels and Painting seeds share ids but differ in geometry; a cache keyed only by id/colour returned an earlier variant. Keep the existing validated `gc`/`sd` fields and slider persistence.
- Add a guarded thumb-index web to Frog/Duck. Require the distal thumb outside the wrist-index boundary and an extended index, then require the whole shallow membrane outside the thumb-MCP/index-knuckle palm edge. Hide ambiguous poses rather than crossing the palm. No extra wire fields or landmark edits.
- Remove the static preview face sway and its exported clock/constants. The fixed pose starts on the back; camera tracking supplies real orientation.
- Burning Bone reuses Flaming's four emitters and static flame treatment over clean bones. Sand reserves 84 of the 90 particle slots for its shared swarm, uses curved staggered dispersal and longer easing, and trims shed particles when necessary. Six emitters remain the cap. All art is generic; generators reflect the new design.
- Automated render-path checks and JavaScript timings cannot verify phone rasterisation, camera feel or visual quality. Camera animation, Burning Bone, Sand and thumb web need device review before calling their appearance verified.

## Current implementation (reviewed 2026-10-30)

This file contains dated history; later decisions supersede earlier ones. Current source/tests establish:
- Only correct guesses score; no-hand rounds miss, with a separate three-round idle-forfeit rule.
- Default max fingers 5; shrinking cap optional/off. Open palm is a normal five.
- ExpressTURN configuration is present in `js/ice.js`; the relay list is not empty. Random ICE is relay-only; private ICE allows direct/fallback. See [TURN_REVIEW.md](TURN_REVIEW.md).
- Lobby auto-setup, explicit Camera test and Store/Profile try-on can access the camera in addition to guess windows. Hidden page and flow cleanup release it. Opening Profile alone does not start try-on.
- Cosmetics use an ordered stack (maximum 12 items), with colours/effects and local ownership; payment/ad unlocks are stubs.
- Canonical repository is P-Patsis/FingerFight; the old FingerRing local remote is unchanged.
- Current rules: `js/logic.js`; lifecycle: `js/main.js`/`js/hands.js`; ICE: `js/net.js`; tests: `tests/`.

## Historical decisions (superseded where noted above)

- **Separate project from `fingers/`.** That app is a single page counting fingers; this one reuses its counting logic (in `js/gestures.js`, now aspect-ratio aware) and the same MediaPipe CDN setup.
- **Web app on GitHub Pages, PeerJS (WebRTC) for the room code.** No server of ours. The camera needs https, hence Pages. PeerJS is bundled (`vendor/`, 1.5.4, 93 KB); MediaPipe stays on the CDN (about 17 MB once per player).
- **Both players use fingers.** Pointer's count = the answer; guesser's count = the guess (0 = fist, no hand seen = no guess = a miss). Photos from both sides are shown at the reveal.
- **Original damage rules (superseded):** critical hits and single-round no-hand damage were removed. See the current implementation above and `resolveRound`/`trackIdle`.
- **Both phones compute the result from the same inputs** (`resolveRound`), the host only paces the rounds. No authority server, so a modified client could lie about its own count/gesture; accepted for a friendly game.
- **Never trust the network:** names, guesses and reveals are validated (`validReveal`, `validGuessMsg`, `sanitizeName`); photos must be small inline JPEGs; the DOM is built with `textContent`, never `innerHTML` with remote text.
- **Gestures are geometry on MediaPipe landmarks, not a classifier.** Thresholds are in `gestures.js` (`MOUTZA_SPREAD`, `SIDEWAYS_RANGE`). Not tuned on real hands yet. Palm vs back of hand is not detected.
- **Simulator mode `?sim=1`** replaces the camera with tap controls. It is how the end-to-end tests run, and lets one person test the flow without a camera.
- **Tests run on a fake DOM + fake PeerJS** (`tests/harness.js`), driving the real `main.js`. The fake DOM mimics real behaviour where it matters (dataset and textContent are strings); keep it honest.
- **WebView lesson from Lab Calc:** if a canvas/viewer is ever embedded in a WebView, size it in pixels (percentage heights resolved to 0 there).

## Matchmaking, privacy and reveal styles (2026-10-26)
- **Three ways in:** private match (long code), join by code, random opponent. Private ids are `ffight-p-<16 chars>` (80 bits, so a code can't be guessed); random slots are `ffight-r-0..7`.
- **Random matchmaking without a server:** a searcher scans the 8 slots for a waiting host (empty slot = 'peer-unavailable', full = `{t:'full'}`, both mean "next"); if none, it claims the first free slot and waits up to 40 s, then scans again (random jitter so two searchers don't move in lockstep). A claimed id is unique at the PeerJS server, which settles races. Each attempt cleans up only its own link and waiter, so a cancelled search can't tear down a new one.
- **No camera pixels from strangers, enforced by the RECEIVER:** reveal/guess messages always carry structured finger data (`hands`, optional `lm` landmarks, `skin`); the receiver draws the cartoon/skeleton itself. In random matches a message with any photo, or with a photo-based view, is rejected (`validPicture(m, allowPhoto=false)`). Sender-side restrictions alone would not stop a modified client.
- **Private matches:** a player may send a photo style (photo / photo+skeleton / blurred+skeleton) after a warning; receivers can opt out ("Show my opponent's photos") and then get a cartoon drawn from the finger data. Message validation stays permissive for photos in private matches so a friend's photo can't stall a round.
- **Reveal styles are per sender** (what MY opponent sees of MY hand), remembered on the phone; random matches force cartoon/skeleton.
- **Join approval** (private, default on) and an 8-second hello timeout so a silent connection can't hog the room; protocol version 2 (older clients are turned away).
- **Code in the URL fragment** (`#room=`), cleared from the address bar after reading; `no-referrer` meta. A query string would be sent to servers and kept in history.
- **Random-match names are generated** ("Fighter 4821") so strangers can't use offensive names.
- **Corrected earlier claim:** PeerJS ships public TURN relays by default (traffic is encrypted, relays can't read it), so blocked networks fall back to relaying rather than just failing.
- **Not done on purpose:** a Content-Security-Policy meta (untestable here; a wrong one would break the camera/hand model silently), moderation / blocking, unlockable skins ("hands store" is a plain skin picker).

## 2026-10-27 — Reconnect = resume token, not "whoever has the code"
- Anyone with the match code can connect, so during a dropped connection the seat can't go to whoever shows up first. The guest invents a random token in `hello`; the host keeps the seat for 45 s for the connection that presents it. Random matches offer no token, so they never resume.
- PeerJS `config` replaces its default ICE list, so net.js repeats PeerJS's defaults (Google STUN, PeerJS TURN) and adds Cloudflare STUN.
- Heartbeat only enforced once the peer has pinged (older clients stay compatible).

## 2026-10-27 — Features that need a server are not built
- Push notifications (web push needs a server holding subscriptions and keys), friends lists, leaderboards, accounts and moderation all need a backend that stores data. The game has none on purpose (no accounts, no photos stored). A "friends" list that lives only on the phone and a custom-fighter editor do not need one.
- PWA first; a real APK wrapper (WebView, as Lab Calc does) is the next step if wanted.

## 2026-10-27 — Safety rules for camera + strangers (the project's hard rules)
- The only things that cross the network are small JSON messages (finger states, landmarks, numbers). No media track is ever added to the WebRTC connection, so there is no live camera feed to hijack.
- Photos exist only in private matches (friends who chose that style); the receiver draws everything for strangers and rejects any photo message. Nothing in the protocol lets a peer ask for a picture; round messages are accepted only for the current round.
- The camera is on only inside a guess window and is stopped at the snap (not just paused). Hidden page = camera off.
- Random matches end when the fight ends (the connection is closed, no rematch) and route through the relay (no IP exposure). A drop is a loss.
- Rejoin exists for private matches only, behind a 24-char secret, for 3 minutes.


## 2026-10-27 (evening) — Scoring and the rude-gesture filter
- **Only a correct guess scores.** No critical hits, no points for the pointer when the guesser is wrong or does not guess. Gestures are never an input to `resolveRound`.
- **Gestures are detected but filtered, default ON.** The filter is the VIEWER's choice (stored on their phone), applied when drawing a reveal: a rude picture becomes a plain hand with the same finger count, so the number is all you see. It is not a setting the sender can force on or off for the other player.
- **Old clients stay compatible:** `validReveal` still accepts a `gesture` field (known values or null/absent) and ignores it; unknown values are still rejected.
- **Screens must scroll from the top:** never combine `justify-content:center` with `overflow:auto` on a screen; use auto margins on the first/last child.

## 2026-10-27 (night) — Max fingers, role display, detection
- **Max fingers is a host setting like seconds/hits** and is part of the settings message. Over-limit counts are clamped by BOTH phones in `tryResolve`, so a modified client can't score by sending more.
- **Roles, not turns:** both players use the camera every round, so the UI says "YOU POINT" / "YOU GUESS", never "your turn / their turn".
- **Finger up = tip clearly farther from the wrist than the middle joint (x1.05, 3D).** The margin is a guess; 1.1 broke the sideways-gesture geometry. Re-tune on real hands before changing the thumb rule.
- **University/corporate networks can block WebRTC.** "Found the match but could not open a direct link" means a network, VPN or firewall is blocking peer connections, not a bug.

## 2026-10-27 (late night) — Audio, effects, relay, calibration
- **Fist = 0, no hand = no guess/no answer = miss.** A hidden hand is never scored for or against anyone.
- **Music is CC0 only, from OpenGameArt, credited in assets/audio/CREDITS.md.** Missing/undecodable file = no music for that arena, silently. Never add a track whose licence is not confirmed on its source page. Keep the folder under 4 MB. No re-encoding tool is installed here, so files are used as published.
- **Sound effects are synthesised, never files.** Music plays after the first user tap (browser rule) and only on the lobby/game/result screens.
- **Visual effects are code-drawn only and always optional.** Every public effect is wrapped so a failure cannot break a match; reduced motion disables shake/flash/wipe/confetti.
- **Historical relay setup (superseded; configuration is now present in js/ice.js).** The PeerJS default TURN hosts are dead (no DNS), and no free relay works without an account. Random matches hide the IP through a relay, so without one they are refused with an explanation rather than hanging or silently exposing the IP. Do not paste a TURN credential into chat logs; it is public once it is in the page, so use a revocable one.
- **Thresholds are data (`TUNING`), not constants.** Change defaults only after looking at real numbers from the debug panel.
- **Never name a module variable `history`, `location`, `name` etc.** (it shadows the browser global; this broke the address-bar cleanup once).

## Service worker must self-update (2026-10-27)
Symptom: after a deploy the phone ran the new main.js against a cached old index.html and the buttons died until site data was cleared. Rules now:
- sw.js calls `skipWaiting()` on install and `clients.claim()` on activate, and deletes every cache except the current VERSION and `ff-heavy` (the MediaPipe model, cache-first, never changes).
- The shell (index.html, css, js) is NETWORK-FIRST with `cache: 'no-cache'`, and the install precache uses `cache: 'reload'`, so neither the HTTP cache (GitHub Pages max-age=600) nor an old precache can serve a stale file online. The cache is only the offline fallback.
- The page registers with `updateViaCache: 'none'`, re-checks for a new worker whenever it becomes visible, and reloads once on `controllerchange` (at once on the menu; during a match it shows an "Update available: tap to refresh" button instead).
- VERSION is a hash of every precached file: run `node tools/stamp.mjs` after ANY change to a shell file before committing. tests/sw.test.js fails if the stamp is stale, so a deploy cannot ship an old version name.

## Rooms, seats and the random queue, without a server (2026-10-28)
What pure P2P can and cannot do (PeerJS): the public PeerJS server is only a phone book (peer id -> socket). The room EXISTS only while the host's page is open and registered under its id; there is no place that remembers a room. So:
- Guest reloads/drops: fully recoverable. The host keeps the seat for 45 s (grace), the guest's saved session (ff-session, refreshed every 20 s, valid 3 min after the last refresh) is picked up AUTOMATICALLY on page load and resumes with the secret token.
- Host reloads: recoverable if the host comes back. The host's page is the room, so for a few seconds the room does not exist; the host re-registers the same id (`rehost`, retries while the phone book frees the old one) and the guest (grace, redialling every 3 s) resumes. If the host never returns, the guest cannot be rescued: nothing else holds the room.
- A reload cancels a fight in progress (game state is only in memory). Both sides go back to the lobby with their seats kept ('rejoined' / 'abort' messages). Persisting mid-fight state would be possible but was not asked for.
- Needs a server (not built, not needed for the above): a room that survives the HOST leaving, notifications, or a real matchmaking queue with global ordering.
Seat rules (net.js): a private room outlives its guest. `freeSeat()` forgets the guest completely. Graceful leave ('bye') frees the seat at once; a sudden drop starts the 45 s grace. Between fights (lobby / result screen) a fresh `hello` takes over a seat that is in grace or has been silent for two pings (about 6.5 s); mid-fight the seat stays reserved for the token holder. Host approval, if on, still applies. A waiting random host survives a joiner that connects and leaves without saying hello (searchers probe all slots at once).
Random queue: the old scan tried the 8 slots one Peer at a time (4-8 s) and then waited 40 s without scanning, so with 4 players they sat in 4 slots until their timers happened to line up (minutes). Now: (1) `Link.joinAny` looks at all 8 slots with ONE signalling connection; (2) each waiting host tells joiners how long it has waited ('queue'), and the joiner picks the longest wait (ties: lowest slot) after a 450 ms window; (3) waiting hosts hold a slot for only 7-13 s (jittered) before scanning again; the wait time counts from the START of the search, so a player who keeps re-hosting keeps their priority. Expected pairing time with any number of waiting players: seconds, not minutes (not measured with real phones).

## Names, profile, back button, flag (2026-10-28)
- NAMES (logic.sanitizeName): any language, numbers, spaces, symbols ($ * # & ' _ ...) and emoji (flags, joined families) are allowed; cap 12 visible characters (an emoji counts as one, Intl.Segmenter). Removed: control/invisible/format characters (this includes right-to-left override tricks and zero-width characters), private-use/unassigned, "<" and ">", stacked combining marks beyond 2, and runs of whitespace. Names are only ever shown as text; CSS isolates each name's text direction (Arabic cannot reorder the text around it).
- PROFANITY (js/names.js, lists at the top, easy to extend): name is folded (lower case, accents off, 0->o 1->i/l 3->e 4->a 5->s 7->t @->a $->s !->i, l read as i), split into words (separators and camelCase) and a word is flagged only if it IS a listed word (also plural, trailing digits, stretched letters) so Scunthorpe, Assassin, Penistone, Sussex pass. A very short OBSCENE_ANYWHERE list is searched inside the whole name (f.u.c.k, xXfuckXx). Lists: English, Greek (script + Latin letters), Spanish/French/German/Italian, Russian, a few Chinese. A flagged name is replaced WHOLE by "Naughty Player #123" (no star masking). Both sides filter: the sender and every receiver. Limits: creative spellings and unlisted languages (Arabic is not covered) get through; "Dick" is flagged on purpose (so is the name Dick). Add words, do not add short strings to ANYWHERE.
- KEEP YOUR NAME: random matches use the profile name. The HOST numbers a clash ("Pano" and "Pano (2)", case-insensitive) and tells the guest in `welcome.yourName`.
- HIDE-IP is a constant `true` (no toggle, old ff-hideip value ignored). Only random matches use the relay; private matches with a friend connect directly (they already share a code).
- FLAG: optional, default OFF. The country is NEVER looked up from the IP: it is the region of the browser's language (el-GR -> GR), editable as a 2-letter code in Profile, sent only as those two letters if the player turned it on, and the receiver accepts only /^[A-Z]{2}$/. A lookup service would see the player's IP (as STUN already does) and gives wrong answers on VPN/university networks, so it is skipped. Windows desktop browsers show letters instead of flag emoji.
- BACK BUTTON: any non-menu screen holds ONE extra history entry (`navSync` in show()). Back from lobby/game/result asks "Leave this room?" and on "no" re-pushes the entry: room and connection are untouched. Leave and Back-to-menu from Profile/camera test never ask. The Leave button is a red sticky bar at the top of the lobby and the result screen.
- SETTINGS AFTER A FIGHT: private matches only. "Back to lobby (change settings)" sends {t:'lobby'}; both phones return to the lobby with seats kept; arena/rules (host), hand style, sound are editable there. Ignored while a fight is running. The style and sound cards are ONE set of controls moved between the Profile screen and the lobby (no duplicate ids).

## Gameplay polish: flip, skeleton, open palm, wake lock, anti-grief, shrink (2026-10-28)
- OPEN PALM IS NOT RUDE. Five fingers, spread or not, is a normal valid move: never detected as a gesture, never filtered or penalised. Rude set = `RUDE_GESTURES` (middle, sideways) in logic.js. `GESTURES` still lists 'moutza' only so older clients' messages validate; the value is ignored.
- Skeleton pictures are normalised to the hand's bounding box (reveal and collage only). The live camera overlay must stay in video coordinates.
- Flip camera: `exact` facingMode first (so a browser that cannot do it fails instead of silently keeping the same camera), then deviceId, then restore. Never turn the camera on from Flip (it is only offered while the camera is on). The camera is still switched on only inside a guess window; the chosen side persists between rounds.
- Wake lock is tied to the game screen (`show()`), not to inGame flags, so every exit path releases it.
- Anti-grief: 3 consecutive no-hand rounds = FORFEIT (not a kick): the match ends through the normal game-over screen so a private room survives and both can change settings or rematch. Chosen because a kick would have to be negotiated over the connection and could be abused; a deterministic forfeit needs no extra message (both phones see the same reveal/guess messages). Constant `IDLE_ROUNDS`. Warn one round early.
- Fewer fingers over time is a HOST setting like max fingers, default OFF, only a lower cap (never raises the host's limit). Both phones clamp with the same `effectiveMax(settings, round)`.
- Every js module must be in sw.js SHELL (tests/sw.test.js checks).
- FORFEIT BY MATCH TYPE: an idle forfeit skips the result screen. Private: both phones return to the lobby, room and guest kept, ready flags kept. Random: connection closed, back to the menu with the reason. Wake lock follows the game screen in every match type. (Decided 2026-10-28.)

## Regression fixes (2026-10-28)
- COUNTRY CODES are case-insensitive on input and canonical on output (`countryCode` in names.js): real ISO regions only, EL->GR and UK->GB, region read from language tags. Unknown = NO flag, never a placeholder. From the browser, a bare language maps to a country only when one is obvious (a small table); never from an IP address.
- HAND STYLE is the player's saved choice; a random match only DISPLAYS the cartoon (`effectiveStyle`), it never overwrites the choice.
- MUSIC: only a real 404 is remembered as "no file"; a failed download or decode is retried after 15 s.
- TRACKING LOOP must never die silently: each frame is guarded, errors go to `cam.onError` and onto the screen.

## Opponent view, puppet and skins (2026-10-29)
- VIEW MATRIX: private = skeleton, puppet, photo+skeleton, photo+puppet; random = skeleton, puppet only. Enforced three times: the UI hides the photo options in a random match, the sender maps a photo choice to its drawn twin (`effectiveStyle`), and the RECEIVER refuses any photo / photo view (`validPicture(m, allowPhoto=false)`). Older views stay ACCEPTED from older phones (`LEGACY_VIEWS`) and are mapped to the nearest new one; they are never sent.
- ARENA is not a profile setting any more; the host picks it per match in the lobby.
- PROFILE LAYOUT: Player / How my opponent sees my hand / App settings (sound, volume, hide rude gestures, show opponent photos). One set of controls, moved between Profile and lobby (no duplicate ids).
- THE PUPPET IS A RIG + A SKIN. The rig (js/puppet.js) is pure geometry and knows only the 16 part names, pivots, lengths and the palm's 3 reference points. Everything visual is data in assets/skins/*.json (format in SKINS.md). New skin = new file + manifest entry; no code change. Overlays and part order are part of the format so rings, gloves, nails, tattoos and animal hands can be added later as more shapes.
- SKINS ARE VALIDATED like network input: plain #hex colours, path-data-only strings, bounded sizes, no url()/references, so a skin file (or one day a downloaded one) cannot carry script or external references. A skin that fails is skipped; a built-in 'plain' skin guarantees the puppet always draws.
- THE SKIN ID IS ALL THAT TRAVELS. The receiver draws with its own copy; an id it does not have gives the manifest default. Nothing drawn by a sender is ever shown.
- NO second tracking pass for the puppet: it is drawn from the landmarks the tracker already produced, in the same loop iteration, only when a new video frame was analysed. Two hands = about 70 canvas draw calls per frame.
- No store, payments, ads or unlockables were built; the picker lists the manifest.


## Desktop hardening, hidden feed, warning (2026-10-29)
- Drawn views (skeleton, puppet) hide the live camera picture entirely rather than blur it: nothing of the room is rendered, and it is cheaper. Photo views keep it. Chosen over a blur because a blur still draws video every frame.
- The camera warning is derived from the view (`cameraWarning`), never from the picker's position, so it cannot sit under a drawn option.
- A failing tracking loop stops after 40 consecutive errors and says so; a failing puppet degrades to the skeleton. Visible error beats a hang.

## Playtest polish (2026-10-29)
- DEFAULT MAX FINGERS is 5 (one hand): quicker, and the shrink floor of 3 then has room to work. The host can still raise it to 10.
- FEWER FINGERS: the ceiling drops by 1 after every 5 rounds, floor 3, never above the host's limit; the change is announced when it happens. Chosen over every 2 rounds, which shrank too fast to feel fair.
- The camera starts by itself in the lobby (one try per room, no hidden retries). A failure shows a button and the reason; the lobby never waits for it. The camera is still off outside the guess window.
- The match-code box is not sticky: a floating box over the settings was the problem; the join request is the thing that floats, because the host must act on it.
- The profile preview never uses the real camera: photo views are a stand-in picture, so opening Profile cannot turn the camera on.
- Top bars (Back/Leave) are transparent and let taps through; only the button itself is drawn.

## Layered cosmetics and the Store (2026-10-29)
- COSMETICS ARE LAYERS ON THE EXISTING RIG, AS DATA: base hand (a skin), tone, tattoo, nails, ring, glove, each a JSON item mapped onto the same 16 named parts. No rig change beyond "draw these extra shapes per part after the base". Spec: COSMETICS.md.
- FREE STACKING, ORDERED BY Z ONLY. Nothing blocks a combination (ring over glove is allowed by giving the ring a higher z); default z puts gloves over rings over nails. One item per layer slot (simple equipment model, simple wire format).
- Tone is a colour remap, not a separate hand, so it needs no art per tone and only applies where a base uses those colours. A premade whole hand is a finished piece and is never recoloured.
- Particles are named presets in code, items only pick one and its parameters, so an item (or a future downloaded one) cannot carry script. Hard caps, no own loop, off under reduced motion, driven by the tracking loop that already exists. Opponents get a still snapshot (their picture is a still anyway); animating the reveal was not worth the fps risk.
- Only item ids travel (`cos`), the receiver draws from its own copies. Cosmetics are allowed in random matches: they are drawn data, same rule as the skin id.
- Ownership is a local flag (localStorage), not a security boundary: acceptable for a friendly game and for the stub. Real purchases will need a provider that verifies receipts (server side) before it says granted.
- MONETISATION IS STUBBED, ON PURPOSE. All unlocks go through ONE function and ONE replaceable provider (js/unlock.js). The web app contains no ad SDK, no payment processor and no related network code; the native build installs a real provider. Labels say "(demo)" while the stub is active. The end screen only reserves an empty slot for a future banner.
- The Profile skin picker shows owned hands only; the Store is the one place to see and unlock everything.

## Cosmetics UX overhaul (2026-10-29)
- THE EQUIP MODEL IS AN ORDERED STACK, NOT TYPED SLOTS. Tap order = draw order (last worn on top), several items of one type allowed, each item once (tap again removes it), max 12. Chosen over fixed z per type because players wanted "I tapped glove then ring" to mean ring over glove, and multiples (several rings). The base hand stays single and the bottom; the skin tone stays single (a hand has one colour). `LAYER_Z` and the item `z` field were removed rather than kept as a second, conflicting ordering.
- REORDER WITH ARROWS (▲ ▼ ✕), NOT DRAG AND DROP: 40 px tap targets are reliable on a phone; drag handles inside a scrolling page fight the scroll and need pointer-event code that cannot be tested here. Tap order sets the first order, arrows change it.
- TAP-TO-TOGGLE: the card is the control; locked cards only have their unlock button. The Wearing card (preview, list, reorder, colour, Test snap) is ONE shared element moved between Store and Profile, like the style card, so the two screens cannot drift apart.
- COLOUR IS DATA ON THE ITEM (`tint`): colours used in the file are mapped to roles (main / dark / mid / light) and one picked `#rrggbb` produces all of them. Items that differed only by colour were collapsed (6 tones -> `skintone`, 3 nail polishes -> `nailpolish`) and their old ids migrate to item + colour (`LEGACY_ITEMS`). Only exact `#rrggbb` is ever stored or sent; the locked colour variants (orc, frost, black, neon) became free colours: the colour itself is no longer worth selling, a future paid item should be a different SHAPE or effect.
- WIRE: `lay` (ordered `[{id, c?}]`, max 12) and `bc` replace `cos`. `cos` is still accepted and drawn so a not-yet-updated phone does not drop pictures, but this version does not send it. Validation is strict (exact keys, ids, `#rrggbb`); a bad picture is dropped.
- EFFECTS ARE ITEMS (`layer: effect`): same equip/stack/colour mechanics, they only contribute emitters, so the 90-particle / 6-emitter caps, reduced-motion rule and the "inside the tracking frame, no loop of its own" rule apply unchanged. Added one preset (`bubbles`). On the opponent's reveal they remain a still snapshot.
- TRY-ON REUSES THE EXISTING CAMERA CLASS AND THE SHARED CAMERA VIEW: Test snap loads the model, starts the camera in the Wearing card and draws puppet + worn items over my own live picture. Local only. It is switched off by `show()` (any screen change), the page-hidden handler, the camera being lost, or the Camera off button; a start still pending when the screen is left is cancelled (token + the camera's own generation counter). Every failure writes its reason into the card.

## 2026-11-01 — Profile restructure decisions
- **Colour is per category, not per item.** One colour (or gradient) for all tattoos, one for nails, one for effects, one for the hand, one for skin tone; stored as `ff-catstyle` and copied onto each worn entry, so the wire format stays per entry and old phones/receivers need no new concept. Rings and gloves keep their authored colours.
- **Gradients are solid mixes, never CSS.** Two `#rrggbb` stops (`c`, `d`); each rig part gets one plain mixed colour by its place across the hand; particles pick from a small palette. The receiver decides where a gradient applies (not skin tone, not rings), so a modified sender cannot widen it.
- **Intensity cannot exceed the caps.** `k` 1-10 only scales rate/burst/size within the authored limits (40/s, 30); `ParticleSystem` still caps 90 live particles and 6 emitters, whatever any sender asks for.
- **Customise = camera on, leaving = camera off.** The camera is tied to the Customise button and the Profile screen, not to opening the Profile. The lobby never gets this mode (its camera belongs to the match).
- **Static preview turns, it does not spin.** A 2D rig has no real back side: the "back" is the mirrored front without nail polish. Honest approximation until there is back-of-hand art.
- **User-made hands reuse the skin format and parser** and are stored locally; they never travel as data (only the id does, and a receiver without that hand draws the default). Creating them is a later build.

## 2026-11-01 (3) — try-on follows the chosen view; sound follows page focus
- The try-on is no longer separately switchable: a photo view (Photo + puppet / + skeleton) shows my live camera picture behind the puppet, any other view shows the puppet alone on the dark background. The puppet is always drawn because the items are what is being tried.
- Sound pauses with `AudioContext.suspend()` when the page is hidden, blurred or put away, and resumes when visible and focused. One switch pauses music, loops and effects together and keeps the music position; mute/volume state is never touched.

## 2026-11-01 (4) — nail side, arena music, stats
- **Facing is measured, not guessed.** Palm vs back comes from the landmarks' turn direction plus MediaPipe's hand label (swapped, because the frame is not mirrored). It is computed where the camera is (the sender) and sent as `bk`; a receiver cannot re-derive it from landmarks alone (a left palm and a right back look the same in 2D). Unknown = draw everything (no regression for the simulator and older pictures).
- **Sides are item data.** Nail polish is always the back; other items say `side` (default both). A tattoo on the palm only shows when the palm faces the camera.
- **Music is its own setting.** `settings.music` (0-4) beside `settings.background`; presets set both. Old clients (no `music`) fall back to the background's own track, so mixed versions still work.
- **Favourite number = most SHOWN** (the finger count held up as the pointer); the most-guessed total is shown too, as "Favourite guess". Stats never leave the phone.

## 2026-11-01 (5) — preview, colour picker, sticky zone
- The top window answers "what will my opponent see?" (the selected view); the puppet fitting answers "what am I wearing?" and is a separate pane that appears only when the top window cannot show the items.
- Colour: kept presets AND a full picker (not picker-only): presets are one evenly spread row (hue steps of 30 degrees), everything else is the native picker. The gradient switch sits first in the panel and is the only way to a second stop.
- The preview zone is sticky only while customising, inside the card, and capped at 30vh so the items stay reachable on a short screen.

## 2026-11-01 (6) — one-line colour picker, no gradients, no skin tone, sticky top block
- **Gradients removed.** One plain `#rrggbb` per category. Saved gradients keep stop A; `d`/`bd` stay *accepted* by the validators (an updated phone must not reject a not-yet-updated one) but are ignored and never stored or drawn. Chosen over deleting the fields from validation, which would have broken mixed-version matches.
- **Skin tone category removed; the Hand colour recolours the hand.** Colour is per hand (`ff-hcolors`), so switching hands never tints a neon hand with the cartoon skin colour. Hands without a `tint` (robot, paw, premade) say so instead of showing a dead picker. The old skin-tone colour migrates to the cartoon hand. Rings and gloves were given tints so every chip has a picker.
- **One picker above the grid**, switching with the chip; presets cut to 11 basic colours on one line. The Hand category shows a hint instead of duplicating the hands that live in "Choose your Hand".
- **Single-preview rule** (the double-preview bug): live camera showing the selected view > swaying puppet (puppet view, camera off) > static view picture (skeleton view, camera off). Never two panes. The old second "puppet fitting" pane beside the live camera is gone.
- **Sticky top block** = preview, Choose your Hand, colour picker, chips (preview capped at 24vh so short phones keep room for the cards); only the item cards scroll under it. Done (camera off) is a small corner button in the preview. Item groups and Choose your Hand are horizontal scrolling rows.

## 2026-11-01 (8) — skeleton styles, saved looks, favourites
- **Skeleton styles are code, not catalogue items.** They are only a way to draw 21 joints, so they live in `layers.js` / `drawBones` with an id list; the wire field `ss` is validated by shape (1-12 lower-case letters), not against the list, so a newer phone's style never gets a picture refused (unknown = Classic). One shared colour, as asked ("the picker applies to the selected style").
- **Hands moved into the Hand category** and the lobby lost its hand/skeleton rows: customising lives in one place. The lobby keeps the view choice only.
- **Looks are plain data re-validated on every read and apply**, using the same cleaners as the network (stack, colours, intensity, style id). A look can never wear a locked or unknown item or exceed the stack limit.
- **Favourites replace the "remembered lobby choice".** The lobby override is for that match only; the old `ff-bg`/`ff-music` values seed the favourites once. Default song is "none" so existing players do not suddenly get menu music.
- **App-wide scene = the existing #stage.** Match screens (lobby, game, result) keep their own background/music; every other screen uses the favourites. The page-focus pause works on the whole audio context, so it covers menu music too.
- **Scroll reset after the rebuild** (and snap off for a moment): setting scrollLeft before replacing the cards was re-snapped by the browser.

## 2026-11-02 (10) — in-app colour picker, editable looks
- **Hand-built picker instead of the native input.** The native input always pops the browser's own dialog (unstyleable, and an extra step). A hue slider + saturation/brightness square is ~60 lines of maths (colorpick.js) and no dependency. Chosen over a wheel: two simple controls are easier to use with a thumb and need no trigonometry on touch. The panel floats (absolute) so the sticky block keeps its height; Done is optional because dragging already applies live, and an untouched Done changes nothing so opening the picker can never silently set a colour.
- **No change to what is stored or sent**: the picker only ever produces `hsvToHex` output, which then goes through the same `cleanColor` / validators as every other colour.
- **Looks: one ✎ per look, actions in a strip** rather than three buttons on every chip, to keep the pinned row compact. Update keeps id, name and position so a look is tweaked in place.


## 2026-11-02 (13) — generated hands, hue-shift, webbing
- **Hands drawn by a program (`js/generated.js`)**: Geometric (`gc`) and Painting (`sd`). The program only emits an ordinary skin that goes through the same `parseSkin` checks, so the wire carries just a validated integer that picks the shapes, never shape data. Same number = same hand on every phone. Chosen over sending skins or images: tiny, safe, deterministic.
- **Painting seed**: each phone makes its own at match start and sends it with every picture, so no extra message or agreement step is needed; the opponent draws my painting from my seed.
- **Hue-shift instead of "no picker" for fixed-colour hands**: rotate hues relative to the hand's dominant hue and gently tint greys, so the design stays but the colour is the player's. Per-hand memory reuses `ff-hcolors`.
- **Webbing as side fins on finger segments**: parts can only draw in their own space, so a true membrane between two parts is impossible in the format. Fins ride the fingers and meet when fingers are close; wide spread leaves gaps. A real membrane needs a rig extension.
- **Hotdog fingers**: width and overshoot are the only levers the format gives; length stays bound to the landmarks.


## 2026-11-02 (14) — ad-locks only, membrane, extension, sand
- **No money in the app.** `purchase` is removed from the valid unlock methods and no item data carries a price; every locked item is an ad-lock. Chosen over keeping "Buy" as data that the UI hides, so a future change cannot quietly re-add a paid path. `js/unlock.js` stays the one replaceable provider (ad SDK later).
- **Web = a skin-level membrane computed from landmarks**, not shapes in a part's space. A part can only draw in its own space, which is why fins gapped; the membrane needs two fingers' landmarks, so the rig builds it (`webGeometry`) and the skin only says colours, `reach`, `scallop`. Gaps: three (no thumb).
- **Fingers past the tip = repeat the hand's own links, droop in screen space.** The extension re-uses the worn hand's `_mid`/`_tip` shapes, so it matches any hand and any recolour with no extra art, and an item (`longfingers`) needs no shapes. Droop turns toward screen-down (that is what a viewer reads as gravity). It is drawing only; counting reads landmarks and never the rig.
- **Sand's swarm lives inside the particle system**, so the 90/6 caps are enforced in one place (a swarm of 60 + shed grains <= 90). Shake detection needs a SUSTAINED spike (0.15 s) so one bad tracking frame cannot crumble a hand. No wire change: opponent pictures are stills.

## 2026-11-02 (15) — dynamic items, length-awareness, hook hand, physics, idle animation
- **Dynamic = squash toward a pivot + hide with hysteresis**, driven by a per-finger stretch measured from the landmarks (not by the finger-count code). Flicker was the side flag flipping, so the side is held for 6 frames and the "shown" flag has an on/off gap. Chosen over smoothing the drawing alone because the flag itself was the problem.
- **Length-aware by re-targeting shapes, not scaling art**: tip shapes ride the last extension link, mid shapes the real tip and inner links. No item needs two versions.
- **Hook as a hand with dynamic overlays** (not an item): the brief wanted one hook per raised finger, which is exactly "an overlay per tip that follows the finger".
- **Physics is a spring chain with projected velocity**, in the live loop only. A position-constraint integrator that kept the constraint's velocity exploded on a one-frame jump; dropping the along-link velocity keeps links rigid and stable.
- **Idle animation is data on shapes (`anim`) with a clock held by `HandDynamics`**; stills never animate; reduced motion and slow phones freeze it. Generated hands animate without consuming random numbers, so the same seed still gives the same hand on every phone.
- **Flame uses the existing particle system at its cap** (4 emitters of the 6, ~112/s) rather than a bigger budget; the static look covers reduced motion.
- **Removed**: Chrome skeleton (hand), Blade fingers (became Long claws; old id mapped), old nails-item hook (now a hand).

## 0.2.57 — Separate live score inputs from capture presentation

- Preserve gameplay inputs when their optional photos fail validation or decoding. Draw the recorded pose first and upgrade to a photo only after a successful decode and when privacy permits.
- Preserve a bounded puppet-only history in private reload checkpoints. Keep captured photos in match memory.
- End inactivity via the result screen and retain actual damage totals. Identical settings packets must not invalidate Ready on rematch.
- Test two independent controllers over native WebRTC alongside the scripted timer and camera suites. Report any synthetic clock, camera, display, signalling or transport limits with the results.

## 0.2.58 — Keep the lightning event separate from regular turns

- Negotiate Lightning Round support through the existing live capability exchange. Derive its insertion from the active finger-range rules. Keep the normal round counter and idle streak independent.
- Commit a salted gesture before exposing its reveal and require matching tickets and acknowledgements. Keep rendering, media and audio outside the scoring transition.
- Preserve a photo-free checkpoint for recovery. Keep regular score submissions compatible with the deployed Worker. A lightning-damage match needs server transcript support before it can be confirmed online.

## 0.2.59 live preview and Lightning presentation

- The match preview draws the video backing and puppet in one canvas using the same source dimensions and mirroring rules as captures. It keeps the existing media stream and detector lifecycle. Native video is the fallback if a frame cannot be drawn.
- A fresh, stable gesture is committed with its acquisition timestamp before capture or conversion. The round locks once and has an authored puppet fallback if a frame is unavailable. A recognised gesture during the chant or with insufficient stable frames is not a submission.
- Lightning protocol capability 2 adds the longer synchronized timing. Mixed versions keep ordinary rounds. The client-owned authority applies a result once, and the finishing impact presents that health change later. Camera failure, audio failure and missing images cannot extend the deadline.

## 0.2.60 Quick Emotes transport and presentation

- Send fixed catalogue IDs with the room ID, screen, sender seat, event ID and sent time. Validate against the active peer room, enforce a local and inbound cooldown, and expire transient events after two seconds.
- Reuse equipped puppet appearance and the existing fighter rig. Gesture poses originate from authored client-side data. The link carries a bounded appearance description, without camera material or arbitrary speech.
- Keep reactions outside saved match state, scoring, retries and reconnection. Clear visible reactions on disconnect, background and screen changes. Use short text during major normal combat announcements, and let Lightning take priority.

## 0.2.61 match presentation and results replay

- Camera frame styling consumes the existing readiness, input and reveal events. CSS applies the fade and effects around the mounted feed. The player remains in charge of camera permissions and the existing round clock remains in charge of readiness deadlines.
- Replay starts at Round 1 on results entry, advances once in chronological order and ends at the last card. Lightning cards have a longer hold. Scroll input cancels playback for that results visit. The pinned player labels use the existing fighter rig and cosmetics.
- The victory catalogue uses whitelisted fighter-look IDs, with Champion as the default for older profiles. Defeat poses are contextual. Result animations, replay and emotes stay outside scoring. Scored random results retain the connection for emotes until a player leaves. Forfeits free the seat, and the results picker can still show local reactions.
- Laddered audio cues use the match presentation timestamps. Arena music and effects have separate persistent toggles under the existing master sound control.

## P01 — Pre-release isolation and completed-round recovery

- Disable photograph generation and rendering for network play during Phase 1. Treat a private room code as an invitation to a room. Re-enable private photographs only when verified friendship and explicit bilateral consent are implemented. Preserve local CPU photographs and the saved appearance preference.
- Preserve a completed, health-based knockout in private reload checkpoints for regular rounds as well as Lightning. Isolate stats writes and results visuals from the terminal transition. Live peers still own their local checkpoints.
- Keep the current Android application ID and existing development signing. Reserve production signing, package decisions and publication for their release phases.
- A lost resume confirmation can leave the two ends with different connection state. Retry on the current connection and re-acknowledge the already authenticated seat without running match restoration a second time.

## P02 camera privacy

- Photo + Puppet in a live private room records the signed-in sender's sharing preference after the first-use explanation. Receiving is a separate preference. Both default off. Offline camera selection uses its existing setting.
- Live private photo authorization requires registered accounts, authenticated match seats, accepted friendship and two matching ephemeral public keys. The Worker issues short directional leases and defaults to disabling the feature globally. No snapshot or private key goes to Worker storage.
- Photos use a separate encrypted data-channel packet after a locally resolved reveal. The match ID, round ticket, seat, both preference revisions and snapshot protocol version are authenticated. Reconnect creates fresh keys. Revocation clears photo buffers and returns rendered photo slots to their synthetic hand.
- Keep synthetic gameplay protocol 2 for compatibility. Photo capability 1 requires the new code on both devices and the updated Worker. Unverified private rooms, random matches and asynchronous matches use only synthetic remote hands.
- Local Cloak camera sampling is permitted offline and while the local sender has a private sharing lease. Synthetic Chameleon uses approved asset colours and arena camouflage. Ghost uses its approved translucent hand asset. Photo sharing remains disabled until its release and age-policy gates are reviewed.

## P03 authority and security

- Use Worker plus D1 for the first authoritative protocol. The CAS revision and terminal trigger keep state and the leaderboard row atomic. Persist bounded gameplay transitions without camera, landmarks or animation traffic. Reevaluate a SQLite Durable Object for per-match serialization, alarm-driven progress and push updates after measuring staging polling and recovery.
- Staging protocol 1 handles authenticated readiness, normal and Lightning commitments, range checks, scoring, server timeouts and terminal recovery. A missing commitment counts as no input. A committed player who withholds the reveal forfeits, and both withholding produces no winner. Idle readiness does not create a ranked win. Strictly separate legacy transcripts and the new authority.
- The app and protocol migration remain pending. Registered and guest login pathways keep their existing user experience. New private checkpoints bind to the account. Deployed account storage and legacy ownerless checkpoints need separate migration.
- Preserve random relay-only ICE and the private direct/relay policy. The patched vendor receive path caps frames and BinaryPack containers. A later upstream replacement should retain these checks and rerun the native and malformed-frame fixtures.
- Release artifact exports disable simulator and debug entry points. Use the debug APK for local tooling and `node tools/public-web.mjs` for the local web release export. Neither action grants production deployment approval.

## P03B — Peer-driven play and £0 recurring infrastructure target

This supersedes the P03 live client authority migration. WebRTC owns live input, deadlines, scoring and recovery. Keep the P03 Worker implementation dormant and leave its feature switch off. Cloudflare retains account, friendship, invitation, matchmaking and relay admission, peer-confirmed results, moderation and asynchronous features. Normal peer commitments and reveals require no Worker calls, and live asynchronous checkpoints are sent only at an attempted handoff. Peer confirmation does not prove fair competitive play or a physical gesture.

Random play requires relay and stays synthetic-only. A room-code private match can start directly without account or relay services. Tracked invitations and resumes may request match-bound relay credentials. Keep production photos off. Snapshot v2 separates sender-direction keys using HKDF and falls back to synthetic hand rendering with older snapshot peers.

Zero recurring cost takes precedence over admission volume. Keep billable TURN disabled until the owner accepts the residual financial risk. The protective Worker budget is not a provider spending cap. Use free quotas and graceful rejection rather than paid provisioning. Existing switches, report moderation and the operator CLI require a separately approved staging configuration.

## P04 — Distribution identity and third-party notices

Use Phoenix Padzler Labs, Finger Fight, and the approved support address in
distributed About/notice surfaces. Keep package ID, existing hosting and passkey
origin pending separate approved migration. Stage only the game-shell export
for a future site deployment. Preserve diagnostic tooling in debug builds and
strip the gesture simulator from release exports. The notice file covers
third-party work and establishes no new licence for Finger Fight itself.

## P04 closure decisions

Keep the existing GitHub repository, identifiers, Workers account and subdomain. Use Phoenix Padzler Labs and its approved support address on public surfaces. Keep live authority and production photos disabled. Isolate stage browser, API, D1, private room namespace and Android package. Workers Free and the Realtime allowance were confirmed by the owner. The absence of a Realtime hard spending limit means staged relay activation requires separate approval. P05 school pilot will use a separate review before enrolment.

## 0.2.68 presentation and audio

Keep scoring and peer commitments unchanged. The host offers a five-second
Lightning window only when the peer advertised support, and includes the
selected duration in the round message. Old peers retain the three-second
window. CPU pause shifts local deadlines and does not affect online match
timing. Use packaged offline voice clips and original procedural music
with independent local audio buses. Results editors do not send rematch
messages.

## 0.2.69 setup and audio

Keep the launch arena separate from the explicit gameplay setting. Random
gameplay is the first-run preference. Preserve old selections, including an
explicit silent soundtrack. Remove the rejected Flite recordings from staged
packages. Keep the Off control and provide recorded audition clips separately.
Use native lifecycle as the Android background signal, and let trusted browser
interaction recover a stale focus state. Record audio graph events without
recording audio or claiming that a scheduled node is audible.

## Accepted selection

Use one accepted input for live feedback and commitment. An uncertain frame does
not clear it. A 70 ms settlement interval admits only eligible pre-deadline frames.
Still-image generation cannot invalidate the gameplay value.

## 0.2.73 RPS and appearance

Treat same-frame finger extension as primary evidence. Confirm conflicting
opposite poses without expiring an accepted selection. Keep a local appearance
choice independent of photo sharing permissions. Separate random RPS tickets
using an additive queue table; legacy tickets remain Finger Fight.

## 0.2.74 turn-based RPS

Extend the existing async point/guess phases as first/second sealed submissions.
Only the Worker reads the first submission before resolution. Keep revision CAS
and the per-device revision outbox. Store resolved rounds in an additive table.
Use a seven-day turn deadline, a 24-game admission check and bounded cleanup
of records older than 90 days past the deadline.

## Final Combo isolation

Resolve and record the result before opening the combo. Send only the sequence,
completed-step count and move name. Never send camera frames or landmarks.
Render cosmetic props and temporary rig copies without altering fighter data.

## 0.2.76 presentation and preferences

Separate standalone RPS presentation from the Lightning bonus while retaining
the shared gesture lock and scoring. CPU photos stay in volatile match memory.
Voice choice and volume use the existing local mixer preferences. Save local
host rule defaults independently by game mode; remote rules do not write them.

## Signature animation ownership

Rock and Paper use stationary casting and a separate target effect. Phantom
Slice hides the source rig only while complementary sections are displayed.
Final Strike preparation begins before its separate five-second input clock.

### Animation review and match presentation

The animation review page is staging-only and loads the same controllers as the game. Its adapter supplies local demo inputs, a review clock and independent audio toggles. Arena-specific concepts without implemented shared sequences remain clearly identified. CPU wins skip the human Final Strike challenge, and voice playback does not gate gameplay transitions.

### Baseline recovery

Publish staging source on a separate GitHub branch. Keep menu music scoped to the launch arena. A clean profile or invalid saved soundtrack uses Match arena for gameplay. Preserve valid explicit choices. Tests distinguish local appearance from remote media policy and retain the separate packet-level assertions.

### Desktop layout and standalone RPS pacing

Desktop viewers use viewport bounds and retain the existing contained camera and canvas alignment. The desktop results lane starts beside the sticky identities. A remains the provisional live standalone RPS default, B is opt-in, and changing round seconds selects fixed mode. A capability flag makes mixed builds fall back to fixed pacing. Embedded Lightning, ordinary Finger Fight and Final Strike keep their own clocks. Computer appearance and personality draw independently from gameplay randomness.

### Viewport profiles and camera recovery

Layout uses CSS viewport and pointer queries, with matching video and canvas fit and no resize-driven camera lifecycle changes. Static previews render at lobby entry and canvas restoration. The tracking loop uses separate frame and inference freshness checks. An active acquisition gets one automatic recovery and one manual retry while the existing clock continues. Previously accepted input belongs to the round and survives brief interruptions.

### Gameplay recovery

Separate cold first-frame readiness from running stream stalls. RPS retains the existing finger-extension geometry and reports current observation independently of the last accepted input. Final Strike keeps its existing 250 ms hold, 150 ms inter-step transition and six-second window. A standalone RPS challenge requires both peers to advertise named-gesture support. The winner generates the one shared sequence.

### Match startup and menu rotation

Retain the match tracker in memory for the page lifetime. Release the stream, callbacks and sampled frames at the same lifecycle boundaries. Overlap the permission probe and model preparation, and preserve the introduction and rendered-frame gate. Keep title arena rotation scoped to navigation back to the title screen and cold launch.

## 0.2.84 Final Strike observations and title preference

Use the existing RPS observation tolerance in Final Strike while requiring fresh evidence for each step. The challenge retains its own hold duration, evidence count, transition delay and deadline. Title arena pinning stores a concrete arena separately from match settings and follows that arena's soundtrack. Switching it off restores rotation on each genuine return to the title.

## 0.2.85 UI and gesture diagnostics

Keep one set of application preferences under Profile App Settings. Use explicit random-match mode selection before queue admission and remember the last mode locally. Extend the opt-in gesture trace with hand counts before and after filtering and preview composition status. Retain the current camera and recognition policy pending physical evidence.

## 0.2.86 presentation and animation handoff

Share the lobby mode button styles with random search. Keep the Start Fight action within the VS panel as the mobile lobby tightens, and use the carousel material for the full-height sticky identities and their fade. Deliver the presentation candidate before applying the separately approved animation archive.

## 0.2.87 approved combat animation integration

Use the combined P03-R7 and P04-R6 package and its stable IDs. In a compatible live match the host draws from the winning-gesture pools at round start and shares the choices with the round ticket. The winner selects the Final Strike animation after the existing challenge succeeds and sends it with the existing finish packet. The round ticket and ID determine the visual and audio seed. Previous gestures, health, and camera observations keep their existing message formats. Older peers use the existing presentation timing and effects.

Keep the reviewed visual modules and cue generators in their original namespaces. Render Earthquake against the current scenery through the stage adapter and play procedural cues on the existing effects bus. Keep Piano Drop V5 in the Studio pending staging acceptance. Ghost Hand uses the existing tracker in an explicit Studio camera preview. Live match selection requires physical camera and multiplayer acceptance.

## 0.2.88 combat presentation fixes

Scope the normal fighter shoulder-origin rules out of imported playback. The approved SVG transforms already carry their own pivot. Preserve root mirroring, the supplied move code, cue timing and intentional separation effects.

Present current camera observations independently of the accepted value and freeze the lock caption with the local reveal. Keep the existing readiness, recognition and recovery policies. Extend the portrait viewfinder offset only into available space above the safe area. Store executed animation identity in presentation history alongside the existing scored result. Clear transient combat surfaces at the handoff to Final Strike and before victory or defeat. Keep Piano Drop V5 and Ghost Hand Slap in the Review Studio.

## 0.2.89 Lightning, staging test clients and queue diagnosis

Draw from shuffled approved gesture pools on the host and send the selected IDs with the existing round message. Negotiate expanded embedded Lightning independently of the original animation capability. Keep the legacy animation path and the scoring and commitment flow.

Run staging engineering peers through the existing controller and the bundled PeerJS client. Each native child authenticates separately and samples its own input. The parent bounds the campaign, inspects permitted post-disclosure state and reports redacted diagnostics. Queue refusals, rate limiting, relay allowance and credential capacity, storage capacity and stale searches remain separate outcomes. Keep existing queue and relay settings.

- A duplicate verified-format commitment for the same round leaves the peer's existing retry timer in charge. This prevents an immediate echo of identical commits while retaining validation and retransmission.
- Engineering campaigns use stage-only passkey accounts, isolated per-match inputs, at most two concurrent matches, and a rolling 100-request budget per minute for supervisor calls. Reports are kept local. Random admission probes stop before matching or credential issuance while staging queue and relay are disabled.

## 0.2.89 multiplayer validation

Use the current authenticated fixture lifecycle and campaign pacing. Leave the three original registered fixtures pending authorized cleanup because the discarded process held their passkeys. Keep random admission and relay disabled until the owner approves an isolated staging window with dedicated TURN credentials, verified account analytics and billing dates, bounded traffic, and a tested revocation path. Run physical Android scenarios separately from the automated campaign and record the two peers' observations independently.

## 0.2.90 reconnect during round preparation

A committed-input peer retains its confirmed score on reconnect. An uncommitted round paused during camera preparation can accept a replacement ticket from the authenticated host only for the same round and mode. Re-enter normal camera preparation and require readiness again on both peers. Preserve the legacy sync path and the existing recovery path for rounds already accepting or disclosing inputs.

## 0.2.91 physical multiplayer and layout

Use the same synthetic observation for recognition and capture in the engineering opponent. The fixture supplies 21-point landmarks for each RPS hand and for counts 0–10, and passes them through the existing puppet-only snapshot path. Run the same Final Strike camera controller for interactive and campaign peers. The test controls can supply the correct pose, supply a different recognised pose, show no hand, or activate the actual Skip control. Keep the application's physical hand recognition and challenge rules.

Use screen scrolling when multiplayer notices exceed the menu height. Keep the vertical spacing of the primary actions in one grid and reserve the Create button's raised edge within its row. Contain the Hand Appearance layout at the panel, constrain the identity text, and keep the action controls intrinsic. Align results cards beyond the sticky identity and fade. Standalone RPS replay labels refer to round numbers.

Treat a signalling failure, an unaccepted lobby join, and the loss of an established data channel as separate events. Keep recovery eligibility intact after an inconclusive rejoin failure. Player-facing text describes the available action and the redacted trace keeps the technical category.

## 0.2.92 menu and live RPS presentation

Keep the title fighters decorative during room-code entry. Use the visible viewport change while the input is focused to hide the duel and pause its animation. Keep input focus and scrolling under normal browser control.

Use the existing train painting's roof coordinates, including its mirrored repeat and cover crop. The menu fighters cross each painted gap on a continuous jump and defer reversal until grounded. Keep this movement in the Midnight Express menu.

Keep gesture observation, accepted selection and committed input visually distinct. In standalone real-time RPS, Rock, Paper and Scissors divide the existing acquisition interval into thirds. Shoot is tied to the deadline used by both clients. Use existing effects because the approved voice recordings do not include the four callouts. Preserve the networking and recognition flow, embedded Lightning and Finger Fight timers.

## 0.2.93 paired combat

- Use the V9 sparring payload from `FingerFight_Sparring_Integration_Package_V9-2.zip`. Sparring keeps the catalogue's stable IDs and six stances. The optional ambient cue hook is muted in matches to keep acquisition and announcer audio clear.
- Use the 12 correct-guess attacks and eight incorrect-guess defensive exchanges from `FingerFight_Finger_Guess_Integration_V1.zip`. The guesser initiates either exchange. The pointer defends against a miss. The animation uses the already resolved result and announces one scoring event even when a combo has several choreography contacts.
- A staging-only capability gates the paired presentation for live peers. Catalogue rotation uses the shared match identifier and the number of preceding confirmed outcomes of that kind. Stance and limb variant derive from the round ticket. Sparring is seeded per ticket with local packet receipt as its initial time reference. Decorative frames use no gameplay messages.
- A single animation owner disables normal fighter animation styles while drawing the approved transforms. Cleanup restores existing SVG nodes, order, attributes, canvas layers and actor styles. A short position recovery from ambient sparring overlaps the opening frames of the resolved choreography. On interruption an already resolved hit still displays its updated health.
- V1 effects use the existing master and effects buses and stop with their owner. The imported module has no recorded audio dependencies. Piano Drop V5 and Ghost Hand Slap remain Studio-only.

## 0.2.94 presentation and late input

- Keep the Midnight Express roof projection and gap arc. The decorative controller coordinates approach, a shared exchange, separation and re-engagement. It starts a roof exchange when both actors have landed on the same wagon.
- Keep the normal combat rig and sole reference across all controllers. Use one fit based on the stage width so the approved sweep and kick poses fit without a scale change at handoff.
- Present Round, role objective and Fight during existing camera preparation and scheduled lead-in. If a late local camera leaves no lead-in, the Fight graphic can finish while acquisition is already open. Ambient choreography waits for the graphic. Standalone RPS uses its existing synchronized four-beat sequence.
- 0.2.92 and 0.2.93 use the same detector, RPS stability logic and capture-time commitment bounds. A frame enters the recognition callback after synchronous inference and preview compositing. The sampling timestamp is taken as software begins processing the video frame. Existing clocks cannot recover an eligible observation that was never processed. 0.2.94 logs capture, inference completion and processing time separately and gives the final 350 ms of acquisition priority over decorative sparring redraws. Thresholds, deadlines and the 70 ms settling period remain the same.
- Show current detections, missing hands, ambiguous reads, selected values and locked values distinctly. An expired sample cannot paint a new observation during commitment. Round-result warnings identify the affected player.

## 0.2.95 performance and audio

- Cache static geometry at the sparring mount and recompute only on stage layout changes. Use one paired pose update per paint and preserve the approved result animations and six stance definitions. The adaptive budget affects presentation only. The final 350 ms reserves capacity for input as before.
- Midnight Express and Desert Ruins share the encounter outcome, fall animation and challenger replacement. Train roof geometry controls gap traversal and the encounter moves with its wagon while the fighters engage.
- Keep 0.2.94 announcement graphics, preparation clocks and Review Studio. Use the existing banner event to enqueue an approved recording when one matches. Queue entries have a presentation expiry. New rounds, leaving the screen, reconnect, backgrounding, muting and changing voice clear the old context. Audio completion never advances a game phase.
- Keep the approved Aimee Smith, Dragon and Mr. Happy recordings. No approved files match Rock, Paper, Scissors, Shoot, Blocked, or Final Strike. Preserve the rhythmic effects and the existing Final Strike timing. Gameplay keeps the current recording inventory.

## 0.2.96 sparring, selection and portrait fit

- Keep the optimized sparring renderer mounted across exchanges. Advance the shuffled choreography with elapsed time and blend the next guard while keeping the shared deadline and final input-priority window.
- Consume only the selected gesture after a resolved win. Use the existing live round candidate IDs for compatibility. Keep the original Lightning signature family when the peer supports the earlier animation protocol. Keep Piano Drop V5 and Ghost Hand Slap restricted to the Studio.
- Use one portrait fit across combat controllers, with closer starting positions on tall portrait devices. The Low Sweep boundary guided the fit. Keep gameplay camera dimensions and the common ground plane.
- Negotiate the opening-ticket seed for private Finger Guess presentation only when both peers support it. Mixed-version matches keep the established room-based seed so compatible peers agree on the presentation.

## 0.2.97 approved FF-089 integration

- Keep the three approved V4.2 families as match-local display preferences. Use Steel Crown as the initial preference and the supplied low effects setting for gameplay pending handset profiling. Studio also exposes full quality and reduced motion.
- Share the preparation schedule only with capable peers. Local graphics, audio and asset readiness never set an acquisition or commitment deadline. An older peer keeps the original clock.
- Reuse the original WAVs and the approved OGG effects. No additional speech was provided. Results use the actual resolved move identity. The final-round title remains reviewable because existing game rules do not declare a fixed final round.

## 0.2.98 presentation recovery

- Keep camera inference and input acceptance independent of decorative preview cadence. Preserve cloak compositing and the shared match clocks.
- Keep the approved V4.2 artwork in a click-through layer above the camera and combat HUD. Negotiate the embedded Lightning rhythm and revised introduction separately from recognition and scoring.

### 0.2.99 camera readiness and presentation ownership

Camera readiness uses a recent successful inference from the active decoded stream. The local puppet overlay can skip draws without invalidating recognition. The round and current preparation attempt own startup checks. CPU retries preserve the match. Introductions schedule from the shared round start and negotiate the new cue spacing separately. Local voice playback cannot move acquisition deadlines.

- 0.3.00 uses browser video frame notifications where supported with a compatible fallback. Driver-provided capture timestamps are diagnostic. The existing selection timestamp and shared commitment rules remain authoritative.

- 0.3.01 keeps the current match inference runtime as the default pending physical comparison. The staging worker receives only one transferable frame at a time and does not alter commitment timing. The benchmark scopes model, hand-count, delegate and resolution experiments away from normal matches.

- 0.3.02 confines the one-hand 320 px match candidate to the accelerated staging URL. Pose interpolation is visual only. The guided run records actual delegate, fallback and recognition agreement alongside throughput.

- 0.3.03 uses one staged benchmark session per device. The upload grant authorizes one aggregate report for up to 48 hours. Staging D1 stores at most 100 reports for up to 30 days, with expiry applied on ingestion or CLI access. Match diagnostics continue to distinguish inference, callback cadence, visual submission and actual input.

- 0.3.04 staging permits encrypted private reveal photos only through the existing authenticated, accepted-friend match path with explicit player consent. A private room code alone grants no photo access. CPU reveal photos are local and temporary. Random and turn-based remain photo-free.
- Desktop GTX 1050 Ti with default hardware ANGLE is provisionally accepted by the owner. Mobile uses a provisional two-hand single tracker while awaiting physical comparisons.

- 0.3.05 uses one hand and a five-finger ceiling in new live play. It clears the 0.3.04 tracking cache and uses explicit staging experiments until physical measurements support a new default. A fallback or renderer failure is recorded separately from successful GPU inference.

- 0.3.06 keeps single-hand MediaPipe and explicit backend selection. Isolated delegate throughput does not select a device default. Use acquisition cadence, observation age and frame pacing in actual gameplay.
- The opt-in native Android probe returns timestamped landmarks over Capacitor. Its WebView JPEG encode, local transfer and native decode are part of the measured path. The probe never runs in ordinary matches and never sends frames to a server.

- 0.3.07 uses a single one-hand MediaPipe GPU worker for controlled isolation. Suspend Lite and staggered runs in the guided benchmark. Keep synchronous GPU recovery and opt-in native feasibility. Select a permanent backend only after equivalent physical comparisons.
- Report v2 separates the build commit, packaged web asset digest, platform and APK variant. The staged collector accepts older report v1 aggregates. Detailed controlled timings, native errors and device state stay in the locally copyable report.

- 0.3.08 keeps the existing desktop GPU path and uses an opt-in staging gameplay candidate with capped puppet backing, elapsed-time sparring cadence, and a synthetic worker warm-up. The short programme is the default lab choice. The long isolation programme remains developer-accessible.
- Preserve actual thumb counting for Finger Fight and the existing thumb-independent RPS classifier. Report the thumb and numerical count distribution independently in the short labelled passes. Do not infer accuracy from the initial A/B agreement.
- Keep the native JPEG bridge for comparison and the CameraX latest-frame pipeline as an experimental APK option. Neither is the default gameplay camera. Genuine hand observations on hardware are required before considering direct native gameplay.

## 0.3.09 CameraX gameplay rollout

A71 report `2f6e1d30-6a42-4b27-a2fb-560e93e74521` demonstrated isolated direct CameraX tracking at approximately 21.2 FPS on GPU and 13.8 FPS on CPU during continuous successful hand tracking. Visible-hand GPU inference typically took 37–47 ms. The camera sensor interval was 40.62 ms. The WebView gameplay reference reached 6.69 active FPS and 379.2 ms p95 observation age. These results justify an opt-in gameplay trial. They do not establish gameplay throughput, preview correctness or startup acceptance.

One persistent native MediaPipe instance uses a single CameraX session with a Preview and keep-only-latest ImageAnalysis. Gameplay draws fresh landmark targets independently. Any extra interpolation pass affects visuals only and is skipped when drawing is expensive. Native camera photos are local CPU reveals in Photo + Puppet mode and are requested at lock. Puppet Only suppresses the preview and local snapshots. Private and random matches remain on the WebView path, preserving the existing private photo consent and random puppet-only rules. Local Photo + Puppet appearances that sample camera pixels also use the WebView path. Native mode stays opt-in until handset gameplay measurements support a wider rollout.

## 0.3.10 CameraX optimization

Bind Preview only for a session that needs visible local camera imagery. Keep the WebView opaque whenever the native preview is hidden or released. Local photo reveals still require the authorized Photo + Puppet path. Keep the tracker and session across individual rounds. WebView recovery and multiplayer retain their existing behavior.

MediaPipe projects landmarks back into the sensor buffer. Rotate normalized XY into the upright camera image and renormalize depth against the upright width. Rotate metric world XY about its own origin. Preserve the existing front-camera mirror at presentation and reveal. Save the observation's aspect with the sampled pose so a frozen reveal stays consistent after camera changes.

Native mobile sparring reuses small fist and leg raster sprites for self-contained artwork, with vector fallback, and caps its decorative canvas density. The 30 Hz scheduler uses elapsed time and leaves approved poses and impact logic intact. Gesture delivery stays independent of puppet painting. Keep delegate selection opt-in and compare GPU/CPU at the same resolution before choosing a default.
