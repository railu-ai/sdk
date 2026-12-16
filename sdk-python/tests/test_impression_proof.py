"""Epic 136 P2: a real impression proof (made by the worker's own code) checks out offline; a changed row does not."""
import json
import pathlib

from railu import verify_impression_proof

FX = json.loads((pathlib.Path(__file__).parent / "impression-proof.json").read_text())


def test_real_proof_verifies():
    r = verify_impression_proof(FX["proof"], FX["jwks"])
    assert r["leaf_ok"] and r["path_ok"]
    assert r["signature_ok"] in (True, None)  # None: cryptography not installed
    if r["signature_ok"]:
        assert r["verified"]


def test_changed_row_or_head_fails():
    row = json.loads(FX["proof"]["row"]); row["price_micro"] = 1
    assert verify_impression_proof({**FX["proof"], "row": json.dumps(row)}, FX["jwks"])["leaf_ok"] is False
    seg = {**FX["proof"]["segment"], "head": {**FX["proof"]["segment"]["head"], "root": "0" * 64}}
    assert verify_impression_proof({**FX["proof"], "segment": seg}, FX["jwks"])["path_ok"] is False
    assert verify_impression_proof({**FX["proof"], "sealed": False})["reason"] == "not_sealed"
