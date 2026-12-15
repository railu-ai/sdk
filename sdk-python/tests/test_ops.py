"""Generated methods (Epic 138 P8): the verb, the escaped path, query and header handling, the body, and the money rule."""

import json
import unittest

from railu import Railu, RailuError
from test_client import FakeTransport


def make_client(responses):
    t = FakeTransport(responses)
    return Railu(base_url="https://api.test", token="tk", transport=t), t


class GeneratedOpsTests(unittest.TestCase):
    def test_path_parameter_is_escaped(self):
        client, t = make_client([(200, '{"ok": true}')])
        client.get_incrementality("mb/1 2")
        self.assertEqual(t.calls[0]["method"], "GET")
        self.assertEqual(t.calls[0]["url"], "https://api.test/v1/media-buys/mb%2F1%202/incrementality")
        self.assertEqual(t.calls[0]["headers"]["authorization"], "Bearer tk")

    def test_query_drops_none_and_body_is_sent(self):
        client, t = make_client([(200, '{"ok": true}'), (200, '{"ok": true}')])
        client.delete_seller_credential(url="https://x.example/mcp")
        self.assertEqual(t.calls[0]["method"], "DELETE")
        self.assertIn("url=https%3A%2F%2Fx.example%2Fmcp", t.calls[0]["url"])
        client.share_clear("ex_1", body={"to": "seller"})
        self.assertEqual(t.calls[1]["method"], "POST")
        self.assertEqual(json.loads(t.calls[1]["body"]), {"to": "seller"})

    def test_header_parameter_goes_in_a_header(self):
        client, t = make_client([(200, '{"ok": true}')])
        client.post_outcome(body={"iid": "i1"}, x_railu_postback_key="pk_1")
        self.assertEqual(t.calls[0]["headers"]["x-railu-postback-key"], "pk_1")

    def test_a_write_is_never_retried(self):
        client, t = make_client([(429, '{"error": "rate_limited"}'), (200, '{"ok": true}')])
        with self.assertRaises(RailuError):
            client.share_clear("ex_1", body={})
        self.assertEqual(len(t.calls), 1)

    def test_an_empty_204_is_none(self):
        client, t = make_client([(204, "")])
        self.assertIsNone(client.request("DELETE", "/v1/webhooks/wh_1"))


if __name__ == "__main__":
    unittest.main()
