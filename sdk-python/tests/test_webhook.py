"""Epic 143 G19: verify_webhook checks a delivery exactly as the worker signs it, the same cases as the TypeScript twin."""

import hashlib
import hmac
import json
import unittest

from railu import verify_webhook

SECRET = "whsec_0123456789abcdef0123456789abcdef"
BODY = json.dumps({"id": "evt_" + "a" * 32, "type": "deal.accepted", "agent_id": "buyer-1", "seq": 3, "data": {"deal_id": "d"}})


def sign(t, body=BODY, secret=SECRET):
    return hmac.new(secret.encode(), (str(t) + "." + body).encode(), hashlib.sha256).hexdigest()


class TestVerifyWebhook(unittest.TestCase):
    def test_cases(self):
        t = 1766400000
        self.assertEqual(verify_webhook(BODY, f"t={t},v1={sign(t)}", SECRET, now_s=t + 10), {"verified": True, "t": t})
        self.assertEqual(verify_webhook(BODY + " ", f"t={t},v1={sign(t)}", SECRET, now_s=t)["reason"], "bad_signature")
        self.assertEqual(verify_webhook(BODY, f"t={t},v1={sign(t, BODY, 'whsec_other')}", SECRET, now_s=t)["reason"], "bad_signature")
        self.assertEqual(verify_webhook(BODY, f"t={t},v1={sign(t)}", SECRET, now_s=t + 301)["reason"], "too_old")
        self.assertTrue(verify_webhook(BODY, f"t={t},v1={sign(t)}", SECRET, now_s=t + 301, tolerance_s=600)["verified"])
        for h in ["", f"v1={sign(t)}", f"t={t}", f"t=x,v1={sign(t)}", f"t={t},v1=zz"]:
            self.assertEqual(verify_webhook(BODY, h, SECRET, now_s=t)["reason"], "bad_header", h)
        self.assertTrue(verify_webhook(BODY.encode(), f"t={t},v1={sign(t)}", SECRET, now_s=t)["verified"])
        self.assertTrue(verify_webhook(BODY, f"t={t},v1={'0' * 64},v1={sign(t)}", SECRET, now_s=t)["verified"])


if __name__ == "__main__":
    unittest.main()
