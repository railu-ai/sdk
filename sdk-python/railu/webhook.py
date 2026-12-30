"""verify_webhook (Epic 143 G19): check a Railu webhook delivery before you trust it.

The header ``railu-signature: t=<unix>,v1=<hex>`` is HMAC-SHA256 of ``f"{t}.{raw_body}"`` keyed by the subscription's
secret. Pass the RAW body (the exact bytes received, before json.loads). The compare is constant time, and a timestamp
outside the tolerance (default 300 s) is refused, so a captured delivery cannot be replayed later. Stdlib only.
"""

from __future__ import annotations

import hashlib
import hmac
import re
import time
from typing import Optional, Union

_T = re.compile(r"(?:^|,)\s*t=(\d{1,12})(?:,|$)")
_V1 = re.compile(r"(?:^|,)\s*v1=([0-9a-fA-F]{64})(?=,|$)")


def verify_webhook(raw_body: Union[str, bytes], header: Optional[str], secret: str, tolerance_s: int = 300, now_s: Optional[int] = None) -> dict:
    """Returns {"verified": bool, "reason"?: "bad_header" | "too_old" | "bad_signature", "t"?: int}."""
    h = header or ""
    tm = _T.search(h)
    sigs = _V1.findall(h)
    if not tm or not sigs or not secret:
        return {"verified": False, "reason": "bad_header"}
    t = int(tm.group(1))
    now = int(time.time()) if now_s is None else int(now_s)
    if abs(now - t) > tolerance_s:
        return {"verified": False, "reason": "too_old", "t": t}
    body = raw_body.encode("utf-8") if isinstance(raw_body, str) else bytes(raw_body)
    expected = hmac.new(secret.encode("utf-8"), str(t).encode("ascii") + b"." + body, hashlib.sha256).hexdigest()
    ok = False
    for s in sigs:  # every v1 is checked, so timing says nothing about which matched
        if hmac.compare_digest(s.lower(), expected):
            ok = True
    return {"verified": True, "t": t} if ok else {"verified": False, "reason": "bad_signature", "t": t}
