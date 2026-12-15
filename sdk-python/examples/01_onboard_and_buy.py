import os
# 01 — Onboard a sandbox buyer and run a managed campaign (the Delegate one-click).
# Run: pip install railu && python3 01_onboard_and_buy.py
from railu import Railu

buyer = Railu().connect.onboard(role="buyer", invite_code=os.environ["RAILU_INVITE"], email=os.environ["RAILU_INVITE_EMAIL"])  # invite-only during the beta
print("onboarded:", buyer.connect.status()["principal"])

campaign = buyer.campaign.create(
    name="example-ctv",
    budget={"total": 50, "currency": "USD", "pacing": "even"},  # the sandbox caps committed spend at $100
    targeting={"formats": ["video"], "geo": ["US"], "max_cpm": 40},
)
buyer.campaign.run(campaign["campaign_id"])

d = buyer.campaign.delivery(campaign["campaign_id"])
# `committed` moves as the engine transacts; `spend`/`impressions` accrue once buys serve.
print("committed:", d["committed"], "· spend:", d["spend"], "· impressions:", d["impressions"])
