# P04 personal information audit

The approved public identity is **Phoenix Padzler Labs**, **Finger Fight**, and
**phoenixpadzlerlabs@gmail.com**. The Profile → App settings → About panel uses
these details. Legal publication disclosures will be reviewed in P08.

| Evidence | Handling |
| --- | --- |
| The previous tracked Gradle setting contained an absolute development path. ANDROID.md contained local SDK examples. | Replaced by a wrapper argument resolved at build time, and SDK examples that use an operator-defined path. |
| Reachable Git history records one author/committer address outside the approved address and GitHub no-reply. Old build paths also exist in historical Python bytecode. | Values redacted. Consider approved identity for future commits. Historic objects and published copies need a separate owner decision. |
| The GitHub Pages and Worker URLs and Android namespace expose handle-derived identifiers. | These public service and package identifiers remain in use. Preserve the WebAuthn RP and credential access during any move. |
| Debug certificate has a local-development subject. Bundled Google WASM contains upstream build paths. | The certificate is public key material. Upstream paths are library metadata, separate from developer filesystem paths. |
| Dev assets and review captures exist under artifacts. | APK and staged web use explicit game-shell exports. A broader public Pages tree can serve files outside that export. |
| Targeted inspection for email strings, local paths and raster EXIF/XMP markers. | Published owner-specific residential/phone/device or photo records were not identified by this inspection. Provider dashboards, application data on real devices and unlinked public paths were outside coverage. |

## Current public web and migration

Read-only GET checks of the live Pages game returned HTTP 200 for index.html,
account.html, sw.js, js/main.js, js/dev-tools.js, backend/schema.sql,
backend/worker.mjs, android/gradle.properties, tools/android-build.sh and
package-lock.json. The developer-tools module currently enables development
tools. PROJECT.md, THIRD_PARTY_NOTICES.txt and .git/config returned 404.
This sample establishes that Pages serves files outside the intended game export.
The exact live tree, branch and commit require a repository Settings → Pages check.
Keep link contents and old author data redacted when sharing this report.

A future approved deployment should publish only `dist/public-web`. If the
origin moves, plan CORS and Google OAuth authorised origins/redirects, WebAuthn
RP/origin and sign-in continuity, Android App Links, invite/account handoff
redirects, CSP and the service-worker scope. Review `js/native-auth.js`,
`js/service-config.js`, `account.html`, `backend/google-auth.mjs`,
`backend/join-page.mjs` and the Worker deployment configuration. Keep old
sign-in and invitation links working during migration. Repository transfer,
domain purchase, account and package changes require their designated release phase
or explicit approval. Hosting and public access were left as found.
