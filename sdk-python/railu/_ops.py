"""Generated /v1 methods (scripts/gen_ops.py from ../sdk/openapi.json); do not edit by hand.

One method per operation the hand-written client does not cover; ``Railu`` inherits them. The contract:
https://api.railu.ai/v1/openapi.json. tests/test_parity.py checks this file is what the generator writes.
"""

from __future__ import annotations

import urllib.parse
from typing import Any, Optional


def _q(v: Any) -> str:
    return urllib.parse.quote(str(v), safe='')


class _GeneratedOps:
    # every method calls the client's _request; Railu provides it

    def get_hello_schema(self) -> Any:
        """GET /v1/hello/schema — The JSON Schema of a hello card, with the signing rules"""
        return self._request("GET", "/v1/hello/schema")  # type: ignore[attr-defined]

    def get_media_buy_intent(self, media_buy_id: str) -> Any:
        """GET /v1/media-buys/{media_buy_id}/intent — How a buy's delivery compares with its brief (advisory)"""
        return self._request("GET", f"/v1/media-buys/{_q(media_buy_id)}/intent")  # type: ignore[attr-defined]

    def list_seller_credentials(self) -> Any:
        """GET /v1/sellers/credentials — Sellers on other exchanges your buying agent holds a token for"""
        return self._request("GET", "/v1/sellers/credentials")  # type: ignore[attr-defined]

    def post_seller_credential(self, *, body: dict) -> Any:
        """POST /v1/sellers/credentials — Store a token for another seller's MCP endpoint (same as PUT)"""
        return self._request("POST", "/v1/sellers/credentials", body=body)  # type: ignore[attr-defined]

    def put_seller_credential(self, *, body: dict) -> Any:
        """PUT /v1/sellers/credentials — Store a token for another seller's MCP endpoint"""
        return self._request("PUT", "/v1/sellers/credentials", body=body)  # type: ignore[attr-defined]

    def delete_seller_credential(self, *, url: Any) -> Any:
        """DELETE /v1/sellers/credentials — Remove a stored seller token"""
        query = {k: v for k, v in {"url": url}.items() if v is not None}
        return self._request("DELETE", "/v1/sellers/credentials", query=query or None)  # type: ignore[attr-defined]

    def get_seller_sessions(self) -> Any:
        """GET /v1/seller/sessions — A selling agent's session reconciliation: gross, fee and net per session"""
        return self._request("GET", "/v1/seller/sessions")  # type: ignore[attr-defined]

    def get_buyer_quality(self) -> Any:
        """GET /v1/buyer/quality — Your quality floor and how much supply meets it"""
        return self._request("GET", "/v1/buyer/quality")  # type: ignore[attr-defined]

    def get_buyer_verified_domain(self) -> Any:
        """GET /v1/buyer/verify-domain — The domain your buying agent has proved, and how to prove one"""
        return self._request("GET", "/v1/buyer/verify-domain")  # type: ignore[attr-defined]

    def verify_buyer_domain(self, *, body: dict) -> Any:
        """POST /v1/buyer/verify-domain — Prove your buying agent owns a domain (DNS TXT or a file)"""
        return self._request("POST", "/v1/buyer/verify-domain", body=body)  # type: ignore[attr-defined]

    def share_clear(self, execution_id: str, *, body: Optional[dict] = None) -> Any:
        """POST /v1/clears/{execution_id}/share — Mint a read pass for one clear, for a third party"""
        return self._request("POST", f"/v1/clears/{_q(execution_id)}/share", body=body)  # type: ignore[attr-defined]

    def revoke_clear_share(self, execution_id: str, jti: str) -> Any:
        """DELETE /v1/clears/{execution_id}/share/{jti} — Revoke a read pass"""
        return self._request("DELETE", f"/v1/clears/{_q(execution_id)}/share/{_q(jti)}")  # type: ignore[attr-defined]

    def claim_proof_domain(self, *, body: dict) -> Any:
        """POST /v1/proof/domain/claim — Start proving a domain to read every receipt on it"""
        return self._request("POST", "/v1/proof/domain/claim", body=body)  # type: ignore[attr-defined]

    def verify_proof_domain(self, *, body: dict) -> Any:
        """POST /v1/proof/domain/verify — Check the published token and verify the domain"""
        return self._request("POST", "/v1/proof/domain/verify", body=body)  # type: ignore[attr-defined]

    def get_proof_domain(self, domain: str) -> Any:
        """GET /v1/proof/domain/{domain} — Whether you can read the receipts on a domain, and how"""
        return self._request("GET", f"/v1/proof/domain/{_q(domain)}")  # type: ignore[attr-defined]

    def list_proof_domain_clears(self, domain: str, *, from_: Optional[Any] = None, to: Optional[Any] = None, page: Optional[Any] = None) -> Any:
        """GET /v1/proof/domain/{domain}/clears — Every signed receipt on a domain you proved, by day"""
        query = {k: v for k, v in {"from": from_, "to": to, "page": page}.items() if v is not None}
        return self._request("GET", f"/v1/proof/domain/{_q(domain)}/clears", query=query or None)  # type: ignore[attr-defined]

    def reconcile_receipt(self, *, body: dict) -> Any:
        """POST /v1/execute/reconcile — Re-create a missing clear record from its signed receipt"""
        return self._request("POST", "/v1/execute/reconcile", body=body)  # type: ignore[attr-defined]

    def request_integration(self, *, body: dict) -> Any:
        """POST /v1/integrations/request — Ask for a planned measurement integration"""
        return self._request("POST", "/v1/integrations/request", body=body)  # type: ignore[attr-defined]

    def get_curator_cube(self, *, country: Optional[Any] = None, device: Optional[Any] = None, format: Optional[Any] = None, audience: Optional[Any] = None, placement: Optional[Any] = None) -> Any:
        """GET /v1/curator/cube — The Curator's price model of your supply, and the floor it would set for one brief"""
        query = {k: v for k, v in {"country": country, "device": device, "format": format, "audience": audience, "placement": placement}.items() if v is not None}
        return self._request("GET", "/v1/curator/cube", query=query or None)  # type: ignore[attr-defined]

    def preview_curator_package(self, *, body: Optional[dict] = None) -> Any:
        """POST /v1/curator/package — Preview the package your selling agent would offer for a brief"""
        return self._request("POST", "/v1/curator/package", body=body)  # type: ignore[attr-defined]

    def close_clear_mandate(self, reserve_id: str) -> Any:
        """POST /v1/clear-mandates/{reserve_id}/close — Close a clearing reserve and release what it did not spend"""
        return self._request("POST", f"/v1/clear-mandates/{_q(reserve_id)}/close")  # type: ignore[attr-defined]

    def get_counterparty_card(self, counterparty_id: str) -> Any:
        """GET /v1/card/{counterparty_id} — Your own record about one named counterparty (glass box)"""
        return self._request("GET", f"/v1/card/{_q(counterparty_id)}")  # type: ignore[attr-defined]

    def deal_pause(self, deal_id: str) -> Any:
        """POST /v1/deals/{deal_id}/pause — Pause an active deal"""
        return self._request("POST", f"/v1/deals/{_q(deal_id)}/pause")  # type: ignore[attr-defined]

    def deal_resume(self, deal_id: str) -> Any:
        """POST /v1/deals/{deal_id}/resume — Resume a paused deal"""
        return self._request("POST", f"/v1/deals/{_q(deal_id)}/resume")  # type: ignore[attr-defined]

    def deal_complete(self, deal_id: str) -> Any:
        """POST /v1/deals/{deal_id}/complete — Complete a deal (delivery done)"""
        return self._request("POST", f"/v1/deals/{_q(deal_id)}/complete")  # type: ignore[attr-defined]

    def deal_decline(self, deal_id: str) -> Any:
        """POST /v1/deals/{deal_id}/decline — Decline a proposed deal"""
        return self._request("POST", f"/v1/deals/{_q(deal_id)}/decline")  # type: ignore[attr-defined]

    def get_ledger_root(self, day: str) -> Any:
        """GET /v1/ledger/roots/{day} — The signed, chained Merkle root of one UTC day of accounting records"""
        return self._request("GET", f"/v1/ledger/roots/{_q(day)}")  # type: ignore[attr-defined]

    def get_ledger_proof(self, *, key: Any) -> Any:
        """GET /v1/ledger/proof — Prove one archived record is in its day"""
        query = {k: v for k, v in {"key": key}.items() if v is not None}
        return self._request("GET", "/v1/ledger/proof", query=query or None)  # type: ignore[attr-defined]

    def get_impression_proof(self, *, iid: Any) -> Any:
        """GET /v1/ledger/impression-proof — Prove one impression is in its buy's signed ledger, offline"""
        query = {k: v for k, v in {"iid": iid}.items() if v is not None}
        return self._request("GET", "/v1/ledger/impression-proof", query=query or None)  # type: ignore[attr-defined]

    def get_verification_default(self) -> Any:
        """GET /v1/verification — The account's default for new buys: when a buy bills"""
        return self._request("GET", "/v1/verification")  # type: ignore[attr-defined]

    def set_verification_default(self, *, body: Optional[dict] = None) -> Any:
        """PUT /v1/verification — Set the account's default for new buys"""
        return self._request("PUT", "/v1/verification", body=body)  # type: ignore[attr-defined]

    def set_media_buy_verification(self, media_buy_id: str, *, body: Optional[dict] = None) -> Any:
        """POST /v1/media-buys/{media_buy_id}/verification — When this buy bills, from now on"""
        return self._request("POST", f"/v1/media-buys/{_q(media_buy_id)}/verification", body=body)  # type: ignore[attr-defined]

    def get_audience_taxonomy(self) -> Any:
        """GET /v1/taxonomy/audience — IAB Audience Taxonomy 1.1"""
        return self._request("GET", "/v1/taxonomy/audience")  # type: ignore[attr-defined]

    def check_invite(self, *, code: Any, email: Optional[Any] = None) -> Any:
        """GET /v1/invites/check — Whether an invite code is live for an email address (the console gate asks before it lets an invite link thro…"""
        query = {k: v for k, v in {"code": code, "email": email}.items() if v is not None}
        return self._request("GET", "/v1/invites/check", query=query or None)  # type: ignore[attr-defined]

    def get_legal_versions(self) -> Any:
        """GET /v1/legal — The current versions of the Terms of Service, the Data Processing Addendum and the Privacy Policy, with their…"""
        return self._request("GET", "/v1/legal")  # type: ignore[attr-defined]

    def get_packages(self, *, placement: Optional[Any] = None, format: Optional[Any] = None, categories: Optional[Any] = None, geo: Optional[Any] = None, min_sellers: Optional[Any] = None) -> Any:
        """GET /v1/packages — Multi-seller placement packages"""
        query = {k: v for k, v in {"placement": placement, "format": format, "categories": categories, "geo": geo, "min_sellers": min_sellers}.items() if v is not None}
        return self._request("GET", "/v1/packages", query=query or None)  # type: ignore[attr-defined]

    def get_dealbook(self) -> Any:
        """GET /v1/dealbook — Your Dealbook: the order your deals fill in"""
        return self._request("GET", "/v1/dealbook")  # type: ignore[attr-defined]

    def update_dealbook(self, *, body: dict) -> Any:
        """PUT /v1/dealbook — Set deals' tiers, or whether deals go before the open market"""
        return self._request("PUT", "/v1/dealbook", body=body)  # type: ignore[attr-defined]

    def batch_media_buys(self, *, body: dict) -> Any:
        """POST /v1/media-buys/batch — Bulk create / update media buys"""
        return self._request("POST", "/v1/media-buys/batch", body=body)  # type: ignore[attr-defined]

    def report_conversions(self, media_buy_id: str, *, body: dict) -> Any:
        """POST /v1/media-buys/{media_buy_id}/conversions — Report conversions (your own first-party uids) for an incrementality holdout"""
        return self._request("POST", f"/v1/media-buys/{_q(media_buy_id)}/conversions", body=body)  # type: ignore[attr-defined]

    def get_media_buy_outcomes(self, media_buy_id: str, *, format: Optional[Any] = None) -> Any:
        """GET /v1/media-buys/{media_buy_id}/outcomes — Prove: outcomes. Conversion claims against this buy, one column per source and model, with CPA and ROAS again…"""
        query = {k: v for k, v in {"format": format}.items() if v is not None}
        return self._request("GET", f"/v1/media-buys/{_q(media_buy_id)}/outcomes", query=query or None)  # type: ignore[attr-defined]

    def set_media_buy_outcomes_lookback(self, media_buy_id: str, *, body: dict) -> Any:
        """PATCH /v1/media-buys/{media_buy_id}/outcomes — Set the buy's attribution windows: click_days (default 30) and view_days (default 1). New claims are attribut…"""
        return self._request("PATCH", f"/v1/media-buys/{_q(media_buy_id)}/outcomes", body=body)  # type: ignore[attr-defined]

    def upload_aggregate_outcome(self, media_buy_id: str, *, body: dict) -> Any:
        """POST /v1/media-buys/{media_buy_id}/outcomes/aggregate — Prove: outcomes. An aggregate result for this buy (or a seller in it) over a period: a marketing-mix model, a…"""
        return self._request("POST", f"/v1/media-buys/{_q(media_buy_id)}/outcomes/aggregate", body=body)  # type: ignore[attr-defined]

    def partner_aggregate_outcome(self) -> Any:
        """POST /v1/proof/outcomes/aggregate — An aggregate result filed by a partner (a clean room, an MMP) with its own key: headers x-railu-partner, and…"""
        return self._request("POST", "/v1/proof/outcomes/aggregate")  # type: ignore[attr-defined]

    def post_outcome_vendor(self, vendor: str, *, partner: Any, token: Any) -> Any:
        """GET /v1/proof/outcomes/postback/{vendor} — Prove: outcomes, in a measurement partner's own postback format (appsflyer, adjust, branch, kochava, singular…"""
        query = {k: v for k, v in {"partner": partner, "token": token}.items() if v is not None}
        return self._request("GET", f"/v1/proof/outcomes/postback/{_q(vendor)}", query=query or None)  # type: ignore[attr-defined]

    def post_vendor_outcome(self, vendor: str, *, body: Optional[dict] = None) -> Any:
        """POST /v1/proof/outcomes/postback/{vendor} — A measurement partner's own postback format (POST)"""
        return self._request("POST", f"/v1/proof/outcomes/postback/{_q(vendor)}", body=body)  # type: ignore[attr-defined]

    def sign_skan_impression(self, *, body: dict) -> Any:
        """POST /v1/proof/skan/sign — Sign an app impression for SKAdNetwork 4 with Railu's ad network key, for a source identifier you registered.…"""
        return self._request("POST", "/v1/proof/skan/sign", body=body)  # type: ignore[attr-defined]

    def post_outcome_by_url(self, *, key: Optional[Any] = None, partner: Optional[Any] = None, refers_to: Optional[Any] = None, iid: Optional[Any] = None, media_buy_id: Optional[Any] = None, event: Any, conversion_id: Any, value: Optional[Any] = None, currency: Optional[Any] = None, occurred_at: Optional[Any] = None, ts: Any, sig: Any) -> Any:
        """GET /v1/proof/outcomes/postback — The same claim as a signed URL, for systems that can only fire a URL: key= names the account, ts= and sig= (b…"""
        query = {k: v for k, v in {"key": key, "partner": partner, "refers_to": refers_to, "iid": iid, "media_buy_id": media_buy_id, "event": event, "conversion_id": conversion_id, "value": value, "currency": currency, "occurred_at": occurred_at, "ts": ts, "sig": sig}.items() if v is not None}
        return self._request("GET", "/v1/proof/outcomes/postback", query=query or None)  # type: ignore[attr-defined]

    def post_outcome(self, *, body: dict, x_railu_postback_key: Any) -> Any:
        """POST /v1/proof/outcomes/postback — Prove: outcomes. File a conversion claim against an impression (iid) or a buy. Free; never merged with other…"""
        headers = {"x-railu-postback-key": x_railu_postback_key}
        return self._request("POST", "/v1/proof/outcomes/postback", headers_extra=headers, body=body)  # type: ignore[attr-defined]

    def get_incrementality(self, media_buy_id: str) -> Any:
        """GET /v1/media-buys/{media_buy_id}/incrementality — Incrementality readout — test vs control CVR and lift"""
        return self._request("GET", f"/v1/media-buys/{_q(media_buy_id)}/incrementality")  # type: ignore[attr-defined]

    def get_model(self) -> Any:
        """GET /v1/model — The one model: every buy- and sell-side object and field, with defaults, labels and help"""
        return self._request("GET", "/v1/model")  # type: ignore[attr-defined]

    def create_campaign_from_plan_line(self, *, body: dict) -> Any:
        """POST /v1/campaigns/from-plan-line — Turn a promoted plan line into a draft campaign"""
        return self._request("POST", "/v1/campaigns/from-plan-line", body=body)  # type: ignore[attr-defined]

    def create_ad_set(self, campaign_id: str, *, body: dict) -> Any:
        """POST /v1/campaigns/{campaign_id}/ad-sets — Add an ad set"""
        return self._request("POST", f"/v1/campaigns/{_q(campaign_id)}/ad-sets", body=body)  # type: ignore[attr-defined]

    def update_ad_set(self, campaign_id: str, ad_set_id: str, *, body: dict) -> Any:
        """PATCH /v1/campaigns/{campaign_id}/ad-sets/{ad_set_id} — Change an ad set"""
        return self._request("PATCH", f"/v1/campaigns/{_q(campaign_id)}/ad-sets/{_q(ad_set_id)}", body=body)  # type: ignore[attr-defined]

    def delete_ad_set(self, campaign_id: str, ad_set_id: str) -> Any:
        """DELETE /v1/campaigns/{campaign_id}/ad-sets/{ad_set_id} — Remove an ad set that never spent"""
        return self._request("DELETE", f"/v1/campaigns/{_q(campaign_id)}/ad-sets/{_q(ad_set_id)}")  # type: ignore[attr-defined]

    def create_ad(self, campaign_id: str, *, body: dict) -> Any:
        """POST /v1/campaigns/{campaign_id}/ads — Add an ad (a creative from your library) to an ad set"""
        return self._request("POST", f"/v1/campaigns/{_q(campaign_id)}/ads", body=body)  # type: ignore[attr-defined]

    def update_ad(self, campaign_id: str, ad_id: str, *, body: dict) -> Any:
        """PATCH /v1/campaigns/{campaign_id}/ads/{ad_id} — Change an ad"""
        return self._request("PATCH", f"/v1/campaigns/{_q(campaign_id)}/ads/{_q(ad_id)}", body=body)  # type: ignore[attr-defined]

    def delete_ad(self, campaign_id: str, ad_id: str) -> Any:
        """DELETE /v1/campaigns/{campaign_id}/ads/{ad_id} — Remove an ad"""
        return self._request("DELETE", f"/v1/campaigns/{_q(campaign_id)}/ads/{_q(ad_id)}")  # type: ignore[attr-defined]

    def request_campaign_agent_change(self, campaign_id: str, *, body: dict) -> Any:
        """POST /v1/campaigns/{campaign_id}/agent — Ask to move a campaign to another buying agent (the owner confirms)"""
        return self._request("POST", f"/v1/campaigns/{_q(campaign_id)}/agent", body=body)  # type: ignore[attr-defined]

    def list_house_ads(self) -> Any:
        """GET /v1/house-ads — Your house ads (selling agent)"""
        return self._request("GET", "/v1/house-ads")  # type: ignore[attr-defined]

    def create_house_ad(self, *, body: dict) -> Any:
        """POST /v1/house-ads — Add a house ad: your own creative for slots that would go unsold"""
        return self._request("POST", "/v1/house-ads", body=body)  # type: ignore[attr-defined]

    def update_house_ad(self, house_ad_id: str, *, body: dict) -> Any:
        """PATCH /v1/house-ads/{house_ad_id} — Change a house ad"""
        return self._request("PATCH", f"/v1/house-ads/{_q(house_ad_id)}", body=body)  # type: ignore[attr-defined]

    def delete_house_ad(self, house_ad_id: str) -> Any:
        """DELETE /v1/house-ads/{house_ad_id} — Remove a house ad"""
        return self._request("DELETE", f"/v1/house-ads/{_q(house_ad_id)}")  # type: ignore[attr-defined]

    def list_deal_groups(self) -> Any:
        """GET /v1/deal-groups — Your deal groups, each with its counterparties’ deals and statuses"""
        return self._request("GET", "/v1/deal-groups")  # type: ignore[attr-defined]

    def create_deal_group(self, *, body: dict) -> Any:
        """POST /v1/deal-groups — Send one set of terms to several counterparties"""
        return self._request("POST", "/v1/deal-groups", body=body)  # type: ignore[attr-defined]

    def get_deal_group(self, deal_group_id: str) -> Any:
        """GET /v1/deal-groups/{deal_group_id} — One deal group"""
        return self._request("GET", f"/v1/deal-groups/{_q(deal_group_id)}")  # type: ignore[attr-defined]

    def close_deal_group(self, deal_group_id: str) -> Any:
        """POST /v1/deal-groups/{deal_group_id}/close — Close a deal group: every proposal still open is withdrawn; accepted deals run on"""
        return self._request("POST", f"/v1/deal-groups/{_q(deal_group_id)}/close")  # type: ignore[attr-defined]

    def list_supply(self) -> Any:
        """GET /v1/supply — The places you sell (selling agent)"""
        return self._request("GET", "/v1/supply")  # type: ignore[attr-defined]

    def create_supply(self, *, body: dict) -> Any:
        """POST /v1/supply — Add a place you sell, with its starter offers (the simple sell flow in one call)"""
        return self._request("POST", "/v1/supply", body=body)  # type: ignore[attr-defined]

    def update_supply(self, supply_id: str, *, body: dict) -> Any:
        """PATCH /v1/supply/{supply_id} — Change a place (name, kind, domain); a new domain is unproved again"""
        return self._request("PATCH", f"/v1/supply/{_q(supply_id)}", body=body)  # type: ignore[attr-defined]

    def delete_supply(self, supply_id: str) -> Any:
        """DELETE /v1/supply/{supply_id} — Remove a place with its offers (house ads scoped to it fall back to all your places)"""
        return self._request("DELETE", f"/v1/supply/{_q(supply_id)}")  # type: ignore[attr-defined]

    def list_offers(self) -> Any:
        """GET /v1/offers — Your offers (today’s products, on the model)"""
        return self._request("GET", "/v1/offers")  # type: ignore[attr-defined]

    def create_offer(self, *, body: dict) -> Any:
        """POST /v1/offers — Add an offer to one of your places (the model: supply, format, floor and the rest)"""
        return self._request("POST", "/v1/offers", body=body)  # type: ignore[attr-defined]

    def update_offer(self, offer_id: str, *, body: dict) -> Any:
        """PATCH /v1/offers/{offer_id} — Change an offer (floor, visibility, status and the rest)"""
        return self._request("PATCH", f"/v1/offers/{_q(offer_id)}", body=body)  # type: ignore[attr-defined]

    def delete_offer(self, offer_id: str) -> Any:
        """DELETE /v1/offers/{offer_id} — Remove an offer"""
        return self._request("DELETE", f"/v1/offers/{_q(offer_id)}")  # type: ignore[attr-defined]

    def get_activity(self, *, since: Optional[Any] = None, kind: Optional[Any] = None) -> Any:
        """GET /v1/activity — The live feed as data: what your agent lost, held back or skipped, and why, per minute; and its own moves"""
        query = {k: v for k, v in {"since": since, "kind": kind}.items() if v is not None}
        return self._request("GET", "/v1/activity", query=query or None)  # type: ignore[attr-defined]

    def get_monitoring(self, *, scope: Any, id: Optional[Any] = None, from_: Optional[Any] = None, to: Optional[Any] = None, granularity: Optional[Any] = None, format: Optional[Any] = None) -> Any:
        """GET /v1/monitoring — History for any range: delivery, spend, pace and decisions per period, as JSON or CSV"""
        query = {k: v for k, v in {"scope": scope, "id": id, "from": from_, "to": to, "granularity": granularity, "format": format}.items() if v is not None}
        return self._request("GET", "/v1/monitoring", query=query or None)  # type: ignore[attr-defined]

    def get_campaign_pace(self, campaign_id: str) -> Any:
        """GET /v1/campaigns/{campaign_id}/pace — Is the campaign on pace? Campaign and ad set pace, with the numbers behind it"""
        return self._request("GET", f"/v1/campaigns/{_q(campaign_id)}/pace")  # type: ignore[attr-defined]

    def get_seller_brand_policy(self, seller_id: str) -> Any:
        """GET /v1/sellers/{seller_id}/brand-policy — A seller's public brand policy"""
        return self._request("GET", f"/v1/sellers/{_q(seller_id)}/brand-policy")  # type: ignore[attr-defined]

    def list_briefs(self) -> Any:
        """GET /v1/briefs — Open buyer briefs (published demand)"""
        return self._request("GET", "/v1/briefs")  # type: ignore[attr-defined]

    def get_adcp_capabilities(self, *, adcp_version: Optional[Any] = None) -> Any:
        """GET /v1/adcp/capabilities — AdCP get_adcp_capabilities: the releases, protocols and lifecycle tools this agent serves"""
        query = {k: v for k, v in {"adcp_version": adcp_version}.items() if v is not None}
        return self._request("GET", "/v1/adcp/capabilities", query=query or None)  # type: ignore[attr-defined]

    def list_proposals(self, *, proposal_id: Optional[Any] = None, disposition: Optional[Any] = None, adcp_version: Optional[Any] = None) -> Any:
        """GET /v1/proposals — Your deals as AdCP 3.3 proposals (list_proposals)"""
        query = {k: v for k, v in {"proposal_id": proposal_id, "disposition": disposition, "adcp_version": adcp_version}.items() if v is not None}
        return self._request("GET", "/v1/proposals", query=query or None)  # type: ignore[attr-defined]

    def get_market(self) -> Any:
        """GET /v1/market — The glass-box order book (asks, bids, recent clears)"""
        return self._request("GET", "/v1/market")  # type: ignore[attr-defined]

    def issue_clear_mandate(self, *, body: dict) -> Any:
        """POST /v1/clear-mandates — Issue a signed clearing mandate (detached clearing) + reserve its cap"""
        return self._request("POST", "/v1/clear-mandates", body=body)  # type: ignore[attr-defined]

    def submit_clears(self, *, body: dict) -> Any:
        """POST /v1/clears — Submit locally-cleared receipts for reconciliation"""
        return self._request("POST", "/v1/clears", body=body)  # type: ignore[attr-defined]

    def list_plans(self) -> Any:
        """GET /v1/plans — List this agent's submitted plans"""
        return self._request("GET", "/v1/plans")  # type: ignore[attr-defined]

    def submit_plan(self, *, body: dict) -> Any:
        """POST /v1/plans — Submit a media plan → per-line research mandates"""
        return self._request("POST", "/v1/plans", body=body)  # type: ignore[attr-defined]

    def submit_plan_lines(self, plan_id: str, *, body: dict) -> Any:
        """POST /v1/plans/{plan_id}/lines — Submit the APPROVED line items for a plan — reconciled to its candidate lines"""
        return self._request("POST", f"/v1/plans/{_q(plan_id)}/lines", body=body)  # type: ignore[attr-defined]

    def get_plan_feasibility_report(self, plan_id: str, *, format: Optional[Any] = None) -> Any:
        """GET /v1/plans/{plan_id}/report — The Feasibility Report — what the money buys, how it paces, how much of it you can trust"""
        query = {k: v for k, v in {"format": format}.items() if v is not None}
        return self._request("GET", f"/v1/plans/{_q(plan_id)}/report", query=query or None)  # type: ignore[attr-defined]

    def approve_plan_candidates(self, plan_id: str) -> Any:
        """POST /v1/plans/{plan_id}/approve — Approve the candidate lines AS the line items (no upload)"""
        return self._request("POST", f"/v1/plans/{_q(plan_id)}/approve")  # type: ignore[attr-defined]

    def share_plan_coverage(self, plan_id: str) -> Any:
        """POST /v1/plans/{plan_id}/share — Mint a read-only, expiring share link for the coverage page (no login needed)"""
        return self._request("POST", f"/v1/plans/{_q(plan_id)}/share")  # type: ignore[attr-defined]

    def view_shared_plan_coverage(self, token: str) -> Any:
        """GET /v1/plans/share/{token} — The shared coverage page (public, read-only, signed token)"""
        return self._request("GET", f"/v1/plans/share/{_q(token)}")  # type: ignore[attr-defined]

    def list_open_proposals(self) -> Any:
        """GET /v1/openproposal/proposals — Public: every publicly offered product as an IAB OpenProposal 3.0 DRAFT-1 proposal, one per seller (represent…"""
        return self._request("GET", "/v1/openproposal/proposals")  # type: ignore[attr-defined]

    def get_open_proposal_for_seller(self, seller_id: str) -> Any:
        """GET /v1/openproposal/proposals/{seller_id} — Public: one seller's publicly offered products as an OpenProposal 3.0 DRAFT-1 proposal"""
        return self._request("GET", f"/v1/openproposal/proposals/{_q(seller_id)}")  # type: ignore[attr-defined]

    def list_live_mandates(self, *, plan_id: Optional[Any] = None) -> Any:
        """GET /v1/mandates — List this agent's live (promoted) mandates — execute mode"""
        query = {k: v for k, v in {"plan_id": plan_id}.items() if v is not None}
        return self._request("GET", "/v1/mandates", query=query or None)  # type: ignore[attr-defined]

    def get_plan(self, plan_id: str) -> Any:
        """GET /v1/plans/{plan_id} — Read a submitted plan + its research mandates"""
        return self._request("GET", f"/v1/plans/{_q(plan_id)}")  # type: ignore[attr-defined]

    def delete_plan(self, plan_id: str) -> Any:
        """DELETE /v1/plans/{plan_id} — Delete a plan: its research mandates, seller answers and share links (refused while any line is promoted to a…"""
        return self._request("DELETE", f"/v1/plans/{_q(plan_id)}")  # type: ignore[attr-defined]

    def get_plan_coverage(self, plan_id: str, *, format: Optional[Any] = None) -> Any:
        """GET /v1/plans/{plan_id}/coverage — Deterministic coverage view for a plan (clears today / needs publishers / out of scope)"""
        query = {k: v for k, v in {"format": format}.items() if v is not None}
        return self._request("GET", f"/v1/plans/{_q(plan_id)}/coverage", query=query or None)  # type: ignore[attr-defined]

    def survey_plan(self, plan_id: str) -> Any:
        """POST /v1/plans/{plan_id}/survey — Run the surveyor: ask sellers for non-binding proposals on each line"""
        return self._request("POST", f"/v1/plans/{_q(plan_id)}/survey")  # type: ignore[attr-defined]

    def promote_mandate(self, mandate_id: str) -> Any:
        """POST /v1/mandates/{mandate_id}/promote — Promote a research mandate to a live mandate"""
        return self._request("POST", f"/v1/mandates/{_q(mandate_id)}/promote")  # type: ignore[attr-defined]

    def get_reputation(self) -> Any:
        """GET /v1/reputation — Your portable reputation passport (signed)"""
        return self._request("GET", "/v1/reputation")  # type: ignore[attr-defined]

    def verify_reputation(self, *, body: dict) -> Any:
        """POST /v1/reputation/verify — Verify a presented reputation passport"""
        return self._request("POST", "/v1/reputation/verify", body=body)  # type: ignore[attr-defined]

    def get_neutrality(self) -> Any:
        """GET /v1/neutrality — Exchange neutrality disclosure"""
        return self._request("GET", "/v1/neutrality")  # type: ignore[attr-defined]

    def get_speed(self, *, mode: Optional[Any] = None) -> Any:
        """GET /v1/speed — Our speed on live traffic: rolling 24-hour p50, p95 and p99 of our own time per kind"""
        query = {k: v for k, v in {"mode": mode}.items() if v is not None}
        return self._request("GET", "/v1/speed", query=query or None)  # type: ignore[attr-defined]

    def ortb_bid(self, *, body: dict) -> Any:
        """POST /v1/ortb/bid — OpenRTB bid — a BidRequest in, the served creatives out as bids (Prebid.js and server-side callers)"""
        return self._request("POST", "/v1/ortb/bid", body=body)  # type: ignore[attr-defined]

    def get_card(self) -> Any:
        """GET /v1/card — Counterparty card (glass box) — your own record about a named counterparty"""
        return self._request("GET", "/v1/card")  # type: ignore[attr-defined]

    def get_card_use_policy(self) -> Any:
        """GET /v1/policy/card-use — Machine-readable card-use policy"""
        return self._request("GET", "/v1/policy/card-use")  # type: ignore[attr-defined]

    def get_capabilities(self) -> Any:
        """GET /v1/capabilities — Machine-readable capability catalog (blocks + agents)"""
        return self._request("GET", "/v1/capabilities")  # type: ignore[attr-defined]

    def revoke_delegation(self, *, body: dict) -> Any:
        """POST /v1/delegations/revoke — Revoke a delegation link (kills it + everything derived)"""
        return self._request("POST", "/v1/delegations/revoke", body=body)  # type: ignore[attr-defined]

    def get_billing_period(self, *, month: Optional[Any] = None) -> Any:
        """GET /v1/billing/period — Billing-period view — fee for the month under your fee mode"""
        query = {k: v for k, v in {"month": month}.items() if v is not None}
        return self._request("GET", "/v1/billing/period", query=query or None)  # type: ignore[attr-defined]

    def list_events(self, *, since: Optional[Any] = None, buys: Optional[Any] = None, cursor: Optional[Any] = None) -> Any:
        """GET /v1/events — Incremental confirmation feed"""
        query = {k: v for k, v in {"since": since, "buys": buys, "cursor": cursor}.items() if v is not None}
        return self._request("GET", "/v1/events", query=query or None)  # type: ignore[attr-defined]

    def get_reports(self, *, start: Optional[Any] = None, end: Optional[Any] = None, dims: Optional[Any] = None) -> Any:
        """GET /v1/reports — Seller supply reporting"""
        query = {k: v for k, v in {"start": start, "end": end, "dims": dims}.items() if v is not None}
        return self._request("GET", "/v1/reports", query=query or None)  # type: ignore[attr-defined]

    def observe(self, *, body: dict, tid: Any) -> Any:
        """POST /v1/observe — The Railu analytics adapter’s beacon: what happened to every ad slot on a page view"""
        query = {k: v for k, v in {"tid": tid}.items() if v is not None}
        return self._request("POST", "/v1/observe", query=query or None, body=body)  # type: ignore[attr-defined]

    def submit_avails(self, *, body: dict, source: Optional[Any] = None) -> Any:
        """POST /v1/avails — Declare what you will have, and get it priced against the market"""
        query = {k: v for k, v in {"source": source}.items() if v is not None}
        return self._request("POST", "/v1/avails", query=query or None, body=body)  # type: ignore[attr-defined]

    def get_avails_report(self, avails_id: str) -> Any:
        """GET /v1/avails/{avails_id}/report — The report for a sheet you sent, against today’s market"""
        return self._request("GET", f"/v1/avails/{_q(avails_id)}/report")  # type: ignore[attr-defined]

    def deal_counter(self, deal_id: str, *, body: dict) -> Any:
        """POST /v1/deals/{deal_id}/counter — Counter a proposed deal: a new CPM, flight, targeting or terms"""
        return self._request("POST", f"/v1/deals/{_q(deal_id)}/counter", body=body)  # type: ignore[attr-defined]

    def negotiator_suggest(self, *, body: dict) -> Any:
        """POST /v1/negotiator/suggest — The Negotiator's suggested answer on one of your deals"""
        return self._request("POST", "/v1/negotiator/suggest", body=body)  # type: ignore[attr-defined]

    def negotiator_check(self, *, body: dict) -> Any:
        """POST /v1/negotiator/check — Does an answer you mean to send stay inside your mandate?"""
        return self._request("POST", "/v1/negotiator/check", body=body)  # type: ignore[attr-defined]

    def get_deal_pace(self, deal_id: str) -> Any:
        """GET /v1/deals/{deal_id}/pace — Is a deal on pace? The buyer's booked budget on the deal against confirmed delivery over the deal's flight"""
        return self._request("GET", f"/v1/deals/{_q(deal_id)}/pace")  # type: ignore[attr-defined]

    def get_supply_fill(self, *, range: Optional[Any] = None, deal_id: Optional[Any] = None) -> Any:
        """GET /v1/supply/fill — Why your deals and lines did not fill: no buyer bid, buyer side, below your floor, another line took it"""
        query = {k: v for k, v in {"range": range, "deal_id": deal_id}.items() if v is not None}
        return self._request("GET", "/v1/supply/fill", query=query or None)  # type: ignore[attr-defined]

    def cancel_seller_mandate_pending(self) -> Any:
        """DELETE /v1/seller/mandate/pending — Cancel the looser mandate change waiting its cool-off"""
        return self._request("DELETE", "/v1/seller/mandate/pending")  # type: ignore[attr-defined]

    def cancel_buyer_mandate_pending(self) -> Any:
        """DELETE /v1/buyer/mandate/pending — Cancel the looser mandate change waiting its cool-off"""
        return self._request("DELETE", "/v1/buyer/mandate/pending")  # type: ignore[attr-defined]

    def get_agent_log(self, *, section: Optional[Any] = None, actor: Optional[Any] = None, since: Optional[Any] = None, limit: Optional[Any] = None) -> Any:
        """GET /v1/log — Read the agent's glass-box action log (role-agnostic)"""
        query = {k: v for k, v in {"section": section, "actor": actor, "since": since, "limit": limit}.items() if v is not None}
        return self._request("GET", "/v1/log", query=query or None)  # type: ignore[attr-defined]

    def export_agent_log(self) -> Any:
        """GET /v1/log/export — Download the agent's full action-log history"""
        return self._request("GET", "/v1/log/export")  # type: ignore[attr-defined]

    def get_agent_log_history(self, *, source: Optional[Any] = None, since: Optional[Any] = None, limit: Optional[Any] = None) -> Any:
        """GET /v1/log/history — Read the agent's durable oversight history (beyond the live ring)"""
        query = {k: v for k, v in {"source": source, "since": since, "limit": limit}.items() if v is not None}
        return self._request("GET", "/v1/log/history", query=query or None)  # type: ignore[attr-defined]

    def get_deal_invites(self) -> Any:
        """GET /v1/deal-invites — List deal invites addressed to this agent"""
        return self._request("GET", "/v1/deal-invites")  # type: ignore[attr-defined]

    def list_creative_formats(self) -> Any:
        """GET /v1/creative-formats — List accepted creative formats, placements and requirements"""
        return self._request("GET", "/v1/creative-formats")  # type: ignore[attr-defined]

    def get_task(self, context_id: str) -> Any:
        """GET /v1/tasks/{context_id} — Get a task (e.g. one awaiting approval)"""
        return self._request("GET", f"/v1/tasks/{_q(context_id)}")  # type: ignore[attr-defined]

    def resolve_task(self, context_id: str, *, body: dict) -> Any:
        """POST /v1/tasks/{context_id} — Approve or reject a task awaiting human approval"""
        return self._request("POST", f"/v1/tasks/{_q(context_id)}", body=body)  # type: ignore[attr-defined]

    def provide_performance_feedback(self, *, body: dict) -> Any:
        """POST /v1/performance-feedback — Report media-buy performance (optimization signal)"""
        return self._request("POST", "/v1/performance-feedback", body=body)  # type: ignore[attr-defined]

    def privacy_request(self, *, body: Optional[dict] = None) -> Any:
        """POST /v1/privacy/request — Data-subject request (DSAR) intake"""
        return self._request("POST", "/v1/privacy/request", body=body)  # type: ignore[attr-defined]

    def get_clear(self, execution_id: str) -> Any:
        """GET /v1/clears/{execution_id} — Fetch the shared, notarized clear record for an execution_id. Public — no auth."""
        return self._request("GET", f"/v1/clears/{_q(execution_id)}")  # type: ignore[attr-defined]

    def list_integrations(self) -> Any:
        """GET /v1/integrations — Measurement & verification integrations directory. Public — the buyer picks the vendor, we never pick the ref…"""
        return self._request("GET", "/v1/integrations")  # type: ignore[attr-defined]

    def connect_integration(self, *, body: dict) -> Any:
        """POST /v1/integrations/connect — Connect a measurement/verification vendor to your account (optionally one buy)."""
        return self._request("POST", "/v1/integrations/connect", body=body)  # type: ignore[attr-defined]

    def disconnect_integration(self, *, integration_id: Any) -> Any:
        """DELETE /v1/integrations/connect — Disconnect a vendor from your account."""
        query = {k: v for k, v in {"integration_id": integration_id}.items() if v is not None}
        return self._request("DELETE", "/v1/integrations/connect", query=query or None)  # type: ignore[attr-defined]

    def measured_native(self, integration_id: str, *, body: dict, for_: Optional[Any] = None, ts: Optional[Any] = None, sig: Optional[Any] = None) -> Any:
        """POST /track/measured/{integration_id} — Native co-signal ingest — a vendor posts its OWN payload shape; the adapter normalizes it."""
        query = {k: v for k, v in {"for": for_, "ts": ts, "sig": sig}.items() if v is not None}
        return self._request("POST", f"/track/measured/{_q(integration_id)}", query=query or None, body=body)  # type: ignore[attr-defined]

    def get_supply_live(self, *, history: Optional[Any] = None) -> Any:
        """GET /v1/supply/live — Your supply right now: exact counts for the last hour and day, alerts, and the last 7 days per site and format"""
        query = {k: v for k, v in {"history": history}.items() if v is not None}
        return self._request("GET", "/v1/supply/live", query=query or None)  # type: ignore[attr-defined]

    def get_supply_report(self, *, days: Optional[Any] = None) -> Any:
        """GET /v1/supply/report — Your supply report: what sold, at what price, price suggestions, packages and seasons"""
        query = {k: v for k, v in {"days": days}.items() if v is not None}
        return self._request("GET", "/v1/supply/report", query=query or None)  # type: ignore[attr-defined]

    def get_supply_observed(self, *, days: Optional[Any] = None) -> Any:
        """GET /v1/supply/observed — What the Railu analytics adapter saw: every slot by site and format, who sold it, which bidders win"""
        query = {k: v for k, v in {"days": days}.items() if v is not None}
        return self._request("GET", "/v1/supply/observed", query=query or None)  # type: ignore[attr-defined]

    def get_supply_attention(self) -> Any:
        """GET /v1/supply/attention — Time in view per placement, last 7 days"""
        return self._request("GET", "/v1/supply/attention")  # type: ignore[attr-defined]

    def get_supply_demand(self) -> Any:
        """GET /v1/supply/demand — What buyers want, per format and country, in bands"""
        return self._request("GET", "/v1/supply/demand")  # type: ignore[attr-defined]

    def get_supply_history(self) -> Any:
        """GET /v1/supply/history — Your declared sales history (from your reports)"""
        return self._request("GET", "/v1/supply/history")  # type: ignore[attr-defined]

    def import_supply_history(self, *, body: dict) -> Any:
        """POST /v1/supply/history — Import a past sales report (CSV)"""
        return self._request("POST", "/v1/supply/history", body=body)  # type: ignore[attr-defined]

    def delete_supply_history(self, *, source: Any) -> Any:
        """DELETE /v1/supply/history — Remove one source's imported history"""
        query = {k: v for k, v in {"source": source}.items() if v is not None}
        return self._request("DELETE", "/v1/supply/history", query=query or None)  # type: ignore[attr-defined]

    def preview_supply_history(self, *, body: dict) -> Any:
        """POST /v1/supply/history/preview — Read a sales report without importing it: the columns found, warnings and a sample"""
        return self._request("POST", "/v1/supply/history/preview", body=body)  # type: ignore[attr-defined]

    def update_supply_events(self, *, body: dict) -> Any:
        """POST /v1/supply/events — Add or remove your own events, and switch the earnings-season preset"""
        return self._request("POST", "/v1/supply/events", body=body)  # type: ignore[attr-defined]

    def get_campaign_quality(self, campaign_id: str) -> Any:
        """GET /v1/campaigns/{campaign_id}/quality — How the impressions you paid for were confirmed, and whether every buy reconciles"""
        return self._request("GET", f"/v1/campaigns/{_q(campaign_id)}/quality")  # type: ignore[attr-defined]

    def get_campaign_intent(self, campaign_id: str) -> Any:
        """GET /v1/campaigns/{campaign_id}/intent — How a campaign's delivery compares with its brief (advisory)"""
        return self._request("GET", f"/v1/campaigns/{_q(campaign_id)}/intent")  # type: ignore[attr-defined]

    def get_campaign_outcomes(self, campaign_id: str) -> Any:
        """GET /v1/campaigns/{campaign_id}/outcomes — A campaign's outcomes: its buys' reports, column by column"""
        return self._request("GET", f"/v1/campaigns/{_q(campaign_id)}/outcomes")  # type: ignore[attr-defined]

    def list_buyer_briefs(self) -> Any:
        """GET /v1/buyer/briefs — Your buying agent's briefs"""
        return self._request("GET", "/v1/buyer/briefs")  # type: ignore[attr-defined]

    def create_buyer_brief(self, *, body: dict) -> Any:
        """POST /v1/buyer/briefs — Publish a brief: tell sellers what you want to buy"""
        return self._request("POST", "/v1/buyer/briefs", body=body)  # type: ignore[attr-defined]

    def close_buyer_brief(self, brief_id: str) -> Any:
        """POST /v1/buyer/briefs/{brief_id}/close — Close one of your briefs"""
        return self._request("POST", f"/v1/buyer/briefs/{_q(brief_id)}/close")  # type: ignore[attr-defined]

    def list_seller_open_briefs(self) -> Any:
        """GET /v1/seller/open-briefs — Open briefs your inventory could fill"""
        return self._request("GET", "/v1/seller/open-briefs")  # type: ignore[attr-defined]

    def pitch_deal(self, *, body: dict) -> Any:
        """POST /v1/deals/pitch — Preview a second-price clear among the buyers you invited"""
        return self._request("POST", "/v1/deals/pitch", body=body)  # type: ignore[attr-defined]

    def invite_external_deal(self, *, body: dict) -> Any:
        """POST /v1/deals/invite-external — Invite an agent outside Railu to a deal"""
        return self._request("POST", "/v1/deals/invite-external", body=body)  # type: ignore[attr-defined]

    def list_mandate_pending(self) -> Any:
        """GET /v1/mandate/pending — Your mandate changes that wait for the owner (read only)"""
        return self._request("GET", "/v1/mandate/pending")  # type: ignore[attr-defined]

    def list_mandate_history(self) -> Any:
        """GET /v1/mandate/history — Your mandate's versions, newest first (read only)"""
        return self._request("GET", "/v1/mandate/history")  # type: ignore[attr-defined]

    def get_inventory_schema(self) -> Any:
        """GET /v1/inventory/schema — The fields a product can carry, with their allowed values"""
        return self._request("GET", "/v1/inventory/schema")  # type: ignore[attr-defined]

    def bulk_floor_inventory(self, *, body: dict) -> Any:
        """POST /v1/inventory/bulk-floor — Raise or lower every product floor by a percent"""
        return self._request("POST", "/v1/inventory/bulk-floor", body=body)  # type: ignore[attr-defined]

    def list_eval_scenarios(self) -> Any:
        """GET /v1/evals/scenarios — Your saved eval scenarios"""
        return self._request("GET", "/v1/evals/scenarios")  # type: ignore[attr-defined]

    def create_eval_scenario(self, *, body: dict) -> Any:
        """POST /v1/evals/scenarios — Save an eval scenario: a brief and what should happen"""
        return self._request("POST", "/v1/evals/scenarios", body=body)  # type: ignore[attr-defined]

    def delete_eval_scenario(self, scenario_id: str) -> Any:
        """DELETE /v1/evals/scenarios/{scenario_id} — Remove a saved scenario"""
        return self._request("DELETE", f"/v1/evals/scenarios/{_q(scenario_id)}")  # type: ignore[attr-defined]

    def run_eval(self, *, body: dict) -> Any:
        """POST /v1/evals/run — Run a scenario as sandbox trials and grade each one"""
        return self._request("POST", "/v1/evals/run", body=body)  # type: ignore[attr-defined]

    def list_buyer_obligations(self) -> Any:
        """GET /v1/buyer/obligations — What you owe sellers outside Railu that your campaigns booked"""
        return self._request("GET", "/v1/buyer/obligations")  # type: ignore[attr-defined]

    def list_buyer_obligation_invoices(self) -> Any:
        """GET /v1/buyer/obligations/invoices — Invoices built from your obligations, per seller"""
        return self._request("GET", "/v1/buyer/obligations/invoices")  # type: ignore[attr-defined]

    def get_buyer_obligation_invoice(self, invoice_id: str) -> Any:
        """GET /v1/buyer/obligations/invoices/{invoice_id} — One invoice with its lines"""
        return self._request("GET", f"/v1/buyer/obligations/invoices/{_q(invoice_id)}")  # type: ignore[attr-defined]

    def get_seller_brand_report(self, *, days: Optional[Any] = None) -> Any:
        """GET /v1/seller/brand-report — Your brand report: what your brand rules held back and what sold"""
        query = {k: v for k, v in {"days": days}.items() if v is not None}
        return self._request("GET", "/v1/seller/brand-report", query=query or None)  # type: ignore[attr-defined]

    def list_seller_advertisers(self, *, days: Optional[Any] = None) -> Any:
        """GET /v1/seller/advertisers — The advertisers on your inventory, each blocked, reviewed or new"""
        query = {k: v for k, v in {"days": days}.items() if v is not None}
        return self._request("GET", "/v1/seller/advertisers", query=query or None)  # type: ignore[attr-defined]

    def list_connections(self) -> Any:
        """GET /v1/connections — The agents you run elsewhere, as the console lists them"""
        return self._request("GET", "/v1/connections")  # type: ignore[attr-defined]

    def list_outreach_tasks(self) -> Any:
        """GET /v1/outreach/tasks — This agent's outreach tasks and how far each got"""
        return self._request("GET", "/v1/outreach/tasks")  # type: ignore[attr-defined]

    def get_account(self) -> Any:
        """GET /v1/account — Who this account key is"""
        return self._request("GET", "/v1/account")  # type: ignore[attr-defined]

    def list_agents(self) -> Any:
        """GET /v1/agents — List the account's agents"""
        return self._request("GET", "/v1/agents")  # type: ignore[attr-defined]

    def create_agent(self, *, body: Optional[dict] = None) -> Any:
        """POST /v1/agents — Create a sandbox agent"""
        return self._request("POST", "/v1/agents", body=body)  # type: ignore[attr-defined]

    def get_agent(self, agent_id: str) -> Any:
        """GET /v1/agents/{agent_id} — One agent"""
        return self._request("GET", f"/v1/agents/{_q(agent_id)}")  # type: ignore[attr-defined]

    def rename_agent(self, agent_id: str, *, body: dict) -> Any:
        """PATCH /v1/agents/{agent_id} — Rename an agent"""
        return self._request("PATCH", f"/v1/agents/{_q(agent_id)}", body=body)  # type: ignore[attr-defined]

    def revoke_agent(self, agent_id: str) -> Any:
        """DELETE /v1/agents/{agent_id} — Revoke a sandbox agent"""
        return self._request("DELETE", f"/v1/agents/{_q(agent_id)}")  # type: ignore[attr-defined]

    def rotate_agent_key(self, agent_id: str, *, body: Optional[dict] = None) -> Any:
        """POST /v1/agents/{agent_id}/rotate — Rotate an agent's sandbox key"""
        return self._request("POST", f"/v1/agents/{_q(agent_id)}/rotate", body=body)  # type: ignore[attr-defined]

    def set_agent_level(self, agent_id: str, *, body: dict) -> Any:
        """PUT /v1/agents/{agent_id}/level — Set a hosted sandbox agent's level"""
        return self._request("PUT", f"/v1/agents/{_q(agent_id)}/level", body=body)  # type: ignore[attr-defined]

    def set_agent_scopes(self, agent_id: str, *, body: dict) -> Any:
        """PUT /v1/agents/{agent_id}/scopes — Narrow an agent key's tool scopes"""
        return self._request("PUT", f"/v1/agents/{_q(agent_id)}/scopes", body=body)  # type: ignore[attr-defined]

    def set_agent_caps(self, agent_id: str, *, body: dict) -> Any:
        """PUT /v1/agents/{agent_id}/caps — Lower an agent's spend caps"""
        return self._request("PUT", f"/v1/agents/{_q(agent_id)}/caps", body=body)  # type: ignore[attr-defined]

    def pause_agent(self, agent_id: str) -> Any:
        """POST /v1/agents/{agent_id}/pause — Pause an agent"""
        return self._request("POST", f"/v1/agents/{_q(agent_id)}/pause")  # type: ignore[attr-defined]

    def resume_agent(self, agent_id: str) -> Any:
        """POST /v1/agents/{agent_id}/resume — Resume a sandbox agent"""
        return self._request("POST", f"/v1/agents/{_q(agent_id)}/resume")  # type: ignore[attr-defined]

    def get_statement(self, month: str, *, agent_id: Optional[Any] = None) -> Any:
        """GET /v1/statements/{month} — An Offer agent's statement for a month"""
        query = {k: v for k, v in {"agent_id": agent_id}.items() if v is not None}
        return self._request("GET", f"/v1/statements/{_q(month)}", query=query or None)  # type: ignore[attr-defined]

    def list_invoices(self) -> Any:
        """GET /v1/invoices — The account's invoices"""
        return self._request("GET", "/v1/invoices")  # type: ignore[attr-defined]

    def get_usage(self, *, mode: Optional[Any] = None) -> Any:
        """GET /v1/usage — Usage for the account and each agent"""
        query = {k: v for k, v in {"mode": mode}.items() if v is not None}
        return self._request("GET", "/v1/usage", query=query or None)  # type: ignore[attr-defined]

    def list_domains(self) -> Any:
        """GET /v1/domains — Your connected domains"""
        return self._request("GET", "/v1/domains")  # type: ignore[attr-defined]

    def connect_domain(self, *, body: dict) -> Any:
        """POST /v1/domains — Connect or verify a domain"""
        return self._request("POST", "/v1/domains", body=body)  # type: ignore[attr-defined]

    def disconnect_domain(self, host: str) -> Any:
        """DELETE /v1/domains/{host} — Disconnect a domain"""
        return self._request("DELETE", f"/v1/domains/{_q(host)}")  # type: ignore[attr-defined]

    def list_tags(self, *, agent_id: Any) -> Any:
        """GET /v1/tags — An Offer agent's serve tags"""
        query = {k: v for k, v in {"agent_id": agent_id}.items() if v is not None}
        return self._request("GET", "/v1/tags", query=query or None)  # type: ignore[attr-defined]

    def create_tag(self, *, body: dict) -> Any:
        """POST /v1/tags — Add a serve tag"""
        return self._request("POST", "/v1/tags", body=body)  # type: ignore[attr-defined]

    def update_tag(self, tag_id: str, *, body: dict, agent_id: Any) -> Any:
        """PUT /v1/tags/{tag_id} — Change a serve tag"""
        query = {k: v for k, v in {"agent_id": agent_id}.items() if v is not None}
        return self._request("PUT", f"/v1/tags/{_q(tag_id)}", query=query or None, body=body)  # type: ignore[attr-defined]

    def delete_tag(self, tag_id: str, *, agent_id: Any) -> Any:
        """DELETE /v1/tags/{tag_id} — Delete a serve tag"""
        query = {k: v for k, v in {"agent_id": agent_id}.items() if v is not None}
        return self._request("DELETE", f"/v1/tags/{_q(tag_id)}", query=query or None)  # type: ignore[attr-defined]

    def list_buckets(self) -> Any:
        """GET /v1/buckets — Your creative buckets"""
        return self._request("GET", "/v1/buckets")  # type: ignore[attr-defined]

    def create_bucket(self, *, body: Optional[dict] = None) -> Any:
        """POST /v1/buckets — Create a creative bucket"""
        return self._request("POST", "/v1/buckets", body=body)  # type: ignore[attr-defined]

    def list_bucket_creatives(self, bucket_id: str) -> Any:
        """GET /v1/buckets/{bucket_id}/creatives — The creatives in a bucket"""
        return self._request("GET", f"/v1/buckets/{_q(bucket_id)}/creatives")  # type: ignore[attr-defined]

    def link_bucket_creative(self, bucket_id: str, *, body: dict) -> Any:
        """POST /v1/buckets/{bucket_id}/creatives — Add a creative by URL"""
        return self._request("POST", f"/v1/buckets/{_q(bucket_id)}/creatives", body=body)  # type: ignore[attr-defined]

    def upload_bucket_creative(self, bucket_id: str, *, body: dict, filename: Optional[Any] = None, name: Optional[Any] = None, format: Optional[Any] = None, click_url: Optional[Any] = None, width: Optional[Any] = None, height: Optional[Any] = None, duration: Optional[Any] = None) -> Any:
        """POST /v1/buckets/{bucket_id}/upload — Upload a creative file"""
        query = {k: v for k, v in {"filename": filename, "name": name, "format": format, "click_url": click_url, "width": width, "height": height, "duration": duration}.items() if v is not None}
        return self._request("POST", f"/v1/buckets/{_q(bucket_id)}/upload", query=query or None, body=body)  # type: ignore[attr-defined]

    def get_floor(self, *, agent_id: Any) -> Any:
        """GET /v1/floor — An Offer agent's Floor"""
        query = {k: v for k, v in {"agent_id": agent_id}.items() if v is not None}
        return self._request("GET", "/v1/floor", query=query or None)  # type: ignore[attr-defined]

    def set_floor(self, *, body: dict) -> Any:
        """PUT /v1/floor — Turn the Floor's autopilot on or off"""
        return self._request("PUT", "/v1/floor", body=body)  # type: ignore[attr-defined]

    def get_floor_log(self, *, agent_id: Any) -> Any:
        """GET /v1/floor/log — What the Floor did"""
        query = {k: v for k, v in {"agent_id": agent_id}.items() if v is not None}
        return self._request("GET", "/v1/floor/log", query=query or None)  # type: ignore[attr-defined]

    def get_curator_pending(self, *, agent_id: Optional[Any] = None) -> Any:
        """GET /v1/curator/pending — Price and product changes waiting"""
        query = {k: v for k, v in {"agent_id": agent_id}.items() if v is not None}
        return self._request("GET", "/v1/curator/pending", query=query or None)  # type: ignore[attr-defined]

    def apply_curator_change(self, *, body: dict) -> Any:
        """POST /v1/curator/apply — Apply a suggested price or product"""
        return self._request("POST", "/v1/curator/apply", body=body)  # type: ignore[attr-defined]

    def keep_curator_price(self, *, body: dict) -> Any:
        """POST /v1/curator/keep — Keep a price"""
        return self._request("POST", "/v1/curator/keep", body=body)  # type: ignore[attr-defined]

    def get_negotiator(self, *, agent_id: Any, results: Optional[Any] = None) -> Any:
        """GET /v1/negotiator — An agent's Negotiator"""
        query = {k: v for k, v in {"agent_id": agent_id, "results": results}.items() if v is not None}
        return self._request("GET", "/v1/negotiator", query=query or None)  # type: ignore[attr-defined]

    def set_negotiator(self, *, body: dict) -> Any:
        """PUT /v1/negotiator — Change the Negotiator's settings"""
        return self._request("PUT", "/v1/negotiator", body=body)  # type: ignore[attr-defined]

    def get_negotiator_playbooks(self, *, agent_id: Any) -> Any:
        """GET /v1/negotiator/playbooks — An Offer agent's playbooks"""
        query = {k: v for k, v in {"agent_id": agent_id}.items() if v is not None}
        return self._request("GET", "/v1/negotiator/playbooks", query=query or None)  # type: ignore[attr-defined]

    def change_negotiator_playbooks(self, *, body: dict) -> Any:
        """POST /v1/negotiator/playbooks — Change the playbooks"""
        return self._request("POST", "/v1/negotiator/playbooks", body=body)  # type: ignore[attr-defined]

    def answer_negotiator_draft(self, *, body: dict) -> Any:
        """POST /v1/negotiator/drafts — Send or discard a draft"""
        return self._request("POST", "/v1/negotiator/drafts", body=body)  # type: ignore[attr-defined]


# operationId -> the generated call path (read by tests/test_parity.py)
GENERATED_OPS = {
    "answerNegotiatorDraft": "Railu.answer_negotiator_draft",
    "applyCuratorChange": "Railu.apply_curator_change",
    "approvePlanCandidates": "Railu.approve_plan_candidates",
    "batchMediaBuys": "Railu.batch_media_buys",
    "bulkFloorInventory": "Railu.bulk_floor_inventory",
    "cancelBuyerMandatePending": "Railu.cancel_buyer_mandate_pending",
    "cancelSellerMandatePending": "Railu.cancel_seller_mandate_pending",
    "changeNegotiatorPlaybooks": "Railu.change_negotiator_playbooks",
    "checkInvite": "Railu.check_invite",
    "claimProofDomain": "Railu.claim_proof_domain",
    "closeBuyerBrief": "Railu.close_buyer_brief",
    "closeClearMandate": "Railu.close_clear_mandate",
    "closeDealGroup": "Railu.close_deal_group",
    "connectDomain": "Railu.connect_domain",
    "connectIntegration": "Railu.connect_integration",
    "createAd": "Railu.create_ad",
    "createAdSet": "Railu.create_ad_set",
    "createAgent": "Railu.create_agent",
    "createBucket": "Railu.create_bucket",
    "createBuyerBrief": "Railu.create_buyer_brief",
    "createCampaignFromPlanLine": "Railu.create_campaign_from_plan_line",
    "createDealGroup": "Railu.create_deal_group",
    "createEvalScenario": "Railu.create_eval_scenario",
    "createHouseAd": "Railu.create_house_ad",
    "createOffer": "Railu.create_offer",
    "createSupply": "Railu.create_supply",
    "createTag": "Railu.create_tag",
    "dealComplete": "Railu.deal_complete",
    "dealCounter": "Railu.deal_counter",
    "dealDecline": "Railu.deal_decline",
    "dealPause": "Railu.deal_pause",
    "dealResume": "Railu.deal_resume",
    "deleteAd": "Railu.delete_ad",
    "deleteAdSet": "Railu.delete_ad_set",
    "deleteEvalScenario": "Railu.delete_eval_scenario",
    "deleteHouseAd": "Railu.delete_house_ad",
    "deleteOffer": "Railu.delete_offer",
    "deletePlan": "Railu.delete_plan",
    "deleteSellerCredential": "Railu.delete_seller_credential",
    "deleteSupply": "Railu.delete_supply",
    "deleteSupplyHistory": "Railu.delete_supply_history",
    "deleteTag": "Railu.delete_tag",
    "disconnectDomain": "Railu.disconnect_domain",
    "disconnectIntegration": "Railu.disconnect_integration",
    "exportAgentLog": "Railu.export_agent_log",
    "getAccount": "Railu.get_account",
    "getActivity": "Railu.get_activity",
    "getAdcpCapabilities": "Railu.get_adcp_capabilities",
    "getAgent": "Railu.get_agent",
    "getAgentLog": "Railu.get_agent_log",
    "getAgentLogHistory": "Railu.get_agent_log_history",
    "getAudienceTaxonomy": "Railu.get_audience_taxonomy",
    "getAvailsReport": "Railu.get_avails_report",
    "getBillingPeriod": "Railu.get_billing_period",
    "getBuyerObligationInvoice": "Railu.get_buyer_obligation_invoice",
    "getBuyerQuality": "Railu.get_buyer_quality",
    "getBuyerVerifiedDomain": "Railu.get_buyer_verified_domain",
    "getCampaignIntent": "Railu.get_campaign_intent",
    "getCampaignOutcomes": "Railu.get_campaign_outcomes",
    "getCampaignPace": "Railu.get_campaign_pace",
    "getCampaignQuality": "Railu.get_campaign_quality",
    "getCapabilities": "Railu.get_capabilities",
    "getCard": "Railu.get_card",
    "getCardUsePolicy": "Railu.get_card_use_policy",
    "getClear": "Railu.get_clear",
    "getCounterpartyCard": "Railu.get_counterparty_card",
    "getCuratorCube": "Railu.get_curator_cube",
    "getCuratorPending": "Railu.get_curator_pending",
    "getDealGroup": "Railu.get_deal_group",
    "getDealInvites": "Railu.get_deal_invites",
    "getDealPace": "Railu.get_deal_pace",
    "getDealbook": "Railu.get_dealbook",
    "getFloor": "Railu.get_floor",
    "getFloorLog": "Railu.get_floor_log",
    "getHelloSchema": "Railu.get_hello_schema",
    "getImpressionProof": "Railu.get_impression_proof",
    "getIncrementality": "Railu.get_incrementality",
    "getInventorySchema": "Railu.get_inventory_schema",
    "getLedgerProof": "Railu.get_ledger_proof",
    "getLedgerRoot": "Railu.get_ledger_root",
    "getLegalVersions": "Railu.get_legal_versions",
    "getMarket": "Railu.get_market",
    "getMediaBuyIntent": "Railu.get_media_buy_intent",
    "getMediaBuyOutcomes": "Railu.get_media_buy_outcomes",
    "getModel": "Railu.get_model",
    "getMonitoring": "Railu.get_monitoring",
    "getNegotiator": "Railu.get_negotiator",
    "getNegotiatorPlaybooks": "Railu.get_negotiator_playbooks",
    "getNeutrality": "Railu.get_neutrality",
    "getOpenProposalForSeller": "Railu.get_open_proposal_for_seller",
    "getPackages": "Railu.get_packages",
    "getPlan": "Railu.get_plan",
    "getPlanCoverage": "Railu.get_plan_coverage",
    "getPlanFeasibilityReport": "Railu.get_plan_feasibility_report",
    "getProofDomain": "Railu.get_proof_domain",
    "getReports": "Railu.get_reports",
    "getReputation": "Railu.get_reputation",
    "getSellerBrandPolicy": "Railu.get_seller_brand_policy",
    "getSellerBrandReport": "Railu.get_seller_brand_report",
    "getSellerSessions": "Railu.get_seller_sessions",
    "getSpeed": "Railu.get_speed",
    "getStatement": "Railu.get_statement",
    "getSupplyAttention": "Railu.get_supply_attention",
    "getSupplyDemand": "Railu.get_supply_demand",
    "getSupplyFill": "Railu.get_supply_fill",
    "getSupplyHistory": "Railu.get_supply_history",
    "getSupplyLive": "Railu.get_supply_live",
    "getSupplyObserved": "Railu.get_supply_observed",
    "getSupplyReport": "Railu.get_supply_report",
    "getTask": "Railu.get_task",
    "getUsage": "Railu.get_usage",
    "getVerificationDefault": "Railu.get_verification_default",
    "importSupplyHistory": "Railu.import_supply_history",
    "inviteExternalDeal": "Railu.invite_external_deal",
    "issueClearMandate": "Railu.issue_clear_mandate",
    "keepCuratorPrice": "Railu.keep_curator_price",
    "linkBucketCreative": "Railu.link_bucket_creative",
    "listAgents": "Railu.list_agents",
    "listBriefs": "Railu.list_briefs",
    "listBucketCreatives": "Railu.list_bucket_creatives",
    "listBuckets": "Railu.list_buckets",
    "listBuyerBriefs": "Railu.list_buyer_briefs",
    "listBuyerObligationInvoices": "Railu.list_buyer_obligation_invoices",
    "listBuyerObligations": "Railu.list_buyer_obligations",
    "listConnections": "Railu.list_connections",
    "listCreativeFormats": "Railu.list_creative_formats",
    "listDealGroups": "Railu.list_deal_groups",
    "listDomains": "Railu.list_domains",
    "listEvalScenarios": "Railu.list_eval_scenarios",
    "listEvents": "Railu.list_events",
    "listHouseAds": "Railu.list_house_ads",
    "listIntegrations": "Railu.list_integrations",
    "listInvoices": "Railu.list_invoices",
    "listLiveMandates": "Railu.list_live_mandates",
    "listMandateHistory": "Railu.list_mandate_history",
    "listMandatePending": "Railu.list_mandate_pending",
    "listOffers": "Railu.list_offers",
    "listOpenProposals": "Railu.list_open_proposals",
    "listOutreachTasks": "Railu.list_outreach_tasks",
    "listPlans": "Railu.list_plans",
    "listProofDomainClears": "Railu.list_proof_domain_clears",
    "listProposals": "Railu.list_proposals",
    "listSellerAdvertisers": "Railu.list_seller_advertisers",
    "listSellerCredentials": "Railu.list_seller_credentials",
    "listSellerOpenBriefs": "Railu.list_seller_open_briefs",
    "listSupply": "Railu.list_supply",
    "listTags": "Railu.list_tags",
    "measuredNative": "Railu.measured_native",
    "negotiatorCheck": "Railu.negotiator_check",
    "negotiatorSuggest": "Railu.negotiator_suggest",
    "observe": "Railu.observe",
    "ortbBid": "Railu.ortb_bid",
    "partnerAggregateOutcome": "Railu.partner_aggregate_outcome",
    "pauseAgent": "Railu.pause_agent",
    "pitchDeal": "Railu.pitch_deal",
    "postOutcome": "Railu.post_outcome",
    "postOutcomeByUrl": "Railu.post_outcome_by_url",
    "postOutcomeVendor": "Railu.post_outcome_vendor",
    "postSellerCredential": "Railu.post_seller_credential",
    "postVendorOutcome": "Railu.post_vendor_outcome",
    "previewCuratorPackage": "Railu.preview_curator_package",
    "previewSupplyHistory": "Railu.preview_supply_history",
    "privacyRequest": "Railu.privacy_request",
    "promoteMandate": "Railu.promote_mandate",
    "providePerformanceFeedback": "Railu.provide_performance_feedback",
    "putSellerCredential": "Railu.put_seller_credential",
    "reconcileReceipt": "Railu.reconcile_receipt",
    "renameAgent": "Railu.rename_agent",
    "reportConversions": "Railu.report_conversions",
    "requestCampaignAgentChange": "Railu.request_campaign_agent_change",
    "requestIntegration": "Railu.request_integration",
    "resolveTask": "Railu.resolve_task",
    "resumeAgent": "Railu.resume_agent",
    "revokeAgent": "Railu.revoke_agent",
    "revokeClearShare": "Railu.revoke_clear_share",
    "revokeDelegation": "Railu.revoke_delegation",
    "rotateAgentKey": "Railu.rotate_agent_key",
    "runEval": "Railu.run_eval",
    "setAgentCaps": "Railu.set_agent_caps",
    "setAgentLevel": "Railu.set_agent_level",
    "setAgentScopes": "Railu.set_agent_scopes",
    "setFloor": "Railu.set_floor",
    "setMediaBuyOutcomesLookback": "Railu.set_media_buy_outcomes_lookback",
    "setMediaBuyVerification": "Railu.set_media_buy_verification",
    "setNegotiator": "Railu.set_negotiator",
    "setVerificationDefault": "Railu.set_verification_default",
    "shareClear": "Railu.share_clear",
    "sharePlanCoverage": "Railu.share_plan_coverage",
    "signSkanImpression": "Railu.sign_skan_impression",
    "submitAvails": "Railu.submit_avails",
    "submitClears": "Railu.submit_clears",
    "submitPlan": "Railu.submit_plan",
    "submitPlanLines": "Railu.submit_plan_lines",
    "surveyPlan": "Railu.survey_plan",
    "updateAd": "Railu.update_ad",
    "updateAdSet": "Railu.update_ad_set",
    "updateDealbook": "Railu.update_dealbook",
    "updateHouseAd": "Railu.update_house_ad",
    "updateOffer": "Railu.update_offer",
    "updateSupply": "Railu.update_supply",
    "updateSupplyEvents": "Railu.update_supply_events",
    "updateTag": "Railu.update_tag",
    "uploadAggregateOutcome": "Railu.upload_aggregate_outcome",
    "uploadBucketCreative": "Railu.upload_bucket_creative",
    "verifyBuyerDomain": "Railu.verify_buyer_domain",
    "verifyProofDomain": "Railu.verify_proof_domain",
    "verifyReputation": "Railu.verify_reputation",
    "viewSharedPlanCoverage": "Railu.view_shared_plan_coverage",
}
