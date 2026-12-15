"""RailuError — the single typed error every non-2xx response becomes.

``status`` is the HTTP status; ``code`` is the API's own stable machine code (the
``error`` field of the JSON body, e.g. ``unauthorized``, ``budget_exceeds_mandate``,
``qps_exceeded``); ``message`` is human-readable. The bearer token is NEVER included in
an error — not in ``message``, not in ``str()``/``repr()``, not on the instance. The only
state carried is ``status``/``code``/``message``, none of which are ever built from a
token, so a token can never leak through the exception surface.
"""

from __future__ import annotations


class RailuError(Exception):
    """Typed error for every non-2xx (and malformed-2xx) response."""

    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status: int = status
        self.code: str = code
        self.message: str = message

    def __str__(self) -> str:
        return f"RailuError [{self.status} {self.code}]: {self.message}"

    def __repr__(self) -> str:
        return (
            f"RailuError(status={self.status!r}, "
            f"code={self.code!r}, message={self.message!r})"
        )
