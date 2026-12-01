# P03B moderation operations

The match menu and results support reporting and blocking in tracked matches. The Worker derives both reporter and target from a recent active or completed match. One report per reporter/match is retained. A valid account has ten report attempts per day. Reports store the category, match/subject/reporter IDs and creation time. The cleanup sweep deletes up to 500 reports older than 90 days per run. Reports contain no free text, images, camera footage or raw hand data. Existing older reports remain in their original table pending a P05 retention decision.

Reports alone do not apply penalties. Review the available context and treat cheating claims as allegations. Blocking continues to exclude pairings and suppress future invitations through the existing service. Suspension sets a 1–720 hour restriction. Ban has no automatic end. Reversal removes either restriction. A restricted account is denied authenticated online services and new relay credentials. A peer already connected can remain connected and an already issued relay credential is governed by its own TTL and revoke policy. Guest replacement accounts remain possible.

## Isolated setup and use

1. Apply `backend/p03b.sql` to an isolated D1 database before testing. Leave production untouched. Use a fresh 32-byte cryptographically random URL-safe token supplied by the authorized operator. Store only its lowercase SHA-256 digest as the Worker secret `MODERATION_TOKEN_HASH`. The Worker route is closed when that secret is absent. Keep test and production tokens separate.
2. Set `FF_MODERATION_URL` to the authorized HTTPS Worker base. Supply `FF_MODERATION_TOKEN` through the local secret manager or protected environment. Never use a CLI argument, chat message or log for the token. Do not put it in web build flags or Android configuration.
3. Run `node tools/moderation.mjs list` for the latest 50 reports. Review privately. The output contains account and match identifiers.
4. Run `node tools/moderation.mjs suspend ACCOUNT_UUID HOURS`, `node tools/moderation.mjs ban ACCOUNT_UUID` or `node tools/moderation.mjs reverse ACCOUNT_UUID` only with operator authority. Each state change records an action and time. The tool refuses redirects to avoid forwarding its bearer.
5. To suspend operator access, remove or disable the Worker secret after approval. Do not rotate production credentials as part of this phase. Review operator attribution, appeals, child safety and evidence retention in P05.

Untracked room-code matches remain playable. Match-bound reports require a tracked online match with evidence of both participant identities. Use the existing friend/block options when only a local room exists.
