# railu (Python SDK)

Sync, **stdlib-only** (zero runtime dependencies) Python client for the railu `/v1`
REST API. Python 3.10+. Same ergonomics, money-safety rule, and contract-parity
guarantee as the TypeScript SDK.

## Install

```bash
pip install railu
```

## Quickstart — a managed buyer (the one-click path)

Declare a standing **campaign** (budget + pacing + targeting) and the managed buying
engine (**Delegate**) discovers across sellers, prices, and buys within budget.

```python
from railu import Railu, RailuError

# Railu is invite-only during the beta, sandbox keys included: use the invite your Railu contact sent you.
buyer = Railu().connect.onboard(role="buyer", invite_code="rl_inv_...", email="you@company.com")  # register → token-bound client

campaign = buyer.campaign.create(
    name="Q3 CTV prospecting",
    budget={"total": 50, "currency": "USD", "pacing": "even"},  # the sandbox caps committed spend at $100
    targeting={"formats": ["video"], "geo": ["US"], "max_cpm": 40},
)
buyer.campaign.run(campaign["campaign_id"])        # engine paces to budget
d = buyer.campaign.delivery(campaign["campaign_id"])
print(d["committed"], d["spend"], d["impressions"])
```

Prefer to drive each buy yourself? The low-level path is `media_buys.create`:

```python
products = buyer.products.list(brief={"formats": ["video"], "geo": ["US"]})
buy = buyer.media_buys.create(product_ids=[products[0]["product_id"]], budget=25)
delivery = buyer.media_buys.delivery(buy["media_buy_id"])
```

## Surface (1:1 with the `/v1` contract)

Snake-case mirror of the TypeScript SDK: `connect` (register/status/certify/promote/onboard),
`products`, `campaign` (create/list/get/run/pause/delivery), `media_buys`
(create/delivery/pacing/impressions), `inventory`, `seller` (get/set/directory/mandate/
set_mandate/log/deals_respond), `buyer` (mandate/set_mandate/log), `property`, `deals`,
`proof`, `trust`, `radar`, `curator`, `creatives`, `settlements`, `payouts`, `webhooks`,
`diagnostics`, `execute` and `verify_receipt` (a trade and its signed receipt), `hello`, `health`, `openapi`,
`openapi_core`. See `examples/` and [api.railu.ai/llms-full.txt](https://api.railu.ai/llms-full.txt).

**Every other operation** in the contract has a method too, named after its `operationId` in snake case
(`listDeals` → `client.list_deals()`, `getIncrementality` → `client.get_incrementality(media_buy_id)`): path parameters
in order, query and header parameters as keywords, a request body as `body=`. They are generated from the contract
(`railu/_ops.py`), so the client covers all of it. For anything newer than your installed version:
`client.request("GET", "/v1/deals")`. The contract: [api.railu.ai/v1/openapi.json](https://api.railu.ai/v1/openapi.json),
or the small one an agent reads first: [api.railu.ai/v1/openapi-core.json](https://api.railu.ai/v1/openapi-core.json).

## Errors, resilience, money safety

Every non-2xx raises `RailuError(status, code, message)` where `code` is the API's own
machine code. The bearer token is sent only as an `Authorization` header — never in a URL,
query, log, or exception. Idempotent GETs retry once on `429`; **writes are never retried**
(no double-spend). A network/timeout error propagates as the stdlib `urllib` error (not
`RailuError`), so an outage isn't masked. `execute` returns 200 with `cleared: false` on a
no-bid / trust block — inspect `cleared`.

## Types

Response types (`Product`, `MediaBuy`, `Delivery`, `Pacing`, `AgentView`, …) are stdlib
`typing.TypedDict`s in `railu/_schema.py`, matched to the OpenAPI contract by
`tests/test_parity.py`. After a contract change: `python3 scripts/gen_schema.py && python3 scripts/gen_ops.py`
(standard library only); the parity tests fail until both files match the contract.

## Tests

```bash
cd sdk-python && PYTHONPATH=. python3 -m unittest discover -s tests -v
```
