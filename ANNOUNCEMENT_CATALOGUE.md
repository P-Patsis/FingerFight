# FF-089 V4.2 announcement catalogue

All 45 entries are playable in the staging Animation Review Studio. Steel Crown, Voltage and Inkstrike are local match preferences. Steel Crown is the supplied review default. Each family uses its 15 original effect recordings through the existing mixer. Expanded signatures use the corresponding approved signature template and the actual executed move name.

| ID | Approved title | Gameplay event | Aimee Smith | Dragon | Mr. Happy |
| --- | --- | --- | --- | --- | --- |
| round1 | ROUND 1 | Numbered live round preparation. | Female-Round-One.wav | dragon-First-Round.wav | Round-1.wav |
| round2 | ROUND 2 | Numbered live round preparation. | round_2.wav | Second-Round.wav | Round-2.wav |
| round3 | ROUND 3 | Numbered live round preparation. | round_3.wav | Third-Round.wav | Round-3.wav |
| round4 | ROUND 4 | Numbered live round preparation. | round_4.wav | — | — |
| round5 | ROUND 5 | Numbered live round preparation. | round_5.wav | — | — |
| round6 | ROUND 6 | Numbered live round preparation. | round_6.wav | — | — |
| finalround | FINAL ROUND | Studio. Current game rules have no declared final scheduled round. | final_round.wav | — | Final-Round.wav |
| guess | GUESS THE FINGERS! | Local attacker objective after the Round title. | — | — | — |
| show | SHOW YOUR FINGERS! | Local defender objective after the Round title. | — | — | — |
| fight | FIGHT! | Final preparation cue before input acquisition. | Female-Fight.wav | dragon-Fight.wav | mr-happy-Fight.wav |
| rock | ROCK. | First beat on the RPS clock. | — | — | — |
| paper | PAPER. | Second beat on the RPS clock. | — | — | — |
| scissors | SCISSORS. | Third beat on the RPS clock. | — | — | — |
| shoot | SHOOT! | Standalone RPS commitment deadline, or embedded Lightning acquisition prompt. | — | — | — |
| hit | HIT! | Impact fallback when no paired hit title played. | — | — | — |
| blocked | BLOCKED! | Defence fallback when no paired block title played. | — | — | — |
| draw | DRAW! | RPS tie after both inputs are revealed. | — | — | — |
| lightning | LIGHTNING ROUND! | Embedded Lightning presentation before its existing input sequence. | — | — | mr-happy-Bonus-Round.wav |
| meteor | METEOR CRUSH | Legacy Rock signature. Also the approved template for expanded Rock signature names. | — | — | — |
| mummy | MUMMY WRAP | Legacy Paper signature. Also the approved template for expanded Paper signature names. | — | — | — |
| phantom | PHANTOM SLICE | Legacy Scissors signature. Also the approved template for expanded Scissors signature names. | — | — | — |
| a1 | POWER CROSS | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| a2 | DOUBLE TROUBLE | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| a3 | UPPERCUT | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| a4 | BODY BLOW | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| a5 | HOOK COMBO | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| a6 | FRONT KICK | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| a7 | ROUNDHOUSE KICK | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| a8 | LOW SWEEP | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| a9 | FLYING KICK | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| a10 | SUPERMAN PUNCH | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| a11 | TORNADO KICK | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| a12 | MARTIAL ARTS COMBO | Resolved Finger Guess hit at paired choreography impact. | — | — | — |
| d1 | CROSS GUARD | Resolved Finger Guess block at paired choreography impact. | — | — | — |
| d2 | PARRY | Resolved Finger Guess block at paired choreography impact. | — | — | — |
| d3 | DUCK & MISS | Resolved Finger Guess block at paired choreography impact. | — | — | — |
| d4 | MATRIX DODGE | Resolved Finger Guess block at paired choreography impact. | — | — | — |
| d5 | KICK CATCH | Resolved Finger Guess block at paired choreography impact. | — | — | — |
| d6 | LEG CHECK | Resolved Finger Guess block at paired choreography impact. | — | — | — |
| d7 | SWEEP ESCAPE | Resolved Finger Guess block at paired choreography impact. | — | — | — |
| d8 | PERFECT DEFENCE | Resolved Finger Guess block at paired choreography impact. | — | — | — |
| finalstrike | FINAL STRIKE! | Winner and spectator introduction before the existing challenge. | — | — | — |
| ko | K.O.! | Knockout after Final Strike ends, is skipped, or is unavailable. | Female-KO.wav | dragon-Knockout.wav | — |
| win | YOU WIN! | Local victory after K.O. and before Results. | — | Victor.wav | mr-happy-Victory.wav |
| lose | YOU LOSE! | Local defeat after K.O. and before Results. | game_over.wav | — | Defeat.wav |

## Timing

- Round 1750 ms, local role 1100 ms, Fight 1350 ms. Capable peers use the same preparation clock. Standalone RPS omits the role slot.
- Standalone Rock, Paper and Scissors each occupy one third of the existing acquisition window. Shoot starts at the existing deadline and displays for 650 ms unless replaced. Embedded Lightning retains its existing chant and acquisition durations. Its new 2000 ms title follows the 350 ms warning in preparation.
- Paired attack and defence titles start at their choreography impact. Signature names begin with the executed choreography and display up to 1950 ms. The existing combat completion schedules continue independently.
- Final Strike introduction 1630 ms, K.O. 1630 ms, win or loss 2280 ms. The Final Strike challenge clock still begins with its first eligible camera sample.

No approved voice supplies Rock, Paper, Scissors, Shoot, or Final Strike. Aimee lacks an approved victory or Lightning cue. Dragon lacks defeat, Lightning and rounds 4 onward. Mr. Happy lacks knockout and numbered rounds 4 onward. Aimee has numbered rounds 1–6. Guess and Show are intentionally effects-only. The licence and original credit records are retained in `js/announcements/`.

### 0.2.98 staging timing

The negotiated 0.2.98 opening uses Round 1750 ms, optional Finger Fight role 1200 ms, and Fight 1350 ms. Later introductions use Round 1650 ms and Fight 1250 ms for rounds 2–6. Later round numbers use 950 ms. The recorded clips informed these durations. Later Finger Fight roles remain in the ordinary match HUD. Mixed matches use the 0.2.97 clock. The embedded Lightning experiment retains the original lead-in and eligible acquisition interval. The three cues divide that interval and Shoot is scheduled at the commitment deadline.
