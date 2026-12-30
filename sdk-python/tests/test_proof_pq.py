"""Epic 155 P4 (20 Dec 2026): the Python SDK checks Railu's ML-DSA-65 signature through a caller-supplied verify function.
The stub records what it is handed, so the test proves the SDK passes the exact signature, canonical bytes and key."""
import base64
import json
import unittest

from railu.proof import _canonical, verify_deal_record

B = lambda b: base64.urlsafe_b64encode(b).decode().rstrip("=")  # noqa: E731
RECORD = {"schema": "railu.deal-record/1", "deal_id": "deal_1", "version": 1, "seller": "s", "buyer": "b", "issuer": "railu", "terms": {"cpm": 8}}
PUB, SIG = b"\x01" * 1952, b"\x02" * 3309
JWKS = {"keys": [{"kty": "AKP", "alg": "ML-DSA-65", "pub": B(PUB), "kid": "pq-1"}]}
SIGNATURE = {"alg": "Ed25519", "kid": "ed-1", "sig": "AA", "pq": {"alg": "ML-DSA-65", "kid": "pq-1", "sig": B(SIG)}}


class PostQuantumTests(unittest.TestCase):
    def test_hands_the_verifier_the_exact_bytes(self):
        seen = {}
        def ml_dsa(sig, msg, pub):
            seen.update(sig=sig, msg=msg, pub=pub)
            return True
        r = verify_deal_record({"record": RECORD, "signature": SIGNATURE}, JWKS, ml_dsa=ml_dsa, only="ml-dsa-65")
        self.assertTrue(r["valid"])
        self.assertTrue(r["post_quantum"])
        self.assertEqual(seen["msg"], _canonical(RECORD).encode("utf-8"))
        self.assertEqual(seen["sig"], SIG)
        self.assertEqual(seen["pub"], PUB)

    def test_a_failing_post_quantum_half_fails(self):
        r = verify_deal_record({"record": RECORD, "signature": SIGNATURE}, JWKS, ml_dsa=lambda *a: False, only="ml-dsa-65")
        self.assertFalse(r["valid"])

    def test_without_a_verifier_the_half_is_unchecked(self):
        r = verify_deal_record({"record": RECORD, "signature": SIGNATURE}, JWKS, only="ml-dsa-65")
        self.assertFalse(r["valid"])
        self.assertIsNone(r["pq"]["verified"])
        self.assertEqual(r["pq"]["reason"], "no_ml_dsa")

    def test_unknown_key(self):
        r = verify_deal_record({"record": RECORD, "signature": SIGNATURE}, {"keys": []}, ml_dsa=lambda *a: True, only="ml-dsa-65")
        self.assertFalse(r["valid"])
        self.assertEqual(r["reason"], "unknown_kid")


if __name__ == "__main__":
    unittest.main()
