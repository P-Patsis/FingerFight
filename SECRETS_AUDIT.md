# P04 credentials and secrets audit

Reviewed tracked files, reachable Git blobs, local release input names, baseline
and candidate archive contents, and the staged web tree. The pattern scan
reported file/category counts only. It covered PEM private-key markers, common
GitHub/OAuth credential shapes, credential-bearing URLs and likely literal
assignments of several high-risk credential names. Review is bounded by those
patterns and cannot rule out encoded, opaque or deleted credentials or files in
unfetched refs and external systems.

| ID | Severity | Evidence and disposition |
| --- | --- | --- |
| P04-S01 | Informational | The Google client configuration used by the Android build is ignored. Firebase application IDs, restricted client API keys and OAuth client IDs are client configuration. The native archive necessarily includes generated client configuration. Verify provider restrictions before rollout. |
| P04-S02 | Informational | Server credential references in Worker code use environment bindings for OAuth, FCM, TURN and moderation. No confirmed production secret was found by the scoped scan. Values and dashboards were not accessed. |
| P04-S03 | Low | Development APK is signed with the existing ignored local debug keystore. The APK distributes its certificate, not the private key. The documented default debug-signing password confers no production privileges. Keep the same key for local upgrades and keep production signing separate. |
| P04-S04 | Medium | Git history includes legacy developer identity metadata. Current packaging only includes selected shell paths. Added ignore rules for dotenv, Worker local overrides, private-key material, key properties and common service-account file names. |
| P04-S05 | High | The existing Pages site serves backend/source files and a developer-enabled script. The local production export has a restricted shell and strips simulation input. Public deployment remains pending. |

If a verified exposure is discovered, revoke affected GitHub/Cloudflare/TURN
tokens in the provider dashboard and issue scope-limited replacements. Replace and
disable the exposed service account key in Google Cloud IAM, or reset the OAuth
secret in Credentials after updating the Worker secret binding. Invalidate affected
sessions or moderation secrets and review access logs as appropriate. Coordinate
signing compromise with Play App Signing rather than generating a replacement
ad hoc. None of these actions was indicated by a confirmed current secret finding.
