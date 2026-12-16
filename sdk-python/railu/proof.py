"""Check an impression proof from ``GET /v1/ledger/impression-proof`` without Railu (Epic 136 P2).

``sha256(row)`` is the leaf; the path folds to ``segment.head.root``; the head is signed (Ed25519) by a key in the
exchange's JWKS. The leaf and path are checked with the standard library. The signature is checked when the optional
``cryptography`` package is installed; otherwise ``signature_ok`` is ``None`` and the result says so.
"""
from __future__ import annotations

import base64
import hashlib
import json
from typing import Any, Optional


def _sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _canonical(v: Any) -> str:
    if isinstance(v, dict):
        return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + _canonical(v[k]) for k in sorted(v)) + "}"
    if isinstance(v, list):
        return "[" + ",".join(_canonical(x) for x in v) + "]"
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"))


def verify_impression_proof(proof: dict, jwks: Optional[dict] = None) -> dict:
    """Check a proof. ``jwks``: the exchange's ``/.well-known/jwks.json`` (pass it to check the signature too)."""
    out = {"verified": False, "leaf_ok": False, "path_ok": False, "signature_ok": False}
    if not isinstance(proof, dict) or proof.get("sealed") is not True:
        return {**out, "reason": "not_sealed"}
    seg = proof.get("segment") or {}
    head, sig, row = seg.get("head"), seg.get("signature") or {}, proof.get("row")
    if not isinstance(head, dict) or not isinstance(row, str):
        return {**out, "reason": "incomplete"}
    leaf = _sha(row)
    h = leaf
    for step in proof.get("path") or []:
        h = _sha(h + step["hash"]) if step.get("side") == "right" else _sha(step["hash"] + h)
    out.update(leaf_ok=leaf == proof.get("leaf"), path_ok=h == head.get("root"), kid=sig.get("kid"))
    if not jwks:
        return {**out, "signature_ok": None, "reason": "no_jwks"}
    jwk = next((k for k in jwks.get("keys", []) if k.get("kid") == sig.get("kid") and k.get("crv") == "Ed25519"), None)
    if not jwk:
        return {**out, "reason": "unknown_kid"}
    try:
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey  # optional
    except ImportError:
        return {**out, "signature_ok": None, "reason": "install cryptography to check the signature"}
    pad = lambda s: s + "=" * (-len(s) % 4)  # noqa: E731
    try:
        Ed25519PublicKey.from_public_bytes(base64.urlsafe_b64decode(pad(jwk["x"]))).verify(base64.urlsafe_b64decode(pad(str(sig.get("sig")))), _canonical(head).encode("utf-8"))
        out["signature_ok"] = True
    except Exception:
        out["signature_ok"] = False
    out["verified"] = out["leaf_ok"] and out["path_ok"] and out["signature_ok"]
    if not out["verified"]:
        out["reason"] = "leaf_mismatch" if not out["leaf_ok"] else "path_mismatch" if not out["path_ok"] else "bad_signature"
    return out
