"""Epic 148 P1: a deal record signed the way Railu signs it verifies in Python, with the hash the server computes."""
import copy
import json
import pathlib

from railu import verify_deal_record

FIX = json.loads((pathlib.Path(__file__).parent / "deal-record.json").read_text())


def test_valid_with_the_servers_hash():
    v = verify_deal_record(FIX["answer"], FIX["jwks"])
    assert v["valid"] is True
    assert v["hash"] == FIX["hash"]
    assert v["version"] == 1


def test_a_changed_price_fails():
    a = copy.deepcopy(FIX["answer"])
    a["record"]["pricing"]["cpm"] = 12.49
    assert verify_deal_record(a, FIX["jwks"])["reason"] == "bad_signature"


def test_unknown_key_and_bad_shape():
    a = copy.deepcopy(FIX["answer"])
    a["signature"]["kid"] = "k9"
    assert verify_deal_record(a, FIX["jwks"])["reason"] == "unknown_kid"
    b = copy.deepcopy(FIX["answer"])
    b["record"]["version"] = 2
    assert verify_deal_record(b, FIX["jwks"])["issues"] == ["version_without_prev"]
