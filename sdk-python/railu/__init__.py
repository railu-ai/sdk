"""railu — sync, stdlib-only Python client over the railu /v1 REST surface.

Zero runtime dependencies. Python 3.10+.
"""

from .client import Railu
from .errors import RailuError
from .proof import verify_impression_proof, verify_deal_record
from .webhook import verify_webhook
from ._schema import (
    AgentView,
    Delivery,
    Error,
    MediaBuy,
    Pacing,
    Product,
    RegisterResult,
    WebhookEnvelope,
    EVENT_TYPES,
)

__all__ = [
    "verify_webhook",
    "WebhookEnvelope",
    "EVENT_TYPES",
    "verify_impression_proof",
    "verify_deal_record",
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
