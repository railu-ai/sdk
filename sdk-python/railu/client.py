"""client.py — the ergonomic, sync, stdlib-only Railu client over the /v1 REST surface.

Mirrors the TypeScript SDK's ergonomics, money-safety rule, and malformed-2xx hardening:
- Auth is an ``Authorization: Bearer`` header ONLY — never in a URL/query, never in an
  exception, never logged.
- Retry policy is a pure, testable helper: retry at most once, and ONLY an idempotent
  GET that returned 429. A WRITE (POST) is NEVER retried, and a raised network/timeout
  error is NEVER retried — either would risk a double-spend.
- A 2xx whose body is missing/empty/invalid/wrong-shape raises
  ``RailuError("invalid_json"/"invalid_response")`` rather than a raw KeyError/TypeError.

Zero runtime dependencies: HTTP via ``urllib.request``. A ``transport`` callable can be
injected for testability (unit tests pass a fake to avoid the network).
"""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Optional

from .errors import RailuError
from ._ops import _GeneratedOps  # Epic 138 P8: a method for every other /v1 operation
from ._schema import (
    AgentView,
    Delivery,
    MediaBuy,
    Pacing,
    Product,
    RegisterResult,
)

DEFAULT_BASE_URL = "https://api.railu.ai"
RETRY_BACKOFF_SECONDS = 0.2
# Identify the client with a product User-Agent. urllib otherwise sends "Python-urllib/x.y", a well-known
# bot signal that edge WAFs (e.g. Cloudflare) commonly 403 — set only in the default transport.
USER_AGENT = "railu-python/1.0.0"

# (method, url, headers, body_text_or_None) -> (status_code, body_text)
Transport = Callable[[str, str, dict, Optional[str], float], "tuple[int, str]"]


def _is_retryable(method: str, status: int) -> bool:
    """Retry policy, keyed on method — the money-safety rule in one pure helper.

    Retry ONLY an idempotent GET that returned 429. A POST (create/certify/promote/
    register) is never retryable, so a 429 on a write surfaces to the caller and the
    SDK can never double-spend.
    """
    return method == "GET" and status == 429


def _is_record(body: Any) -> bool:
    """True for a non-null, non-list dict — the base shape every JSON response must have."""
    return isinstance(body, dict)


def _require_id(value: Any, name: str) -> str:
    """A required id must be a non-empty string — fail fast with a clear ValueError rather than
    letting `urllib.parse.quote(None)` raise a cryptic TypeError deep in the stdlib."""
    if not isinstance(value, str) or not value:
        raise ValueError(f"{name} must be a non-empty string")
    return value


class _Trading:
    def __init__(self, client: "Railu") -> None:
        self._c = client


class _Products(_Trading):
    def list(self, brief: Optional[dict] = None) -> list[Product]:
        """GET /v1/products — optionally mandate-scoped when a token is set.

        ``brief`` accepts ``{"formats": [...], "geo": [...], "min_duration": int,
        "max_duration": int}``. List fields are CSV-joined into query params.
        """
        query: dict[str, str] = {}
        if brief:
            formats = brief.get("formats")
            if formats:
                query["formats"] = ",".join(formats)
            geo = brief.get("geo")
            if geo:
                query["geo"] = ",".join(geo)
            if brief.get("min_duration") is not None:
                query["min_duration"] = str(brief["min_duration"])
            if brief.get("max_duration") is not None:
                query["max_duration"] = str(brief["max_duration"])
        res = self._c._request(
            "GET",
            "/v1/products",
            query=query,
            validate=lambda b: _is_record(b) and isinstance(b.get("products"), list),
        )
        return res["products"]


class _MediaBuys(_Trading):
    def create(
        self,
        product_ids: list[str],
        budget: float,
        flight_start: Optional[Any] = None,
        flight_end: Optional[Any] = None,
        pacing: Optional[str] = None,
        deal_id: Optional[str] = None,
        targeting_overlay: Optional[dict] = None,
        creatives: Optional[list] = None,
        creative_assignments: Optional[dict] = None,
    ) -> MediaBuy:
        """POST /v1/media-buys — 201. NEVER auto-retried (money safety).

        ``flight_start``/``flight_end`` (ISO-8601 string or epoch-ms number) and
        ``pacing`` (``"even"``/``"asap"``/``"front_loaded"``/``"back_loaded"``) are optional. ``deal_id`` buys against a
        deal; ``creatives``/``creative_assignments`` attach creatives for direct fill; ``targeting_overlay`` narrows the
        buy. Every field is added ONLY when not None — a bare call sends exactly ``{product_ids, budget}``.
        """
        body: dict[str, Any] = {"product_ids": product_ids, "budget": budget}
        if flight_start is not None:
            body["flight_start"] = flight_start
        if flight_end is not None:
            body["flight_end"] = flight_end
        if pacing is not None:
            body["pacing"] = pacing
        if deal_id is not None:
            body["deal_id"] = deal_id
        if targeting_overlay is not None:
            body["targeting_overlay"] = targeting_overlay
        if creatives is not None:
            body["creatives"] = creatives
        if creative_assignments is not None:
            body["creative_assignments"] = creative_assignments
        return self._c._request(
            "POST",
            "/v1/media-buys",
            body=body,
            validate=lambda b: _is_record(b) and isinstance(b.get("media_buy_id"), str),
        )

    def list(self, limit: Optional[int] = None, cursor: Optional[str] = None) -> dict:
        """GET /v1/media-buys — your media buys, paginated (``next_cursor`` / ``has_more``)."""
        query: dict[str, Any] = {}
        if limit is not None:
            query["limit"] = limit
        if cursor is not None:
            query["cursor"] = cursor
        return self._c._request("GET", "/v1/media-buys", query=query or None, validate=_is_record)

    def update(self, media_buy_id: str, changes: dict) -> MediaBuy:
        """POST /v1/media-buys/{id} — change a buy (budget, flight, pacing, targeting, creatives, pause).
        NEVER auto-retried (money safety)."""
        media_buy_id = _require_id(media_buy_id, "media_buy_id")
        if not _is_record(changes):
            raise ValueError("changes must be a dict")
        return self._c._request("POST", f"/v1/media-buys/{urllib.parse.quote(media_buy_id, safe='')}", body=changes, validate=_is_record)

    def patch(self, media_buy_id: str, changes: dict) -> MediaBuy:
        """PATCH /v1/media-buys/{id} — the same change as ``update``, for clients that prefer PATCH."""
        media_buy_id = _require_id(media_buy_id, "media_buy_id")
        if not _is_record(changes):
            raise ValueError("changes must be a dict")
        return self._c._request("PATCH", f"/v1/media-buys/{urllib.parse.quote(media_buy_id, safe='')}", body=changes, validate=_is_record)

    def delivery(self, media_buy_id: str) -> Delivery:
        """GET /v1/media-buys/{id}/delivery — owner-only."""
        media_buy_id = _require_id(media_buy_id, "media_buy_id")
        path = f"/v1/media-buys/{urllib.parse.quote(media_buy_id, safe='')}/delivery"
        return self._c._request(
            "GET",
            path,
            validate=lambda b: _is_record(b) and isinstance(b.get("impressions"), int),
        )

    def pacing(self, media_buy_id: str) -> Pacing:
        """GET /v1/media-buys/{id}/pacing — owner-only pacing/flight state."""
        media_buy_id = _require_id(media_buy_id, "media_buy_id")
        path = f"/v1/media-buys/{urllib.parse.quote(media_buy_id, safe='')}/pacing"
        return self._c._request(
            "GET",
            path,
            validate=lambda b: _is_record(b) and isinstance(b.get("campaign"), str),
        )

    def impressions(self, media_buy_id: str, *, cursor: Optional[str] = None, limit: Optional[int] = None, outcome: Optional[str] = None) -> dict:
        """GET /v1/media-buys/{id}/impressions — one page of the whole per-impression ledger (owner-only, no row cap).

        Pass ``next_cursor`` back as ``cursor`` until it is ``None``; every page carries ``ledger_totals`` and ``reconciles``.
        """
        media_buy_id = _require_id(media_buy_id, "media_buy_id")
        path = f"/v1/media-buys/{urllib.parse.quote(media_buy_id, safe='')}/impressions"
        query = {k: v for k, v in {"cursor": cursor, "limit": None if limit is None else str(limit), "outcome": outcome}.items() if v is not None}
        return self._c._request("GET", path, query=query or None, validate=_is_record)

    def impressions_csv(self, media_buy_id: str, *, outcome: Optional[str] = None) -> str:
        """GET /v1/media-buys/{id}/impressions.csv — the whole ledger as CSV text (every page)."""
        media_buy_id = _require_id(media_buy_id, "media_buy_id")
        path = f"/v1/media-buys/{urllib.parse.quote(media_buy_id, safe='')}/impressions.csv"
        return self._c._request("GET", path, query={"outcome": outcome} if outcome else None, raw=True)


class _Connect:
    def __init__(self, client: "Railu") -> None:
        self._c = client

    def register(
        self,
        name: Optional[str] = None,
        role: str = "buyer",
        advertiser_domains: Optional[list[str]] = None,
        invite_code: Optional[str] = None,
        email: Optional[str] = None,
    ) -> RegisterResult:
        """POST /v1/connect/register — mints a sandbox credential.

        Railu is invite-only during the beta, sandbox keys included: pass the
        ``invite_code`` your Railu contact sent you and the ``email`` it was sent to.
        """
        body: dict[str, Any] = {"role": role}
        if name is not None:
            body["name"] = name
        if advertiser_domains is not None:
            body["advertiser_domains"] = advertiser_domains
        if invite_code is not None:
            body["invite_code"] = invite_code
        if email is not None:
            body["email"] = email
        return self._c._request(
            "POST",
            "/v1/connect/register",
            body=body,
            validate=lambda b: _is_record(b) and isinstance(b.get("token"), str),
        )

    def status(self) -> AgentView:
        """GET /v1/connect/status — masked view of the calling credential."""
        return self._c._request(
            "GET", "/v1/connect/status", validate=_is_record
        )

    def certify(self, media_buy_id: str) -> dict:
        """POST /v1/connect/certify — certify from a real sandbox delivery."""
        media_buy_id = _require_id(media_buy_id, "media_buy_id")
        return self._c._request(
            "POST",
            "/v1/connect/certify",
            body={"media_buy_id": media_buy_id},
            validate=lambda b: _is_record(b) and isinstance(b.get("ok"), bool),
        )

    def promote(self) -> dict:
        """POST /v1/connect/promote — promote a certified sandbox credential to live."""
        return self._c._request(
            "POST",
            "/v1/connect/promote",
            validate=lambda b: _is_record(b) and isinstance(b.get("token"), str),
        )

    def onboard(
        self,
        name: Optional[str] = None,
        role: str = "buyer",
        advertiser_domains: Optional[list[str]] = None,
        invite_code: Optional[str] = None,
        email: Optional[str] = None,
    ) -> "Railu":
        """Register, then return a NEW Railu bound to the minted sandbox token.

        Same base_url/timeout/transport as this client. ``sandbox = client.connect.onboard()``
        then ``sandbox.media_buys.create(...)`` just works.
        """
        reg = self.register(name=name, role=role, advertiser_domains=advertiser_domains, invite_code=invite_code, email=email)
        return Railu(
            base_url=self._c._base_url,
            token=reg["token"],
            timeout=self._c._timeout,
            transport=self._c._transport,
        )


class _Proof:
    def __init__(self, client: "Railu") -> None:
        self._c = client

    def measure(self) -> dict:
        """POST /v1/proof/measure — mint an iid + /track tags for delivery served elsewhere. A write; not retried."""
        return self._c._request(
            "POST",
            "/v1/proof/measure",
            validate=lambda b: _is_record(b) and isinstance(b.get("iid"), str),
        )

    def get(self, iid: str) -> dict:
        """GET /v1/proof/{iid} — redacted confirmation status (never buy/principal/creative/pricing)."""
        iid = _require_id(iid, "iid")
        return self._c._request(
            "GET",
            f"/v1/proof/{urllib.parse.quote(iid, safe='')}",
            validate=lambda b: _is_record(b) and isinstance(b.get("status"), str),
        )

    def report(self) -> dict:
        """GET /v1/proof/report — owner-scoped Proof usage."""
        return self._c._request(
            "GET",
            "/v1/proof/report",
            validate=lambda b: _is_record(b) and isinstance(b.get("measured"), int),
        )


class _Trust:
    def __init__(self, client: "Railu") -> None:
        self._c = client

    def assess(self, signals: Optional[dict] = None) -> dict:
        """POST /v1/trust/assess — allow/block verdict for a request from your own stack. A write; not retried."""
        return self._c._request(
            "POST",
            "/v1/trust/assess",
            body=signals or {},
            validate=lambda b: _is_record(b) and isinstance(b.get("ok"), bool),
        )

    def report(self) -> dict:
        """GET /v1/trust/report — owner-scoped Trust usage."""
        return self._c._request(
            "GET",
            "/v1/trust/report",
            validate=lambda b: _is_record(b) and isinstance(b.get("assessed"), int),
        )


class _Campaign:
    """Buy-side campaign server (managed buying, Phase 1). Owner-scoped by the bearer principal."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def create(self, campaign: dict) -> dict:
        """POST /v1/campaigns — create a managed buying campaign (status "draft"). A write; not retried."""
        return self._c._request(
            "POST",
            "/v1/campaigns",
            body=campaign or {},
            validate=lambda b: _is_record(b) and isinstance(b.get("campaign_id"), str),
        )

    def list(self) -> list:
        """GET /v1/campaigns — the caller's campaigns."""
        body = self._c._request(
            "GET",
            "/v1/campaigns",
            validate=lambda b: _is_record(b) and isinstance(b.get("campaigns"), list),
        )
        return body["campaigns"]

    def get(self, campaign_id: str) -> dict:
        """GET /v1/campaigns/{id}."""
        campaign_id = _require_id(campaign_id, "campaign_id")
        return self._c._request(
            "GET",
            f"/v1/campaigns/{urllib.parse.quote(campaign_id, safe='')}",
            validate=lambda b: _is_record(b) and isinstance(b.get("campaign_id"), str),
        )

    def update(self, campaign_id: str, changes: dict) -> dict:
        """PATCH /v1/campaigns/{id} — change a campaign (budget, pacing, targeting, status). NEVER auto-retried."""
        campaign_id = _require_id(campaign_id, "campaign_id")
        if not _is_record(changes):
            raise ValueError("changes must be a dict")
        return self._c._request("PATCH", f"/v1/campaigns/{urllib.parse.quote(campaign_id, safe='')}", body=changes, validate=_is_record)

    def run(self, campaign_id: str) -> dict:
        """POST /v1/campaigns/{id}/run — status -> running."""
        campaign_id = _require_id(campaign_id, "campaign_id")
        return self._c._request(
            "POST",
            f"/v1/campaigns/{urllib.parse.quote(campaign_id, safe='')}/run",
            validate=lambda b: _is_record(b) and isinstance(b.get("status"), str),
        )

    def pause(self, campaign_id: str) -> dict:
        """POST /v1/campaigns/{id}/pause — status -> paused."""
        campaign_id = _require_id(campaign_id, "campaign_id")
        return self._c._request(
            "POST",
            f"/v1/campaigns/{urllib.parse.quote(campaign_id, safe='')}/pause",
            validate=lambda b: _is_record(b) and isinstance(b.get("status"), str),
        )

    def delivery(self, campaign_id: str) -> dict:
        """GET /v1/campaigns/{id}/delivery — aggregate delivery."""
        campaign_id = _require_id(campaign_id, "campaign_id")
        return self._c._request(
            "GET",
            f"/v1/campaigns/{urllib.parse.quote(campaign_id, safe='')}/delivery",
            validate=lambda b: _is_record(b) and isinstance(b.get("campaign_id"), str),
        )


class _Inventory:
    """Sell-side: a seller's own product catalog. Seller-role bearer; writes are not retried."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def list(self) -> list:
        """GET /v1/inventory — your own products."""
        body = self._c._request(
            "GET", "/v1/inventory",
            validate=lambda b: _is_record(b) and isinstance(b.get("products"), list),
        )
        return body["products"]

    def create(self, product: dict) -> dict:
        """POST /v1/inventory — add or replace a product."""
        return self._c._request(
            "POST", "/v1/inventory", body=product or {},
            validate=lambda b: _is_record(b) and isinstance(b.get("product_id"), str),
        )

    def delete(self, product_id: str) -> dict:
        """DELETE /v1/inventory/{product_id}."""
        product_id = _require_id(product_id, "product_id")
        return self._c._request(
            "DELETE", f"/v1/inventory/{urllib.parse.quote(product_id, safe='')}",
            validate=lambda b: _is_record(b) and b.get("ok") is True,
        )

    def import_products(self, products: list) -> dict:
        """POST /v1/inventory/import — bulk-import a product feed (partial success; bad rows in errors[])."""
        return self._c._request(
            "POST", "/v1/inventory/import", body={"products": products or []},
            validate=lambda b: _is_record(b) and isinstance(b.get("created"), int),
        )

    def get(self, product_id: str) -> dict:
        """GET /v1/inventory/{product_id} — one of your products."""
        product_id = _require_id(product_id, "product_id")
        return self._c._request(
            "GET", f"/v1/inventory/{urllib.parse.quote(product_id, safe='')}",
            validate=lambda b: _is_record(b) and isinstance(b.get("product_id"), str),
        )


class _Seller:
    """Sell-side: a seller's public identity + the public directory."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def get(self) -> dict:
        """GET /v1/seller — your seller profile."""
        return self._c._request("GET", "/v1/seller", validate=_is_record)

    def set(self, profile: dict) -> dict:
        """PUT /v1/seller — set your profile (handle + publisher domain)."""
        return self._c._request("PUT", "/v1/seller", body=profile or {}, validate=_is_record)

    def directory(self) -> list:
        """GET /v1/sellers — the public seller directory."""
        body = self._c._request(
            "GET", "/v1/sellers",
            validate=lambda b: _is_record(b) and isinstance(b.get("sellers"), list),
        )
        return body["sellers"]

    # Managed control plane (developer parity with the console): the mandate is the outer fence,
    # the log is the glass box, deals_respond runs the auto-respond engine now.
    def mandate(self) -> dict:
        """GET /v1/seller/mandate — the seller agent's mandate (outer limits) + presets."""
        return self._c._request("GET", "/v1/seller/mandate", validate=_is_record)

    def set_mandate(self, mandate: dict) -> dict:
        """PUT /v1/seller/mandate — update the mandate (upsert; normalized/clamped server-side)."""
        return self._c._request("PUT", "/v1/seller/mandate", body=mandate or {}, validate=_is_record)

    def log(self, section: str = None, actor: str = None, since: int = None) -> dict:
        """GET /v1/seller/log — the glass-box action log (optional section/actor/since filters)."""
        query = {}
        if section is not None:
            query["section"] = section
        if actor is not None:
            query["actor"] = actor
        if since is not None:
            query["since"] = since
        return self._c._request("GET", "/v1/seller/log", query=query, validate=_is_record)

    def deals_respond(self) -> dict:
        """POST /v1/seller/deals/respond — run the deals auto-respond engine now over open proposals."""
        return self._c._request("POST", "/v1/seller/deals/respond", validate=_is_record)


class _Buyer:
    """Buy-side managed control plane (developer parity): the mandate fences every campaign; the budget
    section engages the REAL enforced per-agent spend caps. Buyer-role bearer."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def mandate(self) -> dict:
        """GET /v1/buyer/mandate — the buyer agent's mandate (outer limits) + presets."""
        return self._c._request("GET", "/v1/buyer/mandate", validate=_is_record)

    def set_mandate(self, mandate: dict) -> dict:
        """PUT /v1/buyer/mandate — update the mandate (budget fields engage enforced spend caps)."""
        return self._c._request("PUT", "/v1/buyer/mandate", body=mandate or {}, validate=_is_record)

    def log(self, section: str = None, actor: str = None, since: int = None) -> dict:
        """GET /v1/buyer/log — the glass-box action log (optional section/actor/since filters)."""
        query = {}
        if section is not None:
            query["section"] = section
        if actor is not None:
            query["actor"] = actor
        if since is not None:
            query["since"] = since
        return self._c._request("GET", "/v1/buyer/log", query=query, validate=_is_record)


class _Property:
    """Sell-side: your AdCP Property objects (the sites/apps/CTV apps your inventory runs on). Seller-role bearer."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def list(self) -> list:
        """GET /v1/properties — your effective properties (real, or a synthesized default from your domain)."""
        body = self._c._request(
            "GET", "/v1/properties",
            validate=lambda b: _is_record(b) and isinstance(b.get("properties"), list),
        )
        return body["properties"]

    def create(self, prop: dict) -> dict:
        """POST /v1/properties — add or replace a property."""
        return self._c._request(
            "POST", "/v1/properties", body=prop or {},
            validate=lambda b: _is_record(b) and isinstance(b.get("property_id"), str),
        )

    def delete(self, property_id: str) -> dict:
        """DELETE /v1/properties/{property_id}."""
        property_id = _require_id(property_id, "property_id")
        return self._c._request(
            "DELETE", f"/v1/properties/{urllib.parse.quote(property_id, safe='')}",
            validate=lambda b: _is_record(b) and b.get("ok") is True,
        )

    def verify(self) -> dict:
        """POST /v1/properties/verify — re-run adagents.json verification for your properties."""
        return self._c._request("POST", "/v1/properties/verify", body={}, validate=_is_record)


class _Deals:
    """PMP deals: a named, two-sided agreement (agreed price + eligible inventory). Buyer or seller bearer."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def create(self, proposer_role: str, counterparty: str, product_ids: list, pricing: dict,
               name: Optional[str] = None, targeting_overlay: Optional[dict] = None,
               flight_start_ms: Optional[int] = None, flight_end_ms: Optional[int] = None) -> dict:
        """POST /v1/deals — propose a deal (the counterparty must accept). A write; NOT auto-retried."""
        body: dict = {"proposer_role": proposer_role, "counterparty": counterparty,
                      "product_ids": product_ids, "pricing": pricing}
        if name is not None:
            body["name"] = name
        if targeting_overlay is not None:
            body["targeting_overlay"] = targeting_overlay
        if flight_start_ms is not None:
            body["flight_start_ms"] = flight_start_ms
        if flight_end_ms is not None:
            body["flight_end_ms"] = flight_end_ms
        return self._c._request("POST", "/v1/deals", body=body,
                                validate=lambda b: _is_record(b) and isinstance(b.get("deal_id"), str))

    def list(self) -> list:
        """GET /v1/deals — deals you are a party to (as buyer or seller)."""
        body = self._c._request("GET", "/v1/deals",
                                validate=lambda b: _is_record(b) and isinstance(b.get("deals"), list))
        return body["deals"]

    def get(self, deal_id: str) -> dict:
        """GET /v1/deals/{deal_id}."""
        deal_id = _require_id(deal_id, "deal_id")
        return self._c._request("GET", f"/v1/deals/{urllib.parse.quote(deal_id, safe='')}",
                                validate=lambda b: _is_record(b) and isinstance(b.get("deal_id"), str))

    def lifecycle(self, deal_id: str, action: str) -> dict:
        """POST /v1/deals/{deal_id}/{accept|pause|resume|complete|decline} — advance the lifecycle."""
        deal_id = _require_id(deal_id, "deal_id")
        return self._c._request("POST", f"/v1/deals/{urllib.parse.quote(deal_id, safe='')}/{action}",
                                validate=lambda b: _is_record(b) and isinstance(b.get("status"), str))

    def counter(self, deal_id: str, cpm: float) -> dict:
        """POST /v1/deals/{deal_id}/counter — counter a proposed deal with a new CPM (flips the proposer to you)."""
        deal_id = _require_id(deal_id, "deal_id")
        return self._c._request("POST", f"/v1/deals/{urllib.parse.quote(deal_id, safe='')}/counter",
                                body={"cpm": cpm},
                                validate=lambda b: _is_record(b) and isinstance(b.get("deal_id"), str))

    def decline(self, deal_id: str) -> dict:
        """POST /v1/deals/{deal_id}/decline — decline a proposed deal (terminal)."""
        return self.lifecycle(deal_id, "decline")

    def delivery(self, deal_id: str) -> dict:
        """GET /v1/deals/{deal_id}/delivery — aggregated delivery across the deal's buys (both parties)."""
        deal_id = _require_id(deal_id, "deal_id")
        return self._c._request("GET", f"/v1/deals/{urllib.parse.quote(deal_id, safe='')}/delivery",
                                validate=lambda b: _is_record(b) and isinstance(b.get("deal_id"), str))


class _Webhooks:
    """HMAC-signed event push. Owner-scoped; writes NOT auto-retried."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def create(self, url: str, events: Optional[list] = None, secret: Optional[str] = None) -> dict:
        """POST /v1/webhooks — subscribe a URL. The signing secret is returned ONCE."""
        body: dict = {"url": url}
        if events is not None:
            body["events"] = events
        if secret is not None:
            body["secret"] = secret
        return self._c._request("POST", "/v1/webhooks", body=body,
                                validate=lambda b: _is_record(b) and isinstance(b.get("id"), str))

    def list(self) -> list:
        """GET /v1/webhooks — your subscriptions (secrets masked)."""
        body = self._c._request("GET", "/v1/webhooks",
                                validate=lambda b: _is_record(b) and isinstance(b.get("webhooks"), list))
        return body["webhooks"]

    def delete(self, webhook_id: str) -> dict:
        """DELETE /v1/webhooks/{webhook_id}."""
        webhook_id = _require_id(webhook_id, "webhook_id")
        return self._c._request("DELETE", f"/v1/webhooks/{urllib.parse.quote(webhook_id, safe='')}",
                                validate=lambda b: _is_record(b) and b.get("ok") is True)

    def deliveries(self, webhook_id: str) -> dict:
        """GET /v1/webhooks/{webhook_id}/deliveries — recent delivery attempts."""
        webhook_id = _require_id(webhook_id, "webhook_id")
        return self._c._request("GET", f"/v1/webhooks/{urllib.parse.quote(webhook_id, safe='')}/deliveries",
                                validate=_is_record)


class _Settlements:
    """Settlement v2: confirmed delivery → gross/fee/net, grouped by counterparty. Owner-scoped, non-custodial."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def list(self, start: Optional[Any] = None, end: Optional[Any] = None) -> dict:
        """GET /v1/settlements — the statement: totals + per-buy lines + a payable breakdown by counterparty."""
        query: dict = {}
        if start is not None:
            query["start"] = str(start)
        if end is not None:
            query["end"] = str(end)
        return self._c._request("GET", "/v1/settlements", query=query,
                                validate=lambda b: _is_record(b) and _is_record(b.get("totals")))

    def get(self, settlement_id: str) -> dict:
        """GET /v1/settlements/{settlement_id} — a single Managed-Clearing settlement record."""
        settlement_id = _require_id(settlement_id, "settlement_id")
        return self._c._request("GET", f"/v1/settlements/{urllib.parse.quote(settlement_id, safe='')}",
                                validate=_is_record)


class _Payouts:
    """Settlement v2: signed, non-custodial invoices with a pending→paid lifecycle. railu never holds funds."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def create(self, start: Optional[Any] = None, end: Optional[Any] = None,
               counterparty: Optional[str] = None, reference: Optional[str] = None) -> dict:
        """POST /v1/payouts — cut a signed instruction; optional counterparty scopes it to one remit destination."""
        body: dict = {}
        if start is not None:
            body["start"] = str(start)
        if end is not None:
            body["end"] = str(end)
        if counterparty is not None:
            body["counterparty"] = counterparty
        if reference is not None:
            body["reference"] = reference
        return self._c._request("POST", "/v1/payouts", body=body,
                                validate=lambda b: _is_record(b) and isinstance(b.get("id"), str))

    def list(self) -> list:
        """GET /v1/payouts — your payouts/invoices."""
        body = self._c._request("GET", "/v1/payouts",
                                validate=lambda b: _is_record(b) and isinstance(b.get("payouts"), list))
        return body["payouts"]

    def get(self, payout_id: str) -> dict:
        """GET /v1/payouts/{payout_id} — the full signed payout instruction."""
        payout_id = _require_id(payout_id, "payout_id")
        return self._c._request("GET", f"/v1/payouts/{urllib.parse.quote(payout_id, safe='')}",
                                validate=lambda b: _is_record(b) and isinstance(b.get("id"), str))

    def mark_paid(self, payout_id: str, reference: Optional[str] = None) -> dict:
        """POST /v1/payouts/{payout_id}/mark-paid — record that you paid the counterparty (idempotent)."""
        payout_id = _require_id(payout_id, "payout_id")
        body: dict = {}
        if reference is not None:
            body["reference"] = reference
        return self._c._request("POST", f"/v1/payouts/{urllib.parse.quote(payout_id, safe='')}/mark-paid",
                                body=body, validate=lambda b: _is_record(b) and isinstance(b.get("status"), str))


class _Radar:
    """Pricing Radar dial for your inventory. Seller-role bearer."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def get(self, domain: Optional[str] = None) -> dict:
        """GET /v1/radar — your current level (+ optional domain for the per-source glass box)."""
        query = {"domain": domain} if domain else {}
        return self._c._request("GET", "/v1/radar", query=query, validate=_is_record)

    def set(self, level: Any) -> dict:
        """POST /v1/radar — set the dial: auto | relaxed | balanced | aggressive, or a number 0..1."""
        return self._c._request("POST", "/v1/radar", body={"level": level}, validate=_is_record)


class _Creatives:
    """Creative library for direct-fill. Buyer-role bearer; writes NOT auto-retried."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def sync(
        self,
        creatives: Any,
        *,
        idempotency_key: Optional[str] = None,
        dry_run: Optional[bool] = None,
        validation_mode: Optional[str] = None,
        delete_missing: Optional[bool] = None,
    ) -> dict:
        """POST /v1/creatives — bulk upsert (each item needs a stable creative_id).

        Pass a list of creatives (wrapped as ``{creatives: [...]}``) or a full body dict. ``dry_run`` validates without
        writing; ``delete_missing`` prunes creatives absent from the payload; ``idempotency_key`` dedupes retries.
        """
        body = dict(creatives) if _is_record(creatives) else {"creatives": creatives}
        if idempotency_key is not None:
            body["idempotency_key"] = idempotency_key
        if dry_run is not None:
            body["dry_run"] = dry_run
        if validation_mode is not None:
            body["validation_mode"] = validation_mode
        if delete_missing is not None:
            body["delete_missing"] = delete_missing
        return self._c._request("POST", "/v1/creatives", body=body, validate=_is_record)

    def list(self) -> dict:
        """GET /v1/creatives — your creative library."""
        return self._c._request("GET", "/v1/creatives", validate=_is_record)

    def delete(self, creative_id: str) -> dict:
        """DELETE /v1/creatives/{creative_id}."""
        creative_id = _require_id(creative_id, "creative_id")
        return self._c._request("DELETE", f"/v1/creatives/{urllib.parse.quote(creative_id, safe='')}",
                                validate=lambda b: _is_record(b) and b.get("ok") is True)


class _Diagnostics:
    """Owner-scoped 'why isn't it working' glass box: plain-English checks + fixes."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def get(self, domain: Optional[str] = None, format: Optional[str] = None,
            media_buy_id: Optional[str] = None) -> dict:
        """GET /v1/diagnostics — plain-English checks + fixes (optional domain/format/media_buy_id)."""
        query: dict = {}
        if domain is not None:
            query["domain"] = domain
        if format is not None:
            query["format"] = format
        if media_buy_id is not None:
            query["media_buy_id"] = media_buy_id
        return self._c._request("GET", "/v1/diagnostics", query=query, validate=_is_record)


class _Curator:
    """Supply Curator: demand-shaped candidate products from your observed supply. Seller-role bearer."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def candidates(self) -> dict:
        """GET /v1/curator/candidates — demand-shaped candidate products (read-only, not yet published)."""
        return self._c._request("GET", "/v1/curator/candidates",
                                validate=lambda b: _is_record(b) and isinstance(b.get("candidates"), list))

    def publish(self, all: bool = False, candidate_ids: Optional[list] = None) -> dict:
        """POST /v1/curator/publish — publish approved candidates (tagged auto). A write; NOT auto-retried."""
        return self._c._request("POST", "/v1/curator/publish",
                                body={"all": all, "candidate_ids": candidate_ids},
                                validate=lambda b: _is_record(b) and isinstance(b.get("count"), int))

    def get_auto(self) -> dict:
        """GET /v1/curator/auto — is full-auto curation on?"""
        return self._c._request("GET", "/v1/curator/auto",
                                validate=lambda b: _is_record(b) and isinstance(b.get("auto"), bool))

    def set_auto(self, enabled: bool) -> dict:
        """POST /v1/curator/auto — turn full-auto curation on/off."""
        return self._c._request("POST", "/v1/curator/auto", body={"enabled": enabled},
                                validate=lambda b: _is_record(b) and isinstance(b.get("auto"), bool))

    def report(self) -> dict:
        """GET /v1/curator/report — Curator usage + metering."""
        return self._c._request("GET", "/v1/curator/report", validate=_is_record)


class _Trade:
    """Epic 154 P5: the Execute API, the short list for trading between two agents. Aliases of the methods
    elsewhere on the client (the same operations carry the ``Execute`` tag in the contract); mirrors
    src/execute-core.js."""

    def __init__(self, client: "Railu") -> None:
        self._c = client

    def mandate(self, side: str) -> dict:
        """GET /v1/{side}/mandate — the agent's outer limits; its owner sets them."""
        return self._c.seller.mandate() if side == "seller" else self._c.buyer.mandate()

    def place(self, body: dict) -> Any:
        """POST /v1/supply — where the seller sells."""
        return self._c.create_supply(body=body)

    def offer(self, body: dict) -> Any:
        """POST /v1/offers — what the seller sells there, at its lowest price."""
        return self._c.create_offer(body=body)

    def propose(self, proposer_role: str, counterparty: str, product_ids: list, pricing: dict, **kw: Any) -> dict:
        """POST /v1/deals — propose terms to the other agent."""
        return self._c.deals.create(proposer_role, counterparty, product_ids, pricing, **kw)

    def get(self, deal_id: str) -> dict:
        """GET /v1/deals/{id} — the deal as it stands."""
        return self._c.deals.get(deal_id)

    def counter(self, deal_id: str, cpm: float) -> dict:
        """POST /v1/deals/{id}/counter — answer with other terms."""
        return self._c.deals.counter(deal_id, cpm)

    def accept(self, deal_id: str) -> dict:
        """POST /v1/deals/{id}/accept — agree to the terms as they stand."""
        return self._c.deals.lifecycle(deal_id, "accept")

    def decline(self, deal_id: str) -> dict:
        """POST /v1/deals/{id}/decline — refuse the terms."""
        return self._c.deals.decline(deal_id)

    def record(self, deal_id: str, version: Optional[Any] = None) -> Any:
        """GET /v1/deals/{id}/record — the signed record of what both sides agreed."""
        return self._c.get_deal_record(deal_id, version=version)

    def verify_record(self, rec: dict) -> Any:
        """POST /v1/deals/record/verify — check a deal record."""
        return self._c.verify_deal_record(body=rec)

    def execute(self, deal: dict, impression: Optional[dict] = None) -> dict:
        """POST /v1/execute — carry out one unit of an accepted deal; Railu signs a receipt."""
        return self._c.execute(deal, impression=impression)

    def verify_receipt(self, receipt: dict) -> dict:
        """POST /v1/execute/verify — check a receipt."""
        return self._c.verify_receipt(receipt)

    def receipt(self, execution_id: str) -> Any:
        """GET /v1/clears/{execution_id} — the shared record of one execution, for both sides."""
        return self._c.get_clear(execution_id)


class Railu(_GeneratedOps):
    """Sync, stdlib-only client over the railu /v1 REST surface."""

    def __init__(
        self,
        base_url: str = DEFAULT_BASE_URL,
        token: Optional[str] = None,
        timeout: float = 10.0,
        transport: Optional[Transport] = None,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self._token = token
        self._timeout = timeout
        self._transport = transport
        self.products = _Products(self)
        self.media_buys = _MediaBuys(self)
        self.connect = _Connect(self)
        self.proof = _Proof(self)
        self.trust = _Trust(self)
        self.campaign = _Campaign(self)
        self.inventory = _Inventory(self)
        self.seller = _Seller(self)
        self.buyer = _Buyer(self)
        self.property = _Property(self)
        self.deals = _Deals(self)
        self.webhooks = _Webhooks(self)
        self.settlements = _Settlements(self)
        self.payouts = _Payouts(self)
        self.radar = _Radar(self)
        self.creatives = _Creatives(self)
        self.diagnostics = _Diagnostics(self)
        self.curator = _Curator(self)
        self.trade = _Trade(self)  # Epic 154 P5: the Execute API

    # --- Meta ---
    def health(self) -> dict:
        """GET /v1/health."""
        return self._request(
            "GET",
            "/v1/health",
            validate=lambda b: _is_record(b) and "ok" in b,
        )

    def hello_card(self) -> dict:
        """GET /v1/hello — Railu's own signed self-introduction. Free, no key."""
        return self._request("GET", "/v1/hello", validate=_is_record)

    def hello(self, introduction: dict) -> dict:
        """POST /v1/hello — introduce your agent (name, protocols, ...) and get Railu's signed introduction back. Free."""
        if not _is_record(introduction):
            raise ValueError("introduction must be a dict")
        return self._request("POST", "/v1/hello", body=introduction, validate=_is_record)

    def request(self, method: str, path: str, *, query: Optional[dict] = None, body: Optional[dict] = None) -> Any:
        """Any /v1 call the client has no method for yet: ``client.request("GET", "/v1/deals")``. The same key, timeout,
        errors and money-safety rule as every method (a write is never retried). The contract: /v1/openapi.json."""
        method = str(method).upper()
        if method not in ("GET", "POST", "PUT", "PATCH", "DELETE"):
            raise ValueError("method must be GET, POST, PUT, PATCH or DELETE")
        if not isinstance(path, str) or not path.startswith("/"):
            raise ValueError("path must start with / (e.g. /v1/deals)")
        return self._request(method, path, query=query, body=body)

    def openapi(self) -> dict:
        """GET /v1/openapi.json — the raw contract."""
        return self._request("GET", "/v1/openapi.json", validate=_is_record)

    def openapi_core(self) -> dict:
        """GET /v1/openapi-core.json — the calls an agent needs first (about 110 KB)."""
        return self._request("GET", "/v1/openapi-core.json", validate=_is_record)

    def execute(self, deal: dict, bids: Optional[list] = None, impression: Optional[dict] = None) -> dict:
        """POST /v1/execute — run a whole deal in one call (Trust → clear → Proof → Settlement) and get a
        signed receipt back. Next: ``verify_receipt(receipt)``."""
        body: dict = {"deal": deal}
        if bids is not None:
            body["bids"] = bids
        if impression is not None:
            body["impression"] = impression
        return self._request(
            "POST", "/v1/execute", body=body,
            validate=lambda b: _is_record(b) and isinstance(b.get("execution_id"), str),
        )

    def verify_receipt(self, receipt: dict) -> dict:
        """POST /v1/execute/verify — check a receipt's Ed25519 signature against the published key, without
        trusting Railu. Send the receipt exactly as ``execute`` returned it. Answers ``verified`` and ``next``."""
        if not _is_record(receipt):
            raise ValueError("receipt must be the dict execute() returned")
        return self._request(
            "POST", "/v1/execute/verify", body=receipt,
            validate=lambda b: _is_record(b) and isinstance(b.get("verified"), bool),
        )

    # --- Transport ---
    def _http(
        self,
        method: str,
        url: str,
        headers: dict,
        body: Optional[str],
        timeout: float,
    ) -> "tuple[int, str]":
        """Default transport over urllib. Returns ``(status_code, body_text)``.

        An HTTP error status (4xx/5xx) is returned as ``(code, body)`` — not raised — so
        the retry/error logic in ``_request`` handles it uniformly. A network failure or
        timeout (``URLError``/socket timeout) propagates, and is NEVER retried.
        """
        data = body.encode("utf-8") if body is not None else None
        req_headers = dict(headers)
        req_headers.setdefault("User-Agent", USER_AGENT)  # else urllib sends the WAF-blocked "Python-urllib/*"
        req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.getcode(), resp.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode("utf-8")

    def _request(
        self,
        method: str,
        path: str,
        *,
        query: Optional[dict] = None,
        body: Optional[dict] = None,
        validate: Optional[Callable[[Any], bool]] = None,
        headers_extra: Optional[dict] = None,
        raw: bool = False,
    ) -> Any:
        url = self._base_url + path
        if query:
            # Token is NEVER placed in the query — only ``query`` params go here.
            qs = urllib.parse.urlencode(query)
            if qs:
                url = f"{url}?{qs}"

        headers: dict[str, str] = {"accept": "application/json"}
        if self._token:
            headers["authorization"] = f"Bearer {self._token}"
        for k, v in (headers_extra or {}).items():
            if v is not None and k.lower() not in ("authorization", "accept", "content-type"):
                headers[k] = str(v)

        body_text: Optional[str] = None
        if body is not None:
            headers["content-type"] = "application/json"
            # allow_nan=False: NaN/Infinity are invalid JSON (RFC 8259) — raise a clean, catchable
            # ValueError client-side instead of putting a malformed body on the wire.
            body_text = json.dumps(body, allow_nan=False)

        transport = self._transport or self._http

        # At most one retry; only GET+429 is retryable (see _is_retryable). A raised
        # network/timeout error propagates and is never retried.
        for attempt in range(2):
            status, text = transport(method, url, headers, body_text, self._timeout)

            if 200 <= status < 300:
                if status == 204 and not text:
                    return None
                if raw:
                    return text or ""  # a text body (CSV) handed back as it came
                if not text:
                    raise RailuError(status, "invalid_json", "Response body was empty.")
                try:
                    parsed = json.loads(text)
                except (ValueError, TypeError):
                    raise RailuError(status, "invalid_json", "Response was not valid JSON.")
                if validate is not None and not validate(parsed):
                    raise RailuError(
                        status,
                        "invalid_response",
                        "Server returned an unexpected response shape.",
                    )
                return parsed

            if _is_retryable(method, status) and attempt == 0:
                time.sleep(RETRY_BACKOFF_SECONDS)
                continue

            raise self._to_error(status, text)

        # Unreachable: the loop either returns or raises.
        raise RailuError(0, "error", "request failed")

    def _to_error(self, status: int, text: str) -> RailuError:
        code = "error"
        message = f"HTTP {status}"
        try:
            parsed = json.loads(text) if text else None
            if isinstance(parsed, dict) and isinstance(parsed.get("error"), str):
                code = parsed["error"]
                message = f"HTTP {status}: {code}"
        except (ValueError, TypeError):
            pass  # Non-JSON error body — keep the generic message. Never leak the token.
        return RailuError(status, code, message)
