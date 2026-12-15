"""railu — sync, stdlib-only Python client over the railu /v1 REST surface.

Zero runtime dependencies. Python 3.10+.
"""

from .client import Railu
from .errors import RailuError
from ._schema import (
    AgentView,
    Delivery,
    Error,
    MediaBuy,
    Pacing,
    Product,
    RegisterResult,
)

__all__ = [
    "Railu",
    "RailuError",
    "Product",
    "MediaBuy",
    "Delivery",
    "Pacing",
    "AgentView",
    "RegisterResult",
    "Error",
]
