"""Unit tests for the Railu client using a fake transport (no network).

Covers: method+path+headers+body per method, auth-header hygiene, brief CSV joining,
error mapping (401/403/404/429), the money-safety retry rule (writes never retried,
GET retries once on 429, no infinite retry), network-error propagation on writes,
token-never-in-URL, and malformed-2xx -> invalid_response.
"""

import json
import unittest

from railu import Railu, RailuError
from railu.client import USER_AGENT


class UserAgentTests(unittest.TestCase):
    """H8 regression: the default urllib UA (python-urllib/*) is blocked at the edge (1010). We MUST send a
    product User-Agent instead, or every stdlib call to the live API fails before reaching it."""

    def test_user_agent_is_a_product_token_not_urllib(self):
        self.assertTrue(USER_AGENT)
        self.assertTrue(USER_AGENT.startswith("railu-python/"))
        self.assertNotIn("urllib", USER_AGENT.lower())


class FakeTransport:
    """Records every call and replays canned (status, body_text) responses in order."""

    def __init__(self, responses):
        # responses: list of (status, body_text) OR an Exception to raise.
        self._responses = list(responses)
        self.calls = []  # list of dicts: method, url, headers, body

    def __call__(self, method, url, headers, body, timeout):
        self.calls.append(
            {"method": method, "url": url, "headers": headers, "body": body, "timeout": timeout}
        )
        if not self._responses:
            raise AssertionError("FakeTransport ran out of canned responses")
        nxt = self._responses.pop(0)
        if isinstance(nxt, Exception):
            raise nxt
        return nxt


def ok(body):
    return (200, json.dumps(body))


def created(body):
    return (201, json.dumps(body))


def err(status, code="boom"):
    return (status, json.dumps({"error": code}))


PRODUCT = {
    "product_id": "ctv-video-15",
    "name": "CTV 15s",
    "formats": ["video"],
    "delivery_type": "guaranteed",
    "pricing": {"model": "cpm", "cpm": 20.0, "currency": "USD"},
    "floor_cpm": 10.0,
    "geo": ["US"],
    "availability": None,
}
MEDIA_BUY = {
    "media_buy_id": "abc-123",
    "status": "active",
    "mode": "sandbox",
    "product_ids": ["ctv-video-15"],
    "currency": "USD",
}
DELIVERY = {
    "media_buy_id": "abc-123",
    "status": "delivering",
    "impressions": 1,
    "spend": 0.02,
    "currency": "USD",
}
PACING = {
    "strategy": "even",
    "flight_start_ms": 1754784000000,
    "flight_end_ms": 1754870400000,
    "budget_micro": 100000000.0,
    "spent_micro": 40000000.0,
    "target_micro": 50000000.0,
    "pace_ratio": 0.8,
    "in_flight": True,
    "paced": False,
    "campaign": "mb_abc123",
}


class MethodPathHeaderTests(unittest.TestCase):
    def _client(self, responses, token=None):
        t = FakeTransport(responses)
        return Railu(base_url="https://api.test", token=token, transport=t), t

    def test_products_list_get_path_no_auth_when_anon(self):
        c, t = self._client([ok({"products": [PRODUCT]})])
        out = c.products.list()
        self.assertEqual(out, [PRODUCT])
        call = t.calls[0]
        self.assertEqual(call["method"], "GET")
        self.assertEqual(call["url"], "https://api.test/v1/products")
        self.assertNotIn("authorization", call["headers"])
        self.assertNotIn("content-type", call["headers"])
        self.assertEqual(call["headers"]["accept"], "application/json")
        self.assertIsNone(call["body"])

    def test_products_list_sets_auth_header_when_token(self):
        c, t = self._client([ok({"products": []})], token="yp_test_secret")
        c.products.list()
        self.assertEqual(t.calls[0]["headers"]["authorization"], "Bearer yp_test_secret")

    def test_brief_csv_joined_in_query(self):
        c, t = self._client([ok({"products": []})])
        c.products.list(brief={"formats": ["video", "banner"], "geo": ["US", "GB"],
                               "min_duration": 5, "max_duration": 30})
        url = t.calls[0]["url"]
        self.assertIn("formats=video%2Cbanner", url)
        self.assertIn("geo=US%2CGB", url)
        self.assertIn("min_duration=5", url)
        self.assertIn("max_duration=30", url)

    def test_create_post_path_body_mapping_and_content_type(self):
        c, t = self._client([created(MEDIA_BUY)], token="yp_test_secret")
        out = c.media_buys.create(product_ids=["ctv-video-15"], budget=25)
        self.assertEqual(out, MEDIA_BUY)
        call = t.calls[0]
        self.assertEqual(call["method"], "POST")
        self.assertEqual(call["url"], "https://api.test/v1/media-buys")
        self.assertEqual(call["headers"]["content-type"], "application/json")
        self.assertEqual(json.loads(call["body"]), {"product_ids": ["ctv-video-15"], "budget": 25})

    def test_create_without_flight_sends_exactly_product_ids_and_budget(self):
        c, t = self._client([created(MEDIA_BUY)], token="tk")
        c.media_buys.create(product_ids=["ctv-video-15"], budget=25)
        self.assertEqual(json.loads(t.calls[0]["body"]), {"product_ids": ["ctv-video-15"], "budget": 25})

    def test_create_with_flight_and_pacing_includes_them_in_body(self):
        c, t = self._client([created(MEDIA_BUY)], token="tk")
        c.media_buys.create(
            product_ids=["ctv-video-15"],
            budget=25,
            flight_start="2026-08-10T00:00:00Z",
            flight_end="2026-08-11T00:00:00Z",
            pacing="even",
        )
        self.assertEqual(
            json.loads(t.calls[0]["body"]),
            {
                "product_ids": ["ctv-video-15"],
                "budget": 25,
                "flight_start": "2026-08-10T00:00:00Z",
                "flight_end": "2026-08-11T00:00:00Z",
                "pacing": "even",
            },
        )

    def test_pacing_get_path_and_typed_return(self):
        c, t = self._client([ok(PACING)], token="tk")
        out = c.media_buys.pacing("abc-123")
        self.assertEqual(out, PACING)
        call = t.calls[0]
        self.assertEqual(call["method"], "GET")
        self.assertEqual(call["url"], "https://api.test/v1/media-buys/abc-123/pacing")
        self.assertIsNone(call["body"])

    def test_delivery_get_path_url_encoded(self):
        c, t = self._client([ok(DELIVERY)], token="tk")
        c.media_buys.delivery("weird id/with?chars")
        self.assertEqual(
            t.calls[0]["url"],
            "https://api.test/v1/media-buys/weird%20id%2Fwith%3Fchars/delivery",
        )

    def test_register_body_and_role_default(self):
        reg = {"ok": True, "token": "yp_test_x", "principal": "p", "mode": "sandbox", "role": "buyer"}
        c, t = self._client([created(reg)])
        c.connect.register(name="acme", advertiser_domains=["acme.com"])
        body = json.loads(t.calls[0]["body"])
        self.assertEqual(body, {"role": "buyer", "name": "acme", "advertiser_domains": ["acme.com"]})

    def test_status_certify_promote_paths(self):
        agent = {"principal": "p", "role": "buyer", "mode": "sandbox",
                 "status": "active", "created_at": "now"}
        c, t = self._client([ok(agent), ok({"ok": True, "status": "certified"}),
                             ok({"ok": True, "token": "yp_live_1", "mode": "live", "principal": "p"})],
                            token="tk")
        c.connect.status()
        c.connect.certify("abc-123")
        c.connect.promote()
        self.assertEqual(t.calls[0]["url"], "https://api.test/v1/connect/status")
        self.assertEqual(t.calls[0]["method"], "GET")
        self.assertEqual(t.calls[1]["url"], "https://api.test/v1/connect/certify")
        self.assertEqual(json.loads(t.calls[1]["body"]), {"media_buy_id": "abc-123"})
        self.assertEqual(t.calls[2]["url"], "https://api.test/v1/connect/promote")
        self.assertIsNone(t.calls[2]["body"])

    def test_health_and_openapi(self):
        c, t = self._client([ok({"ok": True, "service": "client", "version": "1"}),
                             ok({"openapi": "3.1.0"})])
        self.assertTrue(c.health()["ok"])
        self.assertEqual(c.openapi()["openapi"], "3.1.0")
        self.assertEqual(t.calls[0]["url"], "https://api.test/v1/health")
        self.assertEqual(t.calls[1]["url"], "https://api.test/v1/openapi.json")


class ErrorMappingTests(unittest.TestCase):
    def _run(self, status, code):
        t = FakeTransport([err(status, code)])
        c = Railu(base_url="https://api.test", token="tk", transport=t)
        with self.assertRaises(RailuError) as ctx:
            c.connect.status()
        return ctx.exception

    def test_401(self):
        e = self._run(401, "unauthorized")
        self.assertEqual(e.status, 401)
        self.assertEqual(e.code, "unauthorized")

    def test_403(self):
        e = self._run(403, "budget_exceeds_mandate")
        self.assertEqual(e.status, 403)
        self.assertEqual(e.code, "budget_exceeds_mandate")

    def test_404(self):
        e = self._run(404, "not_found")
        self.assertEqual(e.status, 404)
        self.assertEqual(e.code, "not_found")

    def test_429_on_write_is_error(self):
        t = FakeTransport([err(429, "qps_exceeded")])
        c = Railu(base_url="https://api.test", token="tk", transport=t)
        with self.assertRaises(RailuError) as ctx:
            c.media_buys.create(product_ids=["x"], budget=1)
        self.assertEqual(ctx.exception.status, 429)


class RetryMoneySafetyTests(unittest.TestCase):
    def test_create_does_not_retry_on_429_exactly_one_call(self):
        t = FakeTransport([err(429, "qps_exceeded"), created(MEDIA_BUY)])
        c = Railu(base_url="https://api.test", token="tk", transport=t)
        with self.assertRaises(RailuError) as ctx:
            c.media_buys.create(product_ids=["x"], budget=1)
        self.assertEqual(ctx.exception.status, 429)
        self.assertEqual(len(t.calls), 1)  # NEVER retried — no double-spend.

    def test_get_retries_once_on_429_then_resolves(self):
        t = FakeTransport([err(429, "qps_exceeded"), ok(DELIVERY)])
        c = Railu(base_url="https://api.test", token="tk", transport=t)
        out = c.media_buys.delivery("abc-123")
        self.assertEqual(out, DELIVERY)
        self.assertEqual(len(t.calls), 2)

    def test_get_429_twice_raises_no_infinite_retry(self):
        t = FakeTransport([err(429, "qps_exceeded"), err(429, "qps_exceeded")])
        c = Railu(base_url="https://api.test", token="tk", transport=t)
        with self.assertRaises(RailuError) as ctx:
            c.media_buys.delivery("abc-123")
        self.assertEqual(ctx.exception.status, 429)
        self.assertEqual(len(t.calls), 2)

    def test_network_error_on_create_propagates_one_call(self):
        boom = OSError("connection reset")
        t = FakeTransport([boom, created(MEDIA_BUY)])
        c = Railu(base_url="https://api.test", token="tk", transport=t)
        with self.assertRaises(OSError):
            c.media_buys.create(product_ids=["x"], budget=1)
        self.assertEqual(len(t.calls), 1)  # never retried on a raised error.

    def test_is_retryable_helper(self):
        from railu.client import _is_retryable
        self.assertTrue(_is_retryable("GET", 429))
        self.assertFalse(_is_retryable("POST", 429))
        self.assertFalse(_is_retryable("GET", 500))
        self.assertFalse(_is_retryable("GET", 200))


class TokenHygieneTests(unittest.TestCase):
    def test_token_never_in_any_url(self):
        t = FakeTransport([ok({"products": []}), ok(DELIVERY)])
        c = Railu(base_url="https://api.test", token="yp_test_SUPERSECRET", transport=t)
        c.products.list(brief={"formats": ["video"]})
        c.media_buys.delivery("abc-123")
        for call in t.calls:
            self.assertNotIn("SUPERSECRET", call["url"])

    def test_token_not_in_exception_text(self):
        t = FakeTransport([err(401, "unauthorized")])
        c = Railu(base_url="https://api.test", token="yp_test_SUPERSECRET", transport=t)
        try:
            c.connect.status()
        except RailuError as e:
            self.assertNotIn("SUPERSECRET", str(e))
            self.assertNotIn("SUPERSECRET", repr(e))


class MalformedResponseTests(unittest.TestCase):
    def _client(self, responses, token="tk"):
        t = FakeTransport(responses)
        return Railu(base_url="https://api.test", token=token, transport=t)

    def test_products_missing_field_raises_invalid_response(self):
        c = self._client([ok({"not_products": 1})])
        with self.assertRaises(RailuError) as ctx:
            c.products.list()
        self.assertEqual(ctx.exception.code, "invalid_response")

    def test_create_wrong_shape_raises_invalid_response(self):
        c = self._client([created({"status": "active"})])  # no media_buy_id
        with self.assertRaises(RailuError) as ctx:
            c.media_buys.create(product_ids=["x"], budget=1)
        self.assertEqual(ctx.exception.code, "invalid_response")

    def test_delivery_wrong_type_raises_invalid_response(self):
        c = self._client([ok({"impressions": "not-an-int"})])
        with self.assertRaises(RailuError) as ctx:
            c.media_buys.delivery("abc-123")
        self.assertEqual(ctx.exception.code, "invalid_response")

    def test_pacing_missing_campaign_raises_invalid_response(self):
        c = self._client([ok({"budget": 100.0})])  # no campaign
        with self.assertRaises(RailuError) as ctx:
            c.media_buys.pacing("abc-123")
        self.assertEqual(ctx.exception.code, "invalid_response")

    def test_empty_body_raises_invalid_json(self):
        c = self._client([(200, "")])
        with self.assertRaises(RailuError) as ctx:
            c.connect.status()
        self.assertEqual(ctx.exception.code, "invalid_json")

    def test_garbage_body_raises_invalid_json(self):
        c = self._client([(200, "<<<not json>>>")])
        with self.assertRaises(RailuError) as ctx:
            c.connect.status()
        self.assertEqual(ctx.exception.code, "invalid_json")


class OnboardTests(unittest.TestCase):
    def test_onboard_returns_token_bound_client(self):
        reg = {"ok": True, "token": "yp_test_minted", "principal": "p",
               "mode": "sandbox", "role": "buyer"}
        t = FakeTransport([created(reg), ok({"products": []})])
        anon = Railu(base_url="https://api.test", transport=t)
        sandbox = anon.connect.onboard(name="acme", role="buyer")
        self.assertIsInstance(sandbox, Railu)
        # register call had no auth header (anon)
        self.assertNotIn("authorization", t.calls[0]["headers"])
        # subsequent call on the returned client carries the minted token
        sandbox.products.list()
        self.assertEqual(t.calls[1]["headers"]["authorization"], "Bearer yp_test_minted")
        # shares base_url + transport
        self.assertEqual(sandbox._base_url, "https://api.test")
        self.assertIs(sandbox._transport, t)


if __name__ == "__main__":
    unittest.main()


class InputHardeningTests(unittest.TestCase):
    """Adversarial-pass follow-ups: hostile *input* fails fast + clean, never a cryptic stdlib crash."""

    def _client(self):
        return Railu(base_url="https://api.test", token="tk", transport=FakeTransport([ok(DELIVERY)]))

    def test_delivery_none_id_raises_valueerror_not_typeerror(self):
        with self.assertRaises(ValueError):
            self._client().media_buys.delivery(None)

    def test_delivery_empty_id_raises_valueerror(self):
        with self.assertRaises(ValueError):
            self._client().media_buys.delivery("")

    def test_pacing_none_id_raises_valueerror_not_typeerror(self):
        with self.assertRaises(ValueError):
            self._client().media_buys.pacing(None)

    def test_certify_none_id_raises_valueerror(self):
        with self.assertRaises(ValueError):
            self._client().connect.certify(None)

    def test_nan_budget_raises_valueerror_not_malformed_wire(self):
        t = FakeTransport([created(MEDIA_BUY)])
        c = Railu(base_url="https://api.test", token="tk", transport=t)
        with self.assertRaises(ValueError):
            c.media_buys.create(product_ids=["ctv-video-15"], budget=float("nan"))
        self.assertEqual(len(t.calls), 0, "an nan budget must never reach the wire")

    def test_inf_budget_raises_valueerror(self):
        t = FakeTransport([created(MEDIA_BUY)])
        c = Railu(base_url="https://api.test", token="tk", transport=t)
        with self.assertRaises(ValueError):
            c.media_buys.create(product_ids=["ctv-video-15"], budget=float("inf"))
        self.assertEqual(len(t.calls), 0)
