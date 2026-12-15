"""Contract-parity test — the anti-drift guard.

Loads ../sdk/openapi.json and asserts BOTH directions:
  1. Every OpenAPI operation is covered by an explicit SDK method, and every entry in the
     coverage map corresponds to a real operation (fails if an op is added to the spec
     without a method, OR if the map references an op that no longer exists).
  2. Each response TypedDict's field set equals its OpenAPI schema's declared property set
     (guards the hand-authored/generated types against drift).
"""

import json
import unittest
from pathlib import Path

from railu import _schema

CONTRACT = Path(__file__).resolve().parent.parent.parent / "sdk" / "openapi.json"
CORE_PATHS = {"/v1/connect/register", "/v1/execute", "/v1/execute/verify", "/v1/hello", "/v1/products", "/v1/media-buys",
              "/v1/media-buys/{media_buy_id}", "/v1/media-buys/{media_buy_id}/delivery", "/v1/campaigns",
              "/v1/campaigns/{campaign_id}", "/v1/campaigns/{campaign_id}/run", "/v1/campaigns/{campaign_id}/delivery",
              "/v1/seller", "/v1/properties", "/v1/inventory", "/v1/sellers"}

# operationId -> the SDK call path that covers it (documentation of coverage).
from railu._coverage import HAND_OPS
from railu._ops import GENERATED_OPS

# operationId -> the SDK call path that covers it: hand-written first, the generated rest (Epic 138 P8)
OP_TO_METHOD = {**GENERATED_OPS, **HAND_OPS}

# response TypedDict -> the OpenAPI component schema whose fields it must match.
TYPEDDICT_TO_SCHEMA = {
    _schema.Product: "Product",
    _schema.MediaBuy: "MediaBuy",
    _schema.Delivery: "Delivery",
    _schema.Pacing: "Pacing",
    _schema.AgentView: "AgentView",
    _schema.Error: "Error",
    _schema.InventoryProduct: "InventoryProduct",
    _schema.ImportResult: "ImportResult",
    _schema.Property: "Property",
    _schema.Seller: "Seller",
    _schema.SellerSummary: "SellerSummary",
}


def load_spec():
    with open(CONTRACT, encoding="utf-8") as f:
        return json.load(f)


def spec_operation_ids(spec):
    ops = set()
    for methods in spec["paths"].values():
        for verb, op in methods.items():
            if verb in ("get", "post", "put", "patch", "delete"):
                ops.add(op["operationId"])
    return ops


class OperationCoverageTests(unittest.TestCase):
    def setUp(self):
        self.spec = load_spec()

    def test_every_core_operation_has_a_method(self):
        # Epic 138 (16 Dec 2026): the client covers the core contract (/v1/openapi-core.json, the calls an agent needs
        # first) in full; the rest of the ~230 operations are plain HTTP until a method earns its place. Keep this list
        # equal to OPENAPI_CORE_PATHS in src/v1.js.
        core = {op["operationId"] for path, methods in self.spec["paths"].items() if path in CORE_PATHS
                for verb, op in methods.items() if verb in ("get", "post", "put", "patch", "delete")}
        missing = core - set(OP_TO_METHOD)
        self.assertEqual(missing, set(), f"core operations with no SDK method: {missing}")

    def test_every_spec_operation_has_a_method(self):
        # Epic 138 P8 (owner 16 Dec 2026: "keep the full coverage"): the whole contract, hand-written or generated
        missing = spec_operation_ids(self.spec) - set(OP_TO_METHOD)
        self.assertEqual(missing, set(), f"spec operations with no SDK method: {missing} (run python3 scripts/gen_ops.py)")

    def test_every_mapped_method_exists(self):
        from railu import Railu
        client = Railu()
        for op, call in OP_TO_METHOD.items():
            obj = client
            for part in call.split(".")[1:]:
                obj = getattr(obj, part, None)
            self.assertTrue(callable(obj), f"{op}: {call} is not a method")

    def test_no_method_maps_to_a_missing_operation(self):
        spec_ops = spec_operation_ids(self.spec)
        stale = set(OP_TO_METHOD) - spec_ops
        self.assertEqual(stale, set(), f"mapped operations not in spec: {stale}")


class SchemaFieldParityTests(unittest.TestCase):
    def setUp(self):
        self.spec = load_spec()
        self.schemas = self.spec["components"]["schemas"]

    def test_typeddict_fields_match_openapi_schema(self):
        for td, schema_name in TYPEDDICT_TO_SCHEMA.items():
            with self.subTest(schema=schema_name):
                declared = set(self.schemas[schema_name]["properties"].keys())
                td_fields = set(td.__annotations__.keys())
                self.assertEqual(
                    td_fields,
                    declared,
                    f"{td.__name__} fields {td_fields} != OpenAPI {schema_name} {declared}",
                )

    def test_register_result_matches_inline_register_schema(self):
        # RegisterResult mirrors the inline 201 body of connectRegister.
        body = (
            self.spec["paths"]["/v1/connect/register"]["post"]["responses"]["201"]
            ["content"]["application/json"]["schema"]
        )
        declared = set(body["properties"].keys())
        td_fields = set(_schema.RegisterResult.__annotations__.keys())
        self.assertEqual(td_fields, declared)


class SchemaFreshTests(unittest.TestCase):
    def test_ops_file_is_what_the_generator_writes(self):
        import importlib.util
        spec_ = importlib.util.spec_from_file_location("gen_ops", Path(__file__).resolve().parent.parent / "scripts" / "gen_ops.py")
        gen = importlib.util.module_from_spec(spec_); spec_.loader.exec_module(gen)
        want = gen.render(load_spec(), gen.hand_ops(), gen.reserved_names())
        have = (Path(__file__).resolve().parent.parent / "railu" / "_ops.py").read_text(encoding="utf-8")
        self.assertEqual(have, want, "railu/_ops.py is stale: run python3 scripts/gen_ops.py")

    def test_schema_file_is_what_the_generator_writes(self):
        # Epic 138: run `python3 scripts/gen_schema.py` after a contract change
        import importlib.util
        spec_ = importlib.util.spec_from_file_location("gen_schema", Path(__file__).resolve().parent.parent / "scripts" / "gen_schema.py")
        gen = importlib.util.module_from_spec(spec_); spec_.loader.exec_module(gen)
        want = gen.render(load_spec())
        have = (Path(__file__).resolve().parent.parent / "railu" / "_schema.py").read_text(encoding="utf-8")
        self.assertEqual(have, want, "railu/_schema.py is stale: run python3 scripts/gen_schema.py")


if __name__ == "__main__":
    unittest.main()
