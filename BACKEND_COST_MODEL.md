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
