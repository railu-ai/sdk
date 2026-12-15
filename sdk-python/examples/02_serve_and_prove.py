import os
# 02 — Prove an impression neutrally with the Proof block: mint -> fire the tag -> read the truth.
# Run: pip install railu && python3 02_serve_and_prove.py
import urllib.request
from railu import Railu

client = Railu().connect.onboard(role="seller", invite_code=os.environ["RAILU_INVITE"], email=os.environ["RAILU_INVITE_EMAIL"])  # invite-only during the beta

m = client.proof.measure()                          # mint -> iid + ready-to-fire /track tags
urllib.request.urlopen(m["tags"]["impression"])  # fire from where the ad actually rendered

truth = client.proof.get(m["iid"])                  # neutral, exactly-once confirmation
print("status:", truth["status"], "signal:", truth.get("signal"))
print("report:", client.proof.report())
