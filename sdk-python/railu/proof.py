"""Check an impression proof from ``GET /v1/ledger/impression-proof`` without Railu (Epic 136 P2).

``sha256(row)`` is the leaf; the path folds to ``segment.head.root``; the head is signed (Ed25519, and since 20 Dec 2026
also ML-DSA-65) by keys in the exchange's JWKS. The leaf and path are checked with the standard library. The Ed25519
signature is checked when the optional ``cryptography`` package is installed; the ML-DSA-65 one when you pass ``ml_dsa``
(see ``_check_pq``); ``only="ml-dsa-65"`` checks the post-quantum signature alone.
"""
from __future__ import annotations

import base64
import hashlib
import json
from typing import Any, Callable, Optional


def _sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _canonical(v: Any) -> str:
    if isinstance(v, dict):
        return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + _canonical(v[k]) for k in sorted(v)) + "}"
    if isinstance(v, list):
        return "[" + ",".join(_canonical(x) for x in v) + "]"
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"))


def _b64u(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def _check_pq(pq: Any, jwks: dict, msg: bytes, ml_dsa: Optional[Callable[[bytes, bytes, bytes], bool]]) -> dict:
    """The ML-DSA-65 half of a Railu signature (Epic 155). The standard library has no ML-DSA, so pass ``ml_dsa``, a
    function ``(signature, message, public_key) -> bool`` from a library you trust; without one ``verified`` is None."""
    if not isinstance(pq, dict) or pq.get("alg") != "ML-DSA-65" or not pq.get("sig"):
        return {"verified": False, "alg": "ML-DSA-65", "reason": "no_pq_signature"}
    jwk = next((k for k in jwks.get("keys", []) if k.get("kid") == pq.get("kid") and k.get("kty") == "AKP" and k.get("alg") == "ML-DSA-65" and k.get("pub")), None)
    if not jwk:
        return {"verified": False, "alg": "ML-DSA-65", "kid": pq.get("kid"), "reason": "unknown_kid"}
    if ml_dsa is None:
        return {"verified": None, "alg": "ML-DSA-65", "kid": pq.get("kid"), "reason": "no_ml_dsa", "note": "pass ml_dsa=(signature, message, public_key) -> bool to check the post-quantum signature"}
    try:
        ok = bool(ml_dsa(_b64u(str(pq["sig"])), msg, _b64u(str(jwk["pub"]))))
    except Exception:
        ok = False
    return {"verified": ok, "alg": "ML-DSA-65", "kid": pq.get("kid")}


def _combine(ed_ok: Optional[bool], pq: Optional[dict], only: Optional[str]) -> tuple:
    """Ed25519 must hold (unless only the post-quantum half is asked for); a present post-quantum half that fails fails all."""
    if only == "ml-dsa-65":
        return (True, None) if pq and pq.get("verified") is True else (False, (pq or {}).get("reason") or "bad_pq_signature")
    if not ed_ok:
        return False, "bad_signature"
    if pq and pq.get("verified") is False:
        return False, "pq_signature_invalid"
    return True, None


def verify_impression_proof(proof: dict, jwks: Optional[dict] = None, ml_dsa: Optional[Callable[[bytes, bytes, bytes], bool]] = None, only: Optional[str] = None) -> dict:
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
    msg = _canonical(head).encode("utf-8")
    pq = _check_pq(sig.get("pq"), jwks, msg, ml_dsa) if (sig.get("pq") or only == "ml-dsa-65") else None
    if pq is not None:
        out.update(pq=pq, post_quantum=pq.get("verified") is True)
    ed_ok = None
    if only != "ml-dsa-65":
        jwk = next((k for k in jwks.get("keys", []) if k.get("kid") == sig.get("kid") and k.get("crv") == "Ed25519"), None)
        if not jwk:
            return {**out, "reason": "unknown_kid"}
        try:
            from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey  # optional
        except ImportError:
            return {**out, "signature_ok": None, "reason": "install cryptography to check the signature"}
        try:
            Ed25519PublicKey.from_public_bytes(_b64u(jwk["x"])).verify(_b64u(str(sig.get("sig"))), msg)
            ed_ok = True
        except Exception:
            ed_ok = False
    ok, why = _combine(ed_ok, pq, only)
    out["signature_ok"] = ok
    out["verified"] = out["leaf_ok"] and out["path_ok"] and ok
    if not out["verified"]:
        out["reason"] = "leaf_mismatch" if not out["leaf_ok"] else "path_mismatch" if not out["path_ok"] else why
    return out


def verify_deal_record(rec: dict, jwks: Optional[dict] = None, ml_dsa: Optional[Callable[[bytes, bytes, bytes], bool]] = None, only: Optional[str] = None) -> dict:
    """Check a deal record from ``GET /v1/deals/{id}/record`` without Railu (Epic 148 P1).

    ``rec`` is the whole answer (``record`` and ``signature``). Railu signs the record's canonical JSON (Ed25519) with a
    key in the exchange's JWKS. Returns ``valid`` and the record's ``hash``: the value trades bought under this version
    carry (``deal_record.hash``). The signature is checked when the optional ``cryptography`` package is installed.
    """
    record = rec.get("record") if isinstance(rec, dict) and "record" in rec else rec
    sig = (rec.get("signature") if isinstance(rec, dict) else None) or {}
    if not isinstance(record, dict):
        return {"valid": False, "reason": "bad_shape", "issues": ["not_a_record"]}
    issues = []
    if record.get("schema") != "railu.deal-record/1":
        issues.append("unknown_schema")
    if not record.get("deal_id"):
        issues.append("no_deal_id")
    try:
        version = int(record.get("version") or 0)
    except (TypeError, ValueError):
        version = 0
    if version < 1:
        issues.append("no_version")
    if version > 1 and not record.get("prev"):
        issues.append("version_without_prev")
    if not record.get("seller") or not record.get("buyer"):
        issues.append("no_parties")
    if record.get("issuer") != "railu":
        issues.append("unknown_issuer")
    if issues:
        return {"valid": False, "reason": "bad_shape", "issues": issues}
    text = _canonical(record)
    digest = "sha256:" + base64.urlsafe_b64encode(hashlib.sha256(text.encode("utf-8")).digest()).decode("ascii").rstrip("=")
    if sig.get("alg") != "Ed25519":
        return {"valid": False, "reason": "no_ed25519_signature"}
    if not jwks:
        return {"valid": None, "reason": "no_jwks", "hash": digest}
    msg = text.encode("utf-8")
    pq = _check_pq(sig.get("pq"), jwks, msg, ml_dsa) if (sig.get("pq") or only == "ml-dsa-65") else None
    pq_out = {"post_quantum": pq.get("verified") is True, "pq": pq} if pq is not None else {}
    ed_ok = None
    if only != "ml-dsa-65":
        jwk = next((k for k in jwks.get("keys", []) if k.get("kid") == sig.get("kid") and k.get("crv") == "Ed25519"), None)
        if not jwk:
            return {"valid": False, "reason": "unknown_kid", "kid": sig.get("kid")}
        try:
            from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey  # optional
        except ImportError:
            return {"valid": None, "reason": "install cryptography to check the signature", "hash": digest, **pq_out}
        try:
            Ed25519PublicKey.from_public_bytes(_b64u(jwk["x"])).verify(_b64u(str(sig.get("sig"))), msg)
            ed_ok = True
        except Exception:
            ed_ok = False
    ok, why = _combine(ed_ok, pq, only)
    if not ok:
        return {"valid": False, "reason": why, "kid": sig.get("kid"), **pq_out}
    return {"valid": True, "deal_id": record.get("deal_id"), "version": version, "hash": digest, "kid": sig.get("kid"), **pq_out}
