# P03 backend operating-cost model

Planning figures in USD per 30-day month, excluding tax, push provider costs, external signalling, incident surges and logging. Rates checked against Cloudflare documentation on 2026-12-01.

## Assumptions

- Two match participations per DAU per day, or approximately one four-minute match per DAU. Nine events per match including one Lightning phase.
- 100 Worker requests, 400 D1 rows read and 300 D1 rows written per DAU per day. This models commits, reveals, polling, account/queue traffic and quota writes. It is a planning estimate and has not been profiled on deployed D1.
- Average Worker CPU 2 ms per request. Approximately 6 KB of live state and indexes per match at a 30-day rolling snapshot retention target. Account, history and quota storage can add cost.
- Mean relay egress 0.35 MB per match averaged across always-relayed random games and private direct/relay games. Photo sharing is off. Protocol and TURN overhead are included in the estimate. Replace this estimate with measured staging traffic.
- Durable Objects currently contribute $0. A hibernating per-match object would improve wake-up timers and fan-out, with an extra request and storage compute meter. SQLite DO has 100,000 requests/day free. On paid, 1M requests/month and 400,000 GB-s/month are included before request and duration overages.

| DAU | Worker requests/month | D1 reads / writes per month | Live storage | TURN/month | Estimated paid total |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 0.3M | 1.2M / 0.9M | 0.018 GB | 1.05 GB | $5.00 |
| 1,000 | 3M | 12M / 9M | 0.18 GB | 10.5 GB | $5.00 |
| 10,000 | 30M | 120M / 90M | 1.8 GB | 105 GB | $51.60 |
| 100,000 | 300M | 1.2B / 900M | 18 GB | 1,050 GB | $965.65 |

Workers Free allows 100,000 requests/day and D1 Free allows 100,000 writes/day and 5M reads/day. Under these assumptions the first row fits on the Free plan and 1,000 DAU exceeds its D1 write quota. Paid Workers starts at $5, with 10M requests and 30M CPU-ms included. D1 includes 25B reads, 50M writes and 5 GB storage per month on Paid. TURN currently includes 1,000 GB and then costs $0.05/GB. The 100,000-DAU projection exceeds one paid D1 database’s 10 GB cap at the modeled retention. It requires partitioning or shorter retention before the traffic can be served. A single D1 database also needs throughput testing well before that point.

Use Cloudflare alerts for early detection and inspect request counts, CPU, queries, pushes and TURN separately. Workers spending limit can block further invocations at its configured request/CPU charge threshold and can affect the entire account. It does not cap D1, Durable Objects or TURN. The existing TURN service admission cutoff and credential revocation are app-level controls with analytics lag. Configure credential-slot ceilings, provider quotas and emergency switches. Pause new queue joins and TURN issuance if metered rates exceed projections. Kill switches themselves do not eliminate ingress costs. No production test traffic was generated.

Sources: https://developers.cloudflare.com/workers/platform/pricing/ · https://developers.cloudflare.com/d1/platform/pricing/ · https://developers.cloudflare.com/d1/platform/limits/ · https://developers.cloudflare.com/durable-objects/platform/pricing/ · https://developers.cloudflare.com/realtime/turn/faq/

## P03B superseding launch model — peer play and £0 target

The paid projection above is historical. Normal and Lightning peer rounds now require no scoring backend requests. The P03 authority remains dormant. `node tools/p03b-measure.mjs` measures real Worker handlers using local SQLite. It reports returned rows and statement changes instead of provider-billed reads, index updates or storage. A paired search with one poll each used 10 Worker requests and two simulated leases. Two result confirmations added two requests. Lobby idle uses no queue polling. An idle menu inbox refresh uses two requests at up to one refresh per minute for signed-in players. Session mix matters more than game length.

Inputs for the planning matrix are 2 base Worker requests, 8 D1 billed-read proxy rows and 4 write proxy rows per DAU/day. Each match participation budgets 8 Worker requests, including account checks and potential result-status reads, 80 read proxy rows and 40 write proxy rows. These are conservative budgeting inputs relative to returned/changed-row counts in the short isolated fixtures, and are not billed measurements. One match has two participations. Use 0.20 MB per relayed match including estimated overhead. Use 4 KB per completed match across a modeled 30-day retention and 3 KB per DAU of profile storage. That storage horizon is a planning assumption, not a production deletion policy. Excludes notifications and exceptional abuse.

| DAU | 2 matches per player/day (requests/writes) | 5 matches per player/day | 10 matches per player/day |
| ---: | ---: | ---: | ---: |
| 100 | 1,800 / 8,400 | 4,200 / 20,400 | 8,200 / 40,400 |
| 500 | 9,000 / 42,000 | 21,000 / 102,000 | 41,000 / 202,000 |
| 1,000 | 18,000 / 84,000 | 42,000 / 204,000 | 82,000 / 404,000 |
| 5,000 | 90,000 / 420,000 | 210,000 / 1,020,000 | 410,000 / 2,020,000 |
| 10,000 | 180,000 / 840,000 | 420,000 / 2,040,000 | 820,000 / 4,040,000 |

Figures above are daily. Under these assumptions maximum DAU at two/five/ten matches per player per day is:

| Resource | 2 | 5 | 10 |
| --- | ---: | ---: | ---: |
| Worker 100,000 requests/day | 5,555 | 2,380 | 1,219 |
| D1 5M rows read/day | 29,761 | 12,254 | 6,188 |
| D1 100,000 writes/day | 1,190 | 490 | 247 |
| D1 5 GB modeled storage | 40,650 | 16,501 | 8,291 |
| 700 GB monthly TURN at 50% relayed | 233,333 | 93,333 | 46,666 |
| 700 GB monthly TURN at 100% relayed | 116,666 | 46,666 | 23,333 |

At 0% relayed this model consumes no TURN traffic. At 50%, halve the all-relay traffic, with all-relay monthly usage equal to `0.003 × DAU × matches per day` GB. D1 writes are the first platform quota in this model. The configured issuance cap can bind much sooner than bandwidth: 1,000 monthly credentials can support at most about 500 two-credential admissions if nothing renews. Keep admission low while measuring. The lowest-cost improvements are to avoid lobby polling and repeated lease issuance, prefer direct connections for private play, reduce and deduplicate unnecessary account writes and keep long waits adaptive. Rate limiting and graceful shutdown precede any consideration of paid capacity. See FREE_TIER_OPERATIONS.md for the provider controls.

## P04 closure cohort estimate

1,000 DAU × five match participations = 2,500 paired matches per day if every participation becomes a match. The P03B local SQLite fixture measured 44 changed rows including two result confirmations, which projects 110,000 logical changes/day. That already exceeds the Workers Free D1 ceiling of 100,000 writes/day before indexed writes, quotas shared with other traffic, or abandoned searches.

This pass avoids refreshing healthy connected queues, preserves renewal close to expiry, collapses the second acknowledgement and its pair-state transition, and skips duplicate cleanup before ready. The match endpoint also no longer rewrites the queue lease on every request. The same fixture measures 40 changed rows (33 admission, 7 result), 12 requests, and 119 SQL statements. That projects 100,000 logical changes and 30,000 baseline API requests/day. These are SQLite fixture counters. D1 counts physical writes including relevant indexes. Real TURN reservations, cancelled searches, accounts and repeated loads are extra. Full random capacity for the cohort remains unverified and over quota in this model.

The staging setting is 160,000 credential reservations per monthly window. At 30 days, two fresh credentials per fully relayed match would be 150,000 monthly issues before retries. The credential cap is a secondary backstop. The 20 active-credential slots allow roughly ten new two-seat fully relayed admissions per credential interval at saturation, with effective throughput affected by the mint reserve and expiry. Simultaneous class arrivals should use supervised staggered private rooms and CPU practice. Measure D1 metrics at peak and keep relay/random opt-in and bounded before inviting all schools. Source: [Cloudflare D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).
