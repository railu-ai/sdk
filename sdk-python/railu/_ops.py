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

    def get_ledger_root(self, day: str, *, segments: Optional[Any] = None) -> Any:
        """GET /v1/ledger/roots/{day} — The signed, chained Merkle root of one UTC day of accounting records"""
        query = {k: v for k, v in {"segments": segments}.items() if v is not None}
        return self._request("GET", f"/v1/ledger/roots/{_q(day)}", query=query or None)  # type: ignore[attr-defined]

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

    def list_direct_campaigns(self) -> Any:
        """GET /v1/direct-campaigns — Your direct campaigns: sales to your own advertisers who are not on Railu (selling agent)"""
        return self._request("GET", "/v1/direct-campaigns")  # type: ignore[attr-defined]

    def create_direct_campaign(self, *, body: dict) -> Any:
        """POST /v1/direct-campaigns — Book a direct campaign for an advertiser who is not on Railu"""
        return self._request("POST", "/v1/direct-campaigns", body=body)  # type: ignore[attr-defined]

    def get_direct_campaign(self, campaign_id: str) -> Any:
        """GET /v1/direct-campaigns/{campaign_id} — One direct campaign, with its delivery"""
        return self._request("GET", f"/v1/direct-campaigns/{_q(campaign_id)}")  # type: ignore[attr-defined]

    def update_direct_campaign(self, campaign_id: str, *, body: dict) -> Any:
        """PATCH /v1/direct-campaigns/{campaign_id} — Pause, resume or end a direct campaign, change its priority, raise its goal or move its end later"""
        return self._request("PATCH", f"/v1/direct-campaigns/{_q(campaign_id)}", body=body)  # type: ignore[attr-defined]

    def end_direct_campaign(self, campaign_id: str) -> Any:
        """DELETE /v1/direct-campaigns/{campaign_id} — End a direct campaign now (what it delivered stays on your ledger and statement)"""
        return self._request("DELETE", f"/v1/direct-campaigns/{_q(campaign_id)}")  # type: ignore[attr-defined]

    def get_stitcher(self) -> Any:
        """GET /v1/stitcher — Railu as your SSAI stitcher’s ad decision server: the URL per stitcher and your fallback (selling agent)"""
        return self._request("GET", "/v1/stitcher")  # type: ignore[attr-defined]

    def update_stitcher(self, *, body: dict) -> Any:
        """PUT /v1/stitcher — Set your fallback: your own ad server’s VAST tag, for every break or part of a break Railu does not fill"""
        return self._request("PUT", "/v1/stitcher", body=body)  # type: ignore[attr-defined]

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

    def verify_supply(self, supply_id: str, *, body: Optional[dict] = None) -> Any:
        """POST /v1/supply/{supply_id}/verify — Prove a place is yours now (adagents.json, then ads.txt or app-ads.txt)"""
        return self._request("POST", f"/v1/supply/{_q(supply_id)}/verify", body=body)  # type: ignore[attr-defined]

    def get_supply_attestation(self, supply_id: str) -> Any:
        """GET /v1/supply/{supply_id}/attestation — What the place’s ads.txt and app-ads.txt say about you, as the serve last read them"""
        return self._request("GET", f"/v1/supply/{_q(supply_id)}/attestation")  # type: ignore[attr-defined]

    def check_supply_attestation(self, supply_id: str) -> Any:
        """POST /v1/supply/{supply_id}/attestation/check — Read the place’s ads.txt and app-ads.txt again, now"""
        return self._request("POST", f"/v1/supply/{_q(supply_id)}/attestation/check")  # type: ignore[attr-defined]

    def lookup_site(self, *, domain: Any) -> Any:
        """GET /v1/sites/lookup — What a site says about itself: its name, languages, ads.txt and its own apps"""
        query = {k: v for k, v in {"domain": domain}.items() if v is not None}
        return self._request("GET", "/v1/sites/lookup", query=query or None)  # type: ignore[attr-defined]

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

    def list_sandbox_counterparties(self, *, side: Optional[Any] = None) -> Any:
        """GET /v1/sandbox/counterparties — The sandbox test sellers and buyers, a card each"""
        query = {k: v for k, v in {"side": side}.items() if v is not None}
        return self._request("GET", "/v1/sandbox/counterparties", query=query or None)  # type: ignore[attr-defined]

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

    def list_open_proposals(self, *, representation: Optional[Any] = None) -> Any:
        """GET /v1/openproposal/proposals — Public: every live seller's public products as an IAB OpenProposal 1.0 proposal, one routed proposal per sell…"""
        query = {k: v for k, v in {"representation": representation}.items() if v is not None}
        return self._request("GET", "/v1/openproposal/proposals", query=query or None)  # type: ignore[attr-defined]

    def get_open_proposal_for_seller(self, seller_id: str, *, version: Optional[Any] = None, representation: Optional[Any] = None) -> Any:
        """GET /v1/openproposal/proposals/{seller_id} — Public: one seller's public products as an OpenProposal 1.0 proposal, or a frozen earlier version"""
        query = {k: v for k, v in {"version": version, "representation": representation}.items() if v is not None}
        return self._request("GET", f"/v1/openproposal/proposals/{_q(seller_id)}", query=query or None)  # type: ignore[attr-defined]

    def request_open_proposal(self, *, body: dict) -> Any:
        """POST /v1/openproposal/requests — Answer a seller's OpenProposal 1.0 proposal: your writes in one line item become a buyer proposal"""
        return self._request("POST", "/v1/openproposal/requests", body=body)  # type: ignore[attr-defined]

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

    def get_speed(self, *, mode: Optional[Any] = None, account: Optional[Any] = None, from_: Optional[Any] = None, to: Optional[Any] = None) -> Any:
        """GET /v1/speed — Our speed on live traffic: rolling 24-hour p50, p95 and p99 of our own time per kind"""
        query = {k: v for k, v in {"mode": mode, "account": account, "from": from_, "to": to}.items() if v is not None}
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

    def get_reports(self, *, start: Optional[Any] = None, end: Optional[Any] = None, days: Optional[Any] = None, dims: Optional[Any] = None, format: Optional[Any] = None) -> Any:
        """GET /v1/reports — Seller supply reporting"""
        query = {k: v for k, v in {"start": start, "end": end, "days": days, "dims": dims, "format": format}.items() if v is not None}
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

    def webhook_secret(self, webhook_id: str) -> Any:
        """GET /v1/webhooks/{webhook_id}/secret — Read the signing secret again"""
        return self._request("GET", f"/v1/webhooks/{_q(webhook_id)}/secret")  # type: ignore[attr-defined]

    def rotate_webhook_secret(self, webhook_id: str) -> Any:
        """POST /v1/webhooks/{webhook_id}/secret/rotate — Rotate the signing secret"""
        return self._request("POST", f"/v1/webhooks/{_q(webhook_id)}/secret/rotate")  # type: ignore[attr-defined]

    def test_webhook(self, webhook_id: str) -> Any:
        """POST /v1/webhooks/{webhook_id}/test — Send a test event now"""
        return self._request("POST", f"/v1/webhooks/{_q(webhook_id)}/test")  # type: ignore[attr-defined]

    def deal_counter(self, deal_id: str, *, body: dict) -> Any:
        """POST /v1/deals/{deal_id}/counter — Counter a proposed deal: a new CPM, flight, targeting or terms"""
        return self._request("POST", f"/v1/deals/{_q(deal_id)}/counter", body=body)  # type: ignore[attr-defined]

    def negotiator_suggest(self, *, body: dict) -> Any:
        """POST /v1/negotiator/suggest — The Negotiator's suggested answer on one of your deals"""
        return self._request("POST", "/v1/negotiator/suggest", body=body)  # type: ignore[attr-defined]

    def negotiator_check(self, *, body: dict) -> Any:
        """POST /v1/negotiator/check — Does an answer you mean to send stay inside your mandate?"""
        return self._request("POST", "/v1/negotiator/check", body=body)  # type: ignore[attr-defined]

    def set_deal_executors(self, deal_id: str, *, body: dict) -> Any:
        """POST /v1/deals/{deal_id}/executors — Name the agents that may trade a deal"""
        return self._request("POST", f"/v1/deals/{_q(deal_id)}/executors", body=body)  # type: ignore[attr-defined]

    def get_brand_rules(self, *, source: Optional[Any] = None) -> Any:
        """GET /v1/seller/brand-rules — Your brand rules, ad languages, and the rules each of your sites has of its own"""
        query = {k: v for k, v in {"source": source}.items() if v is not None}
        return self._request("GET", "/v1/seller/brand-rules", query=query or None)  # type: ignore[attr-defined]

    def set_brand_rules(self, *, body: dict) -> Any:
        """PUT /v1/seller/brand-rules — Change the brand rules for the agent or for one source"""
        return self._request("PUT", "/v1/seller/brand-rules", body=body)  # type: ignore[attr-defined]

    def list_listed_agents(self) -> Any:
        """GET /v1/registry/listed — Hosted agents their owners listed in registry.railu.ai"""
        return self._request("GET", "/v1/registry/listed")  # type: ignore[attr-defined]

    def get_agent_listing(self) -> Any:
        """GET /v1/agent/listing — Whether your agent is listed in registry.railu.ai, and whether it can be"""
        return self._request("GET", "/v1/agent/listing")  # type: ignore[attr-defined]

    def set_agent_listing(self, *, body: dict) -> Any:
        """PUT /v1/agent/listing — List your agent in registry.railu.ai, or take it out"""
        return self._request("PUT", "/v1/agent/listing", body=body)  # type: ignore[attr-defined]

    def get_agent_mcp_registry(self, *, check: Optional[Any] = None) -> Any:
        """GET /v1/agent/mcp-registry — Your agent in the official MCP registry, under your name: what Railu prepared and what is left for you"""
        query = {k: v for k, v in {"check": check}.items() if v is not None}
        return self._request("GET", "/v1/agent/mcp-registry", query=query or None)  # type: ignore[attr-defined]

    def set_agent_mcp_registry_proof(self, *, body: dict) -> Any:
        """PUT /v1/agent/mcp-registry — Serve your MCP registry proof on your domain, or stop"""
        return self._request("PUT", "/v1/agent/mcp-registry", body=body)  # type: ignore[attr-defined]

    def get_supply_forecast(self, *, site: Optional[Any] = None, format: Optional[Any] = None, country: Optional[Any] = None, days: Optional[Any] = None, backtest: Optional[Any] = None) -> Any:
        """GET /v1/supply/forecast — How much you will have: your avails forecast, from your own data only"""
        query = {k: v for k, v in {"site": site, "format": format, "country": country, "days": days, "backtest": backtest}.items() if v is not None}
        return self._request("GET", "/v1/supply/forecast", query=query or None)  # type: ignore[attr-defined]

    def set_supply_forecast_share(self, *, body: dict) -> Any:
        """PUT /v1/supply/forecast/share — Let buyers' agents hear roughly how much you can deliver (off by default)"""
        return self._request("PUT", "/v1/supply/forecast/share", body=body)  # type: ignore[attr-defined]

    def get_shared_forecast(self, *, seller: Any, start_ms: Optional[Any] = None, end_ms: Optional[Any] = None) -> Any:
        """GET /v1/supply/forecast/shared — What a seller shares about how much it can deliver in a flight"""
        query = {k: v for k, v in {"seller": seller, "start_ms": start_ms, "end_ms": end_ms}.items() if v is not None}
        return self._request("GET", "/v1/supply/forecast/shared", query=query or None)  # type: ignore[attr-defined]

    def get_creative_verdicts(self) -> Any:
        """GET /v1/creatives/verdicts — What Railu found when it checked creatives"""
        return self._request("GET", "/v1/creatives/verdicts")  # type: ignore[attr-defined]

    def get_creative_rules(self) -> Any:
        """GET /v1/screen/creative-rules — Your stop rules for creatives, and the buyers they stopped"""
        return self._request("GET", "/v1/screen/creative-rules")  # type: ignore[attr-defined]

    def set_creative_rules(self, *, body: dict) -> Any:
        """PUT /v1/screen/creative-rules — Change your stop rules, or resume a stopped buyer"""
        return self._request("PUT", "/v1/screen/creative-rules", body=body)  # type: ignore[attr-defined]

    def get_releases(self) -> Any:
        """GET /v1/releases — What Railu has released: the contract, the latest releases, the kits and their versions"""
        return self._request("GET", "/v1/releases")  # type: ignore[attr-defined]

    def get_compat_matrix(self) -> Any:
        """GET /v1/compat/matrix — Every protocol version Railu supports, what each carries, and which terms are binding"""
        return self._request("GET", "/v1/compat/matrix")  # type: ignore[attr-defined]

    def get_agent_protocols(self) -> Any:
        """GET /v1/agent/protocols — Your agent's version card: the protocols and versions it speaks"""
        return self._request("GET", "/v1/agent/protocols")  # type: ignore[attr-defined]

    def set_agent_protocols(self, *, body: dict) -> Any:
        """PUT /v1/agent/protocols — Declare your version card, choose a version channel, or switch strict compatibility"""
        return self._request("PUT", "/v1/agent/protocols", body=body)  # type: ignore[attr-defined]

    def check_compat(self, *, with_: Optional[Any] = None, deal_id: Optional[Any] = None, terms: Optional[Any] = None) -> Any:
        """GET /v1/compat — Before you trade: will your terms reach the other side?"""
        query = {k: v for k, v in {"with": with_, "deal_id": deal_id, "terms": terms}.items() if v is not None}
        return self._request("GET", "/v1/compat", query=query or None)  # type: ignore[attr-defined]

    def get_open_to(self) -> Any:
        """GET /v1/supply/open-to — Your products and who each is open to, with the buyers waiting"""
        return self._request("GET", "/v1/supply/open-to")  # type: ignore[attr-defined]

    def set_open_to(self, *, body: dict) -> Any:
        """POST /v1/supply/open-to — Set who one product is open to"""
        return self._request("POST", "/v1/supply/open-to", body=body)  # type: ignore[attr-defined]

    def open_to_waiting(self, *, body: dict) -> Any:
        """POST /v1/supply/open-to/waiting — Open a product to the buyers waiting on it"""
        return self._request("POST", "/v1/supply/open-to/waiting", body=body)  # type: ignore[attr-defined]

    def list_slices(self, *, format: Optional[Any] = None, state: Optional[Any] = None, seller: Optional[Any] = None, limit: Optional[Any] = None) -> Any:
        """GET /v1/slices — Slices: what sellers have opened, across sellers"""
        query = {k: v for k, v in {"format": format, "state": state, "seller": seller, "limit": limit}.items() if v is not None}
        return self._request("GET", "/v1/slices", query=query or None)  # type: ignore[attr-defined]

    def plan_slice(self, *, body: dict) -> Any:
        """POST /v1/slices/plan — Plan against one slice"""
        return self._request("POST", "/v1/slices/plan", body=body)  # type: ignore[attr-defined]

    def list_slice_interest(self) -> Any:
        """GET /v1/slices/interest — Your interest on slices"""
        return self._request("GET", "/v1/slices/interest")  # type: ignore[attr-defined]

    def put_slice_interest(self, *, body: dict) -> Any:
        """POST /v1/slices/interest — Say what you would take on a slice in rehearsal or opening soon"""
        return self._request("POST", "/v1/slices/interest", body=body)  # type: ignore[attr-defined]

    def delete_slice_interest(self, *, product_id: Any) -> Any:
        """DELETE /v1/slices/interest — Withdraw your interest on a slice"""
        query = {k: v for k, v in {"product_id": product_id}.items() if v is not None}
        return self._request("DELETE", "/v1/slices/interest", query=query or None)  # type: ignore[attr-defined]

    def get_on_ramp(self) -> Any:
        """GET /v1/on-ramp — Where your agent is on the on-ramp, and the counts on the door"""
        return self._request("GET", "/v1/on-ramp")  # type: ignore[attr-defined]

    def get_shadow_report(self, *, days: Optional[Any] = None) -> Any:
        """GET /v1/supply/shadow-report — What sandbox buyers would have paid on your real traffic in rehearsal"""
        query = {k: v for k, v in {"days": days}.items() if v is not None}
        return self._request("GET", "/v1/supply/shadow-report", query=query or None)  # type: ignore[attr-defined]

    def list_dry_runs(self) -> Any:
        """GET /v1/range/runs — Your agent's Dry Runs, newest first"""
        return self._request("GET", "/v1/range/runs")  # type: ignore[attr-defined]

    def start_dry_run(self, *, body: Optional[dict] = None) -> Any:
        """POST /v1/range/runs — Start a Dry Run of your agent"""
        return self._request("POST", "/v1/range/runs", body=body)  # type: ignore[attr-defined]

    def get_dry_run(self, run_id: str) -> Any:
        """GET /v1/range/runs/{run_id} — A Dry Run: progress, your current flight, and the result"""
        return self._request("GET", f"/v1/range/runs/{_q(run_id)}")  # type: ignore[attr-defined]

    def get_agent_report(self, *, days: Optional[Any] = None, from_ms: Optional[Any] = None, to_ms: Optional[Any] = None) -> Any:
        """GET /v1/agent/report — Your agent's report to you, built from the record"""
        query = {k: v for k, v in {"days": days, "from_ms": from_ms, "to_ms": to_ms}.items() if v is not None}
        return self._request("GET", "/v1/agent/report", query=query or None)  # type: ignore[attr-defined]

    def get_seller_commitments(self) -> Any:
        """GET /v1/seller/commitments — What you have committed across your deals, per product"""
        return self._request("GET", "/v1/seller/commitments")  # type: ignore[attr-defined]

    def amend_deal(self, deal_id: str, *, body: dict) -> Any:
        """POST /v1/deals/{deal_id}/amend — Propose a change to a live deal"""
        return self._request("POST", f"/v1/deals/{_q(deal_id)}/amend", body=body)  # type: ignore[attr-defined]

    def accept_deal_amendment(self, deal_id: str) -> Any:
        """POST /v1/deals/{deal_id}/amend/accept — Accept the open change: the deal takes the new terms and Railu signs the next version"""
        return self._request("POST", f"/v1/deals/{_q(deal_id)}/amend/accept")  # type: ignore[attr-defined]

    def decline_deal_amendment(self, deal_id: str) -> Any:
        """POST /v1/deals/{deal_id}/amend/decline — Decline the open change (or withdraw your own); the live version stands"""
        return self._request("POST", f"/v1/deals/{_q(deal_id)}/amend/decline")  # type: ignore[attr-defined]

    def renew_deal(self, deal_id: str, *, body: dict) -> Any:
        """POST /v1/deals/{deal_id}/renew — Renew a completed deal: a new proposal to the same counterparty, based on it"""
        return self._request("POST", f"/v1/deals/{_q(deal_id)}/renew", body=body)  # type: ignore[attr-defined]

    def get_deal_record(self, deal_id: str, *, version: Optional[Any] = None) -> Any:
        """GET /v1/deals/{deal_id}/record — The signed record of an agreed deal"""
        query = {k: v for k, v in {"version": version}.items() if v is not None}
        return self._request("GET", f"/v1/deals/{_q(deal_id)}/record", query=query or None)  # type: ignore[attr-defined]

    def get_deal_open_proposal(self, deal_id: str, *, version: Optional[Any] = None) -> Any:
        """GET /v1/deals/{deal_id}/openproposal — One agreed version of a deal as an OpenProposal 1.0 proposal, with its record digest"""
        query = {k: v for k, v in {"version": version}.items() if v is not None}
        return self._request("GET", f"/v1/deals/{_q(deal_id)}/openproposal", query=query or None)  # type: ignore[attr-defined]

    def get_deal_history(self, deal_id: str) -> Any:
        """GET /v1/deals/{deal_id}/history — The negotiation of a deal, as OpenProposal 1.0 reads it"""
        return self._request("GET", f"/v1/deals/{_q(deal_id)}/history")  # type: ignore[attr-defined]

    def verify_deal_record(self, *, body: dict) -> Any:
        """POST /v1/deals/record/verify — Check a deal record anyone hands you"""
        return self._request("POST", "/v1/deals/record/verify", body=body)  # type: ignore[attr-defined]

    def get_deal_make_good(self, deal_id: str) -> Any:
        """GET /v1/deals/{deal_id}/make-good — What a guaranteed deal's make-good did"""
        return self._request("GET", f"/v1/deals/{_q(deal_id)}/make-good")  # type: ignore[attr-defined]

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

    def get_clear_proof(self, execution_id: str) -> Any:
        """GET /v1/clears/{execution_id}/proof — The post-quantum proof of one receipt: its archived record, the path to its day's ledger root, and the root R…"""
        return self._request("GET", f"/v1/clears/{_q(execution_id)}/proof")  # type: ignore[attr-defined]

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

    def screen_matches(self, *, limit: Optional[Any] = None, cursor: Optional[Any] = None, rule_id: Optional[Any] = None, action: Optional[Any] = None) -> Any:
        """GET /v1/screen/matches — What your Screen rules caught, newest first"""
        query = {k: v for k, v in {"limit": limit, "cursor": cursor, "rule_id": rule_id, "action": action}.items() if v is not None}
        return self._request("GET", "/v1/screen/matches", query=query or None)  # type: ignore[attr-defined]

    def dispute_impression(self, impression_id: str, *, body: dict) -> Any:
        """POST /v1/impressions/{impression_id}/dispute — Dispute an impression you were billed for (within 30 days)"""
        return self._request("POST", f"/v1/impressions/{_q(impression_id)}/dispute", body=body)  # type: ignore[attr-defined]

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

    def get_agent_draft(self, agent_id: str) -> Any:
        """GET /v1/agents/{agent_id}/draft — An agent's draft settings beside its published ones"""
        return self._request("GET", f"/v1/agents/{_q(agent_id)}/draft")  # type: ignore[attr-defined]

    def save_agent_draft(self, agent_id: str, *, body: dict) -> Any:
        """PUT /v1/agents/{agent_id}/draft — Save changes to an agent's draft"""
        return self._request("PUT", f"/v1/agents/{_q(agent_id)}/draft", body=body)  # type: ignore[attr-defined]

    def discard_agent_draft(self, agent_id: str) -> Any:
        """DELETE /v1/agents/{agent_id}/draft — Discard an agent's draft"""
        return self._request("DELETE", f"/v1/agents/{_q(agent_id)}/draft")  # type: ignore[attr-defined]

    def get_agent_settings_schema(self, agent_id: str) -> Any:
        """GET /v1/agents/{agent_id}/settings-schema — Every setting of an agent, declared once"""
        return self._request("GET", f"/v1/agents/{_q(agent_id)}/settings-schema")  # type: ignore[attr-defined]

    def get_agent_checkups(self, agent_id: str) -> Any:
        """GET /v1/agents/{agent_id}/checkups — The agent's checkup: findings and open recommendations"""
        return self._request("GET", f"/v1/agents/{_q(agent_id)}/checkups")  # type: ignore[attr-defined]

    def set_agent_checkups(self, agent_id: str, *, body: dict) -> Any:
        """PUT /v1/agents/{agent_id}/checkups — Turn the weekly checkup on or off"""
        return self._request("PUT", f"/v1/agents/{_q(agent_id)}/checkups", body=body)  # type: ignore[attr-defined]

    def run_agent_checkup(self, agent_id: str) -> Any:
        """POST /v1/agents/{agent_id}/checkups/run — Run a checkup now"""
        return self._request("POST", f"/v1/agents/{_q(agent_id)}/checkups/run")  # type: ignore[attr-defined]

    def draft_agent_checkup(self, agent_id: str, recommendation: str) -> Any:
        """POST /v1/agents/{agent_id}/checkups/{recommendation}/draft — Open a recommendation as a draft"""
        return self._request("POST", f"/v1/agents/{_q(agent_id)}/checkups/{_q(recommendation)}/draft")  # type: ignore[attr-defined]

    def dismiss_agent_checkup(self, agent_id: str, recommendation: str) -> Any:
        """POST /v1/agents/{agent_id}/checkups/{recommendation}/dismiss — Dismiss a recommendation"""
        return self._request("POST", f"/v1/agents/{_q(agent_id)}/checkups/{_q(recommendation)}/dismiss")  # type: ignore[attr-defined]

    def get_campaign_draft(self, campaign_id: str) -> Any:
        """GET /v1/campaigns/{campaign_id}/draft — A campaign's draft settings"""
        return self._request("GET", f"/v1/campaigns/{_q(campaign_id)}/draft")  # type: ignore[attr-defined]

    def save_campaign_draft(self, campaign_id: str, *, body: dict) -> Any:
        """PUT /v1/campaigns/{campaign_id}/draft — Save an edit to a campaign's draft"""
        return self._request("PUT", f"/v1/campaigns/{_q(campaign_id)}/draft", body=body)  # type: ignore[attr-defined]

    def discard_campaign_draft(self, campaign_id: str) -> Any:
        """DELETE /v1/campaigns/{campaign_id}/draft — Discard a campaign's draft"""
        return self._request("DELETE", f"/v1/campaigns/{_q(campaign_id)}/draft")  # type: ignore[attr-defined]

    def publish_campaign_draft(self, campaign_id: str) -> Any:
        """POST /v1/campaigns/{campaign_id}/draft/publish — Publish a campaign's draft"""
        return self._request("POST", f"/v1/campaigns/{_q(campaign_id)}/draft/publish")  # type: ignore[attr-defined]

    def get_drafts_policy(self) -> Any:
        """GET /v1/drafts-policy — Whether this workspace publishes settings through drafts"""
        return self._request("GET", "/v1/drafts-policy")  # type: ignore[attr-defined]

    def require_drafts(self, *, body: dict) -> Any:
        """PUT /v1/drafts-policy — Require drafts for every settings change"""
        return self._request("PUT", "/v1/drafts-policy", body=body)  # type: ignore[attr-defined]

    def get_agent_draft_dry_run(self, agent_id: str) -> Any:
        """GET /v1/agents/{agent_id}/draft/dry-run — The draft's dry run, check by check"""
        return self._request("GET", f"/v1/agents/{_q(agent_id)}/draft/dry-run")  # type: ignore[attr-defined]

    def dry_run_agent_draft(self, agent_id: str) -> Any:
        """POST /v1/agents/{agent_id}/draft/dry-run — Dry run the draft against the published settings"""
        return self._request("POST", f"/v1/agents/{_q(agent_id)}/draft/dry-run")  # type: ignore[attr-defined]

    def publish_agent_draft(self, agent_id: str, *, body: dict) -> Any:
        """POST /v1/agents/{agent_id}/draft/publish — Publish an agent's draft"""
        return self._request("POST", f"/v1/agents/{_q(agent_id)}/draft/publish", body=body)  # type: ignore[attr-defined]

    def list_agent_versions(self, agent_id: str) -> Any:
        """GET /v1/agents/{agent_id}/versions — An agent's published versions"""
        return self._request("GET", f"/v1/agents/{_q(agent_id)}/versions")  # type: ignore[attr-defined]

    def restore_agent_version(self, agent_id: str, version: str) -> Any:
        """POST /v1/agents/{agent_id}/versions/{version}/restore — Make a draft from an earlier version"""
        return self._request("POST", f"/v1/agents/{_q(agent_id)}/versions/{_q(version)}/restore")  # type: ignore[attr-defined]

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

    def get_app(self) -> Any:
        """GET /v1/app — Who this app token is"""
        return self._request("GET", "/v1/app")  # type: ignore[attr-defined]

    def list_account_events(self, *, agent_id: Optional[Any] = None, types: Optional[Any] = None, cursor: Optional[Any] = None, limit: Optional[Any] = None) -> Any:
        """GET /v1/account/events — The account event log, with a cursor"""
        query = {k: v for k, v in {"agent_id": agent_id, "types": types, "cursor": cursor, "limit": limit}.items() if v is not None}
        return self._request("GET", "/v1/account/events", query=query or None)  # type: ignore[attr-defined]

    def redeliver_webhook(self, webhook_id: str, *, body: dict) -> Any:
        """POST /v1/webhooks/{webhook_id}/redeliver — Send logged events to a subscription again"""
        return self._request("POST", f"/v1/webhooks/{_q(webhook_id)}/redeliver", body=body)  # type: ignore[attr-defined]

    def list_account_webhooks(self) -> Any:
        """GET /v1/account/webhooks — Your app's account webhooks"""
        return self._request("GET", "/v1/account/webhooks")  # type: ignore[attr-defined]

    def create_account_webhook(self, *, body: dict) -> Any:
        """POST /v1/account/webhooks — Subscribe one URL to events of the granted agents"""
        return self._request("POST", "/v1/account/webhooks", body=body)  # type: ignore[attr-defined]

    def delete_account_webhook(self, webhook_id: str) -> Any:
        """DELETE /v1/account/webhooks/{webhook_id} — Delete an account webhook"""
        return self._request("DELETE", f"/v1/account/webhooks/{_q(webhook_id)}")  # type: ignore[attr-defined]

    def account_webhook_deliveries(self, webhook_id: str) -> Any:
        """GET /v1/account/webhooks/{webhook_id}/deliveries — Recent delivery attempts of an account webhook"""
        return self._request("GET", f"/v1/account/webhooks/{_q(webhook_id)}/deliveries")  # type: ignore[attr-defined]

    def redeliver_account_webhook(self, webhook_id: str, *, body: dict) -> Any:
        """POST /v1/account/webhooks/{webhook_id}/redeliver — Send logged events to an account webhook again"""
        return self._request("POST", f"/v1/account/webhooks/{_q(webhook_id)}/redeliver", body=body)  # type: ignore[attr-defined]

    def account_webhook_secret(self, webhook_id: str) -> Any:
        """GET /v1/account/webhooks/{webhook_id}/secret — Read an account webhook's signing secret again"""
        return self._request("GET", f"/v1/account/webhooks/{_q(webhook_id)}/secret")  # type: ignore[attr-defined]

    def rotate_account_webhook_secret(self, webhook_id: str) -> Any:
        """POST /v1/account/webhooks/{webhook_id}/secret/rotate — Rotate an account webhook's signing secret"""
        return self._request("POST", f"/v1/account/webhooks/{_q(webhook_id)}/secret/rotate")  # type: ignore[attr-defined]

    def test_account_webhook(self, webhook_id: str) -> Any:
        """POST /v1/account/webhooks/{webhook_id}/test — Send a test event to an account webhook now"""
        return self._request("POST", f"/v1/account/webhooks/{_q(webhook_id)}/test")  # type: ignore[attr-defined]

    def list_my_apps(self) -> Any:
        """GET /v1/apps — Your app listings"""
        return self._request("GET", "/v1/apps")  # type: ignore[attr-defined]

    def create_app_listing(self, *, body: dict) -> Any:
        """POST /v1/apps — List an app"""
        return self._request("POST", "/v1/apps", body=body)  # type: ignore[attr-defined]

    def get_app_listing(self, app_id: str) -> Any:
        """GET /v1/apps/{app_id} — Read an app's listing"""
        return self._request("GET", f"/v1/apps/{_q(app_id)}")  # type: ignore[attr-defined]

    def update_app_listing(self, app_id: str, *, body: dict) -> Any:
        """PATCH /v1/apps/{app_id} — Change your app's listing"""
        return self._request("PATCH", f"/v1/apps/{_q(app_id)}", body=body)  # type: ignore[attr-defined]

    def unlist_app(self, app_id: str) -> Any:
        """DELETE /v1/apps/{app_id} — Unlist your app"""
        return self._request("DELETE", f"/v1/apps/{_q(app_id)}")  # type: ignore[attr-defined]

    def verify_app_listing(self, app_id: str) -> Any:
        """POST /v1/apps/{app_id}/verify — Prove you control the listing's domain"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/verify")  # type: ignore[attr-defined]

    def list_app_directory(self, *, kind: Optional[Any] = None) -> Any:
        """GET /v1/apps/directory — The directory of apps Railu reviewed"""
        query = {k: v for k, v in {"kind": kind}.items() if v is not None}
        return self._request("GET", "/v1/apps/directory", query=query or None)  # type: ignore[attr-defined]

    def get_sandbox_grant(self, app_id: str) -> Any:
        """GET /v1/apps/{app_id}/sandbox-grant — The app's sandbox grant"""
        return self._request("GET", f"/v1/apps/{_q(app_id)}/sandbox-grant")  # type: ignore[attr-defined]

    def create_sandbox_grant(self, app_id: str) -> Any:
        """POST /v1/apps/{app_id}/sandbox-grant — Get builder sandbox access"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/sandbox-grant")  # type: ignore[attr-defined]

    def delete_sandbox_grant(self, app_id: str) -> Any:
        """DELETE /v1/apps/{app_id}/sandbox-grant — Give up the sandbox grant"""
        return self._request("DELETE", f"/v1/apps/{_q(app_id)}/sandbox-grant")  # type: ignore[attr-defined]

    def list_access_requests(self, app_id: str) -> Any:
        """GET /v1/apps/{app_id}/access-requests — The requests this app sent, with their state"""
        return self._request("GET", f"/v1/apps/{_q(app_id)}/access-requests")  # type: ignore[attr-defined]

    def create_access_request(self, app_id: str, *, body: dict) -> Any:
        """POST /v1/apps/{app_id}/access-requests — Ask an account for access"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/access-requests", body=body)  # type: ignore[attr-defined]

    def claim_access_request(self, app_id: str, request_id: str) -> Any:
        """POST /v1/apps/{app_id}/access-requests/{request_id}/claim — Claim the token of an approved request, once"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/access-requests/{_q(request_id)}/claim")  # type: ignore[attr-defined]

    def list_app_grants(self, app_id: str) -> Any:
        """GET /v1/apps/{app_id}/grants — The app's live grants, per account"""
        return self._request("GET", f"/v1/apps/{_q(app_id)}/grants")  # type: ignore[attr-defined]

    def get_app_usage(self, app_id: str) -> Any:
        """GET /v1/apps/{app_id}/usage — Reads and events delivered this month"""
        return self._request("GET", f"/v1/apps/{_q(app_id)}/usage")  # type: ignore[attr-defined]

    def submit_app_review(self, app_id: str) -> Any:
        """POST /v1/apps/{app_id}/review — Submit the listing for Railu's review"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/review")  # type: ignore[attr-defined]

    def get_app_prereview(self, app_id: str) -> Any:
        """GET /v1/apps/{app_id}/pre-review — The last pre-review of the listing"""
        return self._request("GET", f"/v1/apps/{_q(app_id)}/pre-review")  # type: ignore[attr-defined]

    def run_app_prereview(self, app_id: str) -> Any:
        """POST /v1/apps/{app_id}/pre-review — Run the pre-review now"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/pre-review")  # type: ignore[attr-defined]

    def rotate_app_client_secret(self, app_id: str) -> Any:
        """POST /v1/apps/{app_id}/client-secret/rotate — Rotate the app's client secret"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/client-secret/rotate")  # type: ignore[attr-defined]

    def resume_webhook(self, webhook_id: str) -> Any:
        """POST /v1/webhooks/{webhook_id}/resume — Resume a paused webhook"""
        return self._request("POST", f"/v1/webhooks/{_q(webhook_id)}/resume")  # type: ignore[attr-defined]

    def resume_account_webhook(self, webhook_id: str) -> Any:
        """POST /v1/account/webhooks/{webhook_id}/resume — Resume a paused account webhook"""
        return self._request("POST", f"/v1/account/webhooks/{_q(webhook_id)}/resume")  # type: ignore[attr-defined]

    def get_app_sandbox(self, app_id: str) -> Any:
        """GET /v1/apps/{app_id}/sandbox — The app’s own sandbox"""
        return self._request("GET", f"/v1/apps/{_q(app_id)}/sandbox")  # type: ignore[attr-defined]

    def list_sandbox_worlds(self, app_id: str) -> Any:
        """GET /v1/apps/{app_id}/sandbox/worlds — The app’s sandbox worlds and the scenarios"""
        return self._request("GET", f"/v1/apps/{_q(app_id)}/sandbox/worlds")  # type: ignore[attr-defined]

    def create_sandbox_world(self, app_id: str, *, body: dict) -> Any:
        """POST /v1/apps/{app_id}/sandbox/worlds — Play a scenario in the app’s own sandbox"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/sandbox/worlds", body=body)  # type: ignore[attr-defined]

    def get_sandbox_world(self, app_id: str, world_id: str) -> Any:
        """GET /v1/apps/{app_id}/sandbox/worlds/{world_id} — One sandbox world"""
        return self._request("GET", f"/v1/apps/{_q(app_id)}/sandbox/worlds/{_q(world_id)}")  # type: ignore[attr-defined]

    def delete_sandbox_world(self, app_id: str, world_id: str) -> Any:
        """DELETE /v1/apps/{app_id}/sandbox/worlds/{world_id} — Tear a sandbox world down"""
        return self._request("DELETE", f"/v1/apps/{_q(app_id)}/sandbox/worlds/{_q(world_id)}")  # type: ignore[attr-defined]

    def advance_sandbox_world(self, app_id: str, world_id: str) -> Any:
        """POST /v1/apps/{app_id}/sandbox/worlds/{world_id}/advance — Fast-forward a sandbox world to its end"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/sandbox/worlds/{_q(world_id)}/advance")  # type: ignore[attr-defined]

    def trigger_sandbox_event(self, app_id: str, *, body: dict) -> Any:
        """POST /v1/apps/{app_id}/sandbox/trigger — Trigger an event in the app’s own sandbox"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/sandbox/trigger", body=body)  # type: ignore[attr-defined]

    def read_sandbox_stream(self, app_id: str, *, cursor: Optional[Any] = None, wait: Optional[Any] = None, limit: Optional[Any] = None, signed: Optional[Any] = None, types: Optional[Any] = None) -> Any:
        """GET /v1/apps/{app_id}/sandbox/stream — Read the app’s sandbox stream from a cursor"""
        query = {k: v for k, v in {"cursor": cursor, "wait": wait, "limit": limit, "signed": signed, "types": types}.items() if v is not None}
        return self._request("GET", f"/v1/apps/{_q(app_id)}/sandbox/stream", query=query or None)  # type: ignore[attr-defined]

    def replay_sandbox_stream(self, app_id: str, *, body: dict) -> Any:
        """POST /v1/apps/{app_id}/sandbox/replay — Send the app’s sandbox events again from a cursor"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/sandbox/replay", body=body)  # type: ignore[attr-defined]

    def test_app_webhook(self, app_id: str, *, body: dict) -> Any:
        """POST /v1/apps/{app_id}/sandbox/webhook-test — Send a signed test event to the app’s webhook URL"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/sandbox/webhook-test", body=body)  # type: ignore[attr-defined]

    def get_app_domain_proof(self, app_id: str) -> Any:
        """GET /v1/apps/{app_id}/domain-proof — Whether the app’s domain is proved, and how to prove it"""
        return self._request("GET", f"/v1/apps/{_q(app_id)}/domain-proof")  # type: ignore[attr-defined]

    def list_app_requests(self, app_id: str, *, limit: Optional[Any] = None, status: Optional[Any] = None, method: Optional[Any] = None) -> Any:
        """GET /v1/apps/{app_id}/request-log — The app’s own request log"""
        query = {k: v for k, v in {"limit": limit, "status": status, "method": method}.items() if v is not None}
        return self._request("GET", f"/v1/apps/{_q(app_id)}/request-log", query=query or None)  # type: ignore[attr-defined]

    def list_app_deliveries(self, app_id: str, *, limit: Optional[Any] = None) -> Any:
        """GET /v1/apps/{app_id}/deliveries — The delivery inspector: the app’s webhook deliveries"""
        query = {k: v for k, v in {"limit": limit}.items() if v is not None}
        return self._request("GET", f"/v1/apps/{_q(app_id)}/deliveries", query=query or None)  # type: ignore[attr-defined]

    def resend_app_delivery(self, app_id: str, *, body: dict) -> Any:
        """POST /v1/apps/{app_id}/deliveries/resend — Resend one delivery"""
        return self._request("POST", f"/v1/apps/{_q(app_id)}/deliveries/resend", body=body)  # type: ignore[attr-defined]

    def get_app_versions(self, app_id: str) -> Any:
        """GET /v1/apps/{app_id}/versions — Version warnings: what changes before it breaks"""
        return self._request("GET", f"/v1/apps/{_q(app_id)}/versions")  # type: ignore[attr-defined]

    def get_app_install_link(self, app_id: str, *, scopes: Optional[Any] = None, agents: Optional[Any] = None) -> Any:
        """GET /v1/apps/{app_id}/install-link — The app’s install link"""
        query = {k: v for k, v in {"scopes": scopes, "agents": agents}.items() if v is not None}
        return self._request("GET", f"/v1/apps/{_q(app_id)}/install-link", query=query or None)  # type: ignore[attr-defined]

    def read_sandbox_demo_events(self, app_id: str, *, cursor: Optional[Any] = None, limit: Optional[Any] = None, signed: Optional[Any] = None, types: Optional[Any] = None) -> Any:
        """GET /v1/apps/{app_id}/sandbox/demo-events — The demo agents’ live sandbox events, from a cursor"""
        query = {k: v for k, v in {"cursor": cursor, "limit": limit, "signed": signed, "types": types}.items() if v is not None}
        return self._request("GET", f"/v1/apps/{_q(app_id)}/sandbox/demo-events", query=query or None)  # type: ignore[attr-defined]

    def verify_webhook_signature(self, *, body: dict) -> Any:
        """POST /v1/webhook-signatures/verify — Check a delivery’s signature"""
        return self._request("POST", "/v1/webhook-signatures/verify", body=body)  # type: ignore[attr-defined]

    def search_docs(self, *, q: Any, limit: Optional[Any] = None) -> Any:
        """GET /v1/docs/search — Search docs.railu.dev"""
        query = {k: v for k, v in {"q": q, "limit": limit}.items() if v is not None}
        return self._request("GET", "/v1/docs/search", query=query or None)  # type: ignore[attr-defined]

    def start_device_login(self, *, body: Optional[dict] = None) -> Any:
        """POST /v1/auth/device — Start a device-code sign-in (the railu CLI)"""
        return self._request("POST", "/v1/auth/device", body=body)  # type: ignore[attr-defined]

    def poll_device_login(self, *, body: dict) -> Any:
        """POST /v1/auth/device/token — Poll a device-code sign-in for its account key"""
        return self._request("POST", "/v1/auth/device/token", body=body)  # type: ignore[attr-defined]

    def get_payment_terms(self) -> Any:
        """GET /v1/payment-terms — Your payment terms"""
        return self._request("GET", "/v1/payment-terms")  # type: ignore[attr-defined]

    def set_payment_terms(self, *, body: dict) -> Any:
        """PUT /v1/payment-terms — Set your payment terms (seller)"""
        return self._request("PUT", "/v1/payment-terms", body=body)  # type: ignore[attr-defined]

    def set_buyer_payment_terms(self, buyer: str, *, body: dict) -> Any:
        """PUT /v1/payment-terms/buyers/{buyer} — Set one buyer's terms (seller)"""
        return self._request("PUT", f"/v1/payment-terms/buyers/{_q(buyer)}", body=body)  # type: ignore[attr-defined]

    def get_payment_terms_exposure(self, *, counterparty: Any) -> Any:
        """GET /v1/payment-terms/exposure — Unpaid delivery, the limit and the stop"""
        query = {k: v for k, v in {"counterparty": counterparty}.items() if v is not None}
        return self._request("GET", "/v1/payment-terms/exposure", query=query or None)  # type: ignore[attr-defined]

    def list_payment_terms_invoices(self, *, counterparty: Optional[Any] = None) -> Any:
        """GET /v1/payment-terms/invoices — Invoices"""
        query = {k: v for k, v in {"counterparty": counterparty}.items() if v is not None}
        return self._request("GET", "/v1/payment-terms/invoices", query=query or None)  # type: ignore[attr-defined]

    def cut_payment_terms_invoice(self, *, body: dict) -> Any:
        """POST /v1/payment-terms/invoices — Cut the invoice now (seller)"""
        return self._request("POST", "/v1/payment-terms/invoices", body=body)  # type: ignore[attr-defined]

    def get_payment_terms_invoice(self, number: str, *, counterparty: Optional[Any] = None, format: Optional[Any] = None) -> Any:
        """GET /v1/payment-terms/invoices/{number} — One invoice (JSON or PDF)"""
        query = {k: v for k, v in {"counterparty": counterparty, "format": format}.items() if v is not None}
        return self._request("GET", f"/v1/payment-terms/invoices/{_q(number)}", query=query or None)  # type: ignore[attr-defined]

    def object_to_payment_terms_invoice(self, number: str, *, body: dict) -> Any:
        """POST /v1/payment-terms/invoices/{number}/object — Object to part of an invoice (buyer)"""
        return self._request("POST", f"/v1/payment-terms/invoices/{_q(number)}/object", body=body)  # type: ignore[attr-defined]

    def list_payment_terms_payments(self, *, counterparty: Any) -> Any:
        """GET /v1/payment-terms/payments — Payments and credit notes"""
        query = {k: v for k, v in {"counterparty": counterparty}.items() if v is not None}
        return self._request("GET", "/v1/payment-terms/payments", query=query or None)  # type: ignore[attr-defined]

    def record_payment_terms_payment(self, *, body: dict) -> Any:
        """POST /v1/payment-terms/payments — Mark a payment (buyer)"""
        return self._request("POST", "/v1/payment-terms/payments", body=body)  # type: ignore[attr-defined]

    def confirm_payment_terms_payment(self, payment_id: str, *, body: Optional[dict] = None) -> Any:
        """POST /v1/payment-terms/payments/{payment_id}/confirm — Confirm a payment (seller)"""
        return self._request("POST", f"/v1/payment-terms/payments/{_q(payment_id)}/confirm", body=body)  # type: ignore[attr-defined]

    def reject_payment_terms_payment(self, payment_id: str, *, body: dict) -> Any:
        """POST /v1/payment-terms/payments/{payment_id}/reject — Reject a payment (seller)"""
        return self._request("POST", f"/v1/payment-terms/payments/{_q(payment_id)}/reject", body=body)  # type: ignore[attr-defined]

    def issue_payment_terms_credit_note(self, *, body: dict) -> Any:
        """POST /v1/payment-terms/credit-notes — Sign a credit note (seller)"""
        return self._request("POST", "/v1/payment-terms/credit-notes", body=body)  # type: ignore[attr-defined]

    def list_payment_terms_events(self, *, counterparty: Optional[Any] = None, since: Optional[Any] = None) -> Any:
        """GET /v1/payment-terms/events — What changed, signed"""
        query = {k: v for k, v in {"counterparty": counterparty, "since": since}.items() if v is not None}
        return self._request("GET", "/v1/payment-terms/events", query=query or None)  # type: ignore[attr-defined]

    def get_payment_terms_due(self, *, format: Optional[Any] = None) -> Any:
        """GET /v1/payment-terms/due — Everything you owe, to whom and when (buyer)"""
        query = {k: v for k, v in {"format": format}.items() if v is not None}
        return self._request("GET", "/v1/payment-terms/due", query=query or None)  # type: ignore[attr-defined]

    def simulate_payment_terms(self, *, body: dict) -> Any:
        """POST /v1/sandbox/payment-terms/simulate — Simulate paid, overdue or no answer (sandbox)"""
        return self._request("POST", "/v1/sandbox/payment-terms/simulate", body=body)  # type: ignore[attr-defined]

    def list_counterparties(self, *, days: Optional[Any] = None) -> Any:
        """GET /v1/counterparties — Who you traded with"""
        query = {k: v for k, v in {"days": days}.items() if v is not None}
        return self._request("GET", "/v1/counterparties", query=query or None)  # type: ignore[attr-defined]

    def list_recent_trades(self, *, since: Optional[Any] = None, limit: Optional[Any] = None) -> Any:
        """GET /v1/trades/recent — Your latest trades, one by one"""
        query = {k: v for k, v in {"since": since, "limit": limit}.items() if v is not None}
        return self._request("GET", "/v1/trades/recent", query=query or None)  # type: ignore[attr-defined]

    def discover_agents(self, *, q: Optional[Any] = None, format: Optional[Any] = None, geo: Optional[Any] = None, category: Optional[Any] = None, min_fit: Optional[Any] = None, min_volume: Optional[Any] = None, trading: Optional[Any] = None, new: Optional[Any] = None, verified: Optional[Any] = None, invited: Optional[Any] = None, sort: Optional[Any] = None, limit: Optional[Any] = None, cursor: Optional[Any] = None) -> Any:
        """GET /v1/discover — Discover counterparties"""
        query = {k: v for k, v in {"q": q, "format": format, "geo": geo, "category": category, "min_fit": min_fit, "min_volume": min_volume, "trading": trading, "new": new, "verified": verified, "invited": invited, "sort": sort, "limit": limit, "cursor": cursor}.items() if v is not None}
        return self._request("GET", "/v1/discover", query=query or None)  # type: ignore[attr-defined]

    def discover_totals(self, *, scope: Optional[Any] = None, q: Optional[Any] = None, format: Optional[Any] = None, geo: Optional[Any] = None, category: Optional[Any] = None, min_fit: Optional[Any] = None, min_volume: Optional[Any] = None, trading: Optional[Any] = None, new: Optional[Any] = None, verified: Optional[Any] = None, invited: Optional[Any] = None) -> Any:
        """GET /v1/discover/totals — Market totals"""
        query = {k: v for k, v in {"scope": scope, "q": q, "format": format, "geo": geo, "category": category, "min_fit": min_fit, "min_volume": min_volume, "trading": trading, "new": new, "verified": verified, "invited": invited}.items() if v is not None}
        return self._request("GET", "/v1/discover/totals", query=query or None)  # type: ignore[attr-defined]

    def get_discover_settings(self) -> Any:
        """GET /v1/discover/settings — Your Discover settings"""
        return self._request("GET", "/v1/discover/settings")  # type: ignore[attr-defined]

    def set_discover_settings(self, *, body: dict) -> Any:
        """PUT /v1/discover/settings — Show or hide your weekly volume"""
        return self._request("PUT", "/v1/discover/settings", body=body)  # type: ignore[attr-defined]

    def list_discover_invitations(self, *, direction: Optional[Any] = None, status: Optional[Any] = None) -> Any:
        """GET /v1/discover/invitations — Your invitations"""
        query = {k: v for k, v in {"direction": direction, "status": status}.items() if v is not None}
        return self._request("GET", "/v1/discover/invitations", query=query or None)  # type: ignore[attr-defined]

    def invite_agent(self, *, body: dict) -> Any:
        """POST /v1/discover/invitations — Invite an agent"""
        return self._request("POST", "/v1/discover/invitations", body=body)  # type: ignore[attr-defined]

    def accept_discover_invitation(self, invitation_id: str, *, body: Optional[dict] = None) -> Any:
        """POST /v1/discover/invitations/{invitation_id}/accept — Accept an invitation"""
        return self._request("POST", f"/v1/discover/invitations/{_q(invitation_id)}/accept", body=body)  # type: ignore[attr-defined]

    def decline_discover_invitation(self, invitation_id: str) -> Any:
        """POST /v1/discover/invitations/{invitation_id}/decline — Decline an invitation"""
        return self._request("POST", f"/v1/discover/invitations/{_q(invitation_id)}/decline")  # type: ignore[attr-defined]

    def get_discover_agent(self, principal: str) -> Any:
        """GET /v1/discover/{principal} — One agent in Discover"""
        return self._request("GET", f"/v1/discover/{_q(principal)}")  # type: ignore[attr-defined]

    def get_deal_insight(self, deal_id: str) -> Any:
        """GET /v1/deals/{deal_id}/insight — What your agent sees about a deal"""
        return self._request("GET", f"/v1/deals/{_q(deal_id)}/insight")  # type: ignore[attr-defined]

    def list_practice_sessions(self) -> Any:
        """GET /v1/practice/sessions — Your practice sessions, newest first"""
        return self._request("GET", "/v1/practice/sessions")  # type: ignore[attr-defined]

    def start_practice_session(self, *, body: dict) -> Any:
        """POST /v1/practice/sessions — Practise a negotiation with a test counterparty"""
        return self._request("POST", "/v1/practice/sessions", body=body)  # type: ignore[attr-defined]

    def get_practice_session(self, session_id: str) -> Any:
        """GET /v1/practice/sessions/{session_id} — One practice session"""
        return self._request("GET", f"/v1/practice/sessions/{_q(session_id)}")  # type: ignore[attr-defined]

    def practice_turn(self, session_id: str, *, body: dict) -> Any:
        """POST /v1/practice/sessions/{session_id}/turn — Your next move in a practice"""
        return self._request("POST", f"/v1/practice/sessions/{_q(session_id)}/turn", body=body)  # type: ignore[attr-defined]

    def end_practice_session(self, session_id: str) -> Any:
        """POST /v1/practice/sessions/{session_id}/end — End a practice"""
        return self._request("POST", f"/v1/practice/sessions/{_q(session_id)}/end")  # type: ignore[attr-defined]


# operationId -> the generated call path (read by tests/test_parity.py)
GENERATED_OPS = {
    "acceptDealAmendment": "Railu.accept_deal_amendment",
    "acceptDiscoverInvitation": "Railu.accept_discover_invitation",
    "accountWebhookDeliveries": "Railu.account_webhook_deliveries",
    "accountWebhookSecret": "Railu.account_webhook_secret",
    "advanceSandboxWorld": "Railu.advance_sandbox_world",
    "amendDeal": "Railu.amend_deal",
    "answerNegotiatorDraft": "Railu.answer_negotiator_draft",
    "applyCuratorChange": "Railu.apply_curator_change",
    "approvePlanCandidates": "Railu.approve_plan_candidates",
    "batchMediaBuys": "Railu.batch_media_buys",
    "bulkFloorInventory": "Railu.bulk_floor_inventory",
    "cancelBuyerMandatePending": "Railu.cancel_buyer_mandate_pending",
    "cancelSellerMandatePending": "Railu.cancel_seller_mandate_pending",
    "changeNegotiatorPlaybooks": "Railu.change_negotiator_playbooks",
    "checkCompat": "Railu.check_compat",
    "checkInvite": "Railu.check_invite",
    "checkSupplyAttestation": "Railu.check_supply_attestation",
    "claimAccessRequest": "Railu.claim_access_request",
    "claimProofDomain": "Railu.claim_proof_domain",
    "closeBuyerBrief": "Railu.close_buyer_brief",
    "closeClearMandate": "Railu.close_clear_mandate",
    "closeDealGroup": "Railu.close_deal_group",
    "confirmPaymentTermsPayment": "Railu.confirm_payment_terms_payment",
    "connectDomain": "Railu.connect_domain",
    "connectIntegration": "Railu.connect_integration",
    "createAccessRequest": "Railu.create_access_request",
    "createAccountWebhook": "Railu.create_account_webhook",
    "createAd": "Railu.create_ad",
    "createAdSet": "Railu.create_ad_set",
    "createAgent": "Railu.create_agent",
    "createAppListing": "Railu.create_app_listing",
    "createBucket": "Railu.create_bucket",
    "createBuyerBrief": "Railu.create_buyer_brief",
    "createCampaignFromPlanLine": "Railu.create_campaign_from_plan_line",
    "createDealGroup": "Railu.create_deal_group",
    "createDirectCampaign": "Railu.create_direct_campaign",
    "createEvalScenario": "Railu.create_eval_scenario",
    "createHouseAd": "Railu.create_house_ad",
    "createOffer": "Railu.create_offer",
    "createSandboxGrant": "Railu.create_sandbox_grant",
    "createSandboxWorld": "Railu.create_sandbox_world",
    "createSupply": "Railu.create_supply",
    "createTag": "Railu.create_tag",
    "cutPaymentTermsInvoice": "Railu.cut_payment_terms_invoice",
    "dealComplete": "Railu.deal_complete",
    "dealCounter": "Railu.deal_counter",
    "dealDecline": "Railu.deal_decline",
    "dealPause": "Railu.deal_pause",
    "dealResume": "Railu.deal_resume",
    "declineDealAmendment": "Railu.decline_deal_amendment",
    "declineDiscoverInvitation": "Railu.decline_discover_invitation",
    "deleteAccountWebhook": "Railu.delete_account_webhook",
    "deleteAd": "Railu.delete_ad",
    "deleteAdSet": "Railu.delete_ad_set",
    "deleteEvalScenario": "Railu.delete_eval_scenario",
    "deleteHouseAd": "Railu.delete_house_ad",
    "deleteOffer": "Railu.delete_offer",
    "deletePlan": "Railu.delete_plan",
    "deleteSandboxGrant": "Railu.delete_sandbox_grant",
    "deleteSandboxWorld": "Railu.delete_sandbox_world",
    "deleteSellerCredential": "Railu.delete_seller_credential",
    "deleteSliceInterest": "Railu.delete_slice_interest",
    "deleteSupply": "Railu.delete_supply",
    "deleteSupplyHistory": "Railu.delete_supply_history",
    "deleteTag": "Railu.delete_tag",
    "discardAgentDraft": "Railu.discard_agent_draft",
    "discardCampaignDraft": "Railu.discard_campaign_draft",
    "disconnectDomain": "Railu.disconnect_domain",
    "disconnectIntegration": "Railu.disconnect_integration",
    "discoverAgents": "Railu.discover_agents",
    "discoverTotals": "Railu.discover_totals",
    "dismissAgentCheckup": "Railu.dismiss_agent_checkup",
    "disputeImpression": "Railu.dispute_impression",
    "draftAgentCheckup": "Railu.draft_agent_checkup",
    "dryRunAgentDraft": "Railu.dry_run_agent_draft",
    "endDirectCampaign": "Railu.end_direct_campaign",
    "endPracticeSession": "Railu.end_practice_session",
    "exportAgentLog": "Railu.export_agent_log",
    "getAccount": "Railu.get_account",
    "getActivity": "Railu.get_activity",
    "getAdcpCapabilities": "Railu.get_adcp_capabilities",
    "getAgent": "Railu.get_agent",
    "getAgentCheckups": "Railu.get_agent_checkups",
    "getAgentDraft": "Railu.get_agent_draft",
    "getAgentDraftDryRun": "Railu.get_agent_draft_dry_run",
    "getAgentListing": "Railu.get_agent_listing",
    "getAgentLog": "Railu.get_agent_log",
    "getAgentLogHistory": "Railu.get_agent_log_history",
    "getAgentMcpRegistry": "Railu.get_agent_mcp_registry",
    "getAgentProtocols": "Railu.get_agent_protocols",
    "getAgentReport": "Railu.get_agent_report",
    "getAgentSettingsSchema": "Railu.get_agent_settings_schema",
    "getApp": "Railu.get_app",
    "getAppDomainProof": "Railu.get_app_domain_proof",
    "getAppInstallLink": "Railu.get_app_install_link",
    "getAppListing": "Railu.get_app_listing",
    "getAppPrereview": "Railu.get_app_prereview",
    "getAppSandbox": "Railu.get_app_sandbox",
    "getAppUsage": "Railu.get_app_usage",
    "getAppVersions": "Railu.get_app_versions",
    "getAudienceTaxonomy": "Railu.get_audience_taxonomy",
    "getAvailsReport": "Railu.get_avails_report",
    "getBillingPeriod": "Railu.get_billing_period",
    "getBrandRules": "Railu.get_brand_rules",
    "getBuyerObligationInvoice": "Railu.get_buyer_obligation_invoice",
    "getBuyerQuality": "Railu.get_buyer_quality",
    "getBuyerVerifiedDomain": "Railu.get_buyer_verified_domain",
    "getCampaignDraft": "Railu.get_campaign_draft",
    "getCampaignIntent": "Railu.get_campaign_intent",
    "getCampaignOutcomes": "Railu.get_campaign_outcomes",
    "getCampaignPace": "Railu.get_campaign_pace",
    "getCampaignQuality": "Railu.get_campaign_quality",
    "getCapabilities": "Railu.get_capabilities",
    "getCard": "Railu.get_card",
    "getCardUsePolicy": "Railu.get_card_use_policy",
    "getClear": "Railu.get_clear",
    "getClearProof": "Railu.get_clear_proof",
    "getCompatMatrix": "Railu.get_compat_matrix",
    "getCounterpartyCard": "Railu.get_counterparty_card",
    "getCreativeRules": "Railu.get_creative_rules",
    "getCreativeVerdicts": "Railu.get_creative_verdicts",
    "getCuratorCube": "Railu.get_curator_cube",
    "getCuratorPending": "Railu.get_curator_pending",
    "getDealGroup": "Railu.get_deal_group",
    "getDealHistory": "Railu.get_deal_history",
    "getDealInsight": "Railu.get_deal_insight",
    "getDealInvites": "Railu.get_deal_invites",
    "getDealMakeGood": "Railu.get_deal_make_good",
    "getDealOpenProposal": "Railu.get_deal_open_proposal",
    "getDealPace": "Railu.get_deal_pace",
    "getDealRecord": "Railu.get_deal_record",
    "getDealbook": "Railu.get_dealbook",
    "getDirectCampaign": "Railu.get_direct_campaign",
    "getDiscoverAgent": "Railu.get_discover_agent",
    "getDiscoverSettings": "Railu.get_discover_settings",
    "getDraftsPolicy": "Railu.get_drafts_policy",
    "getDryRun": "Railu.get_dry_run",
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
    "getOnRamp": "Railu.get_on_ramp",
    "getOpenProposalForSeller": "Railu.get_open_proposal_for_seller",
    "getOpenTo": "Railu.get_open_to",
    "getPackages": "Railu.get_packages",
    "getPaymentTerms": "Railu.get_payment_terms",
    "getPaymentTermsDue": "Railu.get_payment_terms_due",
    "getPaymentTermsExposure": "Railu.get_payment_terms_exposure",
    "getPaymentTermsInvoice": "Railu.get_payment_terms_invoice",
    "getPlan": "Railu.get_plan",
    "getPlanCoverage": "Railu.get_plan_coverage",
    "getPlanFeasibilityReport": "Railu.get_plan_feasibility_report",
    "getPracticeSession": "Railu.get_practice_session",
    "getProofDomain": "Railu.get_proof_domain",
    "getReleases": "Railu.get_releases",
    "getReports": "Railu.get_reports",
    "getReputation": "Railu.get_reputation",
    "getSandboxGrant": "Railu.get_sandbox_grant",
    "getSandboxWorld": "Railu.get_sandbox_world",
    "getSellerBrandPolicy": "Railu.get_seller_brand_policy",
    "getSellerBrandReport": "Railu.get_seller_brand_report",
    "getSellerCommitments": "Railu.get_seller_commitments",
    "getSellerSessions": "Railu.get_seller_sessions",
    "getShadowReport": "Railu.get_shadow_report",
    "getSharedForecast": "Railu.get_shared_forecast",
    "getSpeed": "Railu.get_speed",
    "getStatement": "Railu.get_statement",
    "getStitcher": "Railu.get_stitcher",
    "getSupplyAttention": "Railu.get_supply_attention",
    "getSupplyAttestation": "Railu.get_supply_attestation",
    "getSupplyDemand": "Railu.get_supply_demand",
    "getSupplyFill": "Railu.get_supply_fill",
    "getSupplyForecast": "Railu.get_supply_forecast",
    "getSupplyHistory": "Railu.get_supply_history",
    "getSupplyLive": "Railu.get_supply_live",
    "getSupplyObserved": "Railu.get_supply_observed",
    "getSupplyReport": "Railu.get_supply_report",
    "getTask": "Railu.get_task",
    "getUsage": "Railu.get_usage",
    "getVerificationDefault": "Railu.get_verification_default",
    "importSupplyHistory": "Railu.import_supply_history",
    "inviteAgent": "Railu.invite_agent",
    "inviteExternalDeal": "Railu.invite_external_deal",
    "issueClearMandate": "Railu.issue_clear_mandate",
    "issuePaymentTermsCreditNote": "Railu.issue_payment_terms_credit_note",
    "keepCuratorPrice": "Railu.keep_curator_price",
    "linkBucketCreative": "Railu.link_bucket_creative",
    "listAccessRequests": "Railu.list_access_requests",
    "listAccountEvents": "Railu.list_account_events",
    "listAccountWebhooks": "Railu.list_account_webhooks",
    "listAgentVersions": "Railu.list_agent_versions",
    "listAgents": "Railu.list_agents",
    "listAppDeliveries": "Railu.list_app_deliveries",
    "listAppDirectory": "Railu.list_app_directory",
    "listAppGrants": "Railu.list_app_grants",
    "listAppRequests": "Railu.list_app_requests",
    "listBriefs": "Railu.list_briefs",
    "listBucketCreatives": "Railu.list_bucket_creatives",
    "listBuckets": "Railu.list_buckets",
    "listBuyerBriefs": "Railu.list_buyer_briefs",
    "listBuyerObligationInvoices": "Railu.list_buyer_obligation_invoices",
    "listBuyerObligations": "Railu.list_buyer_obligations",
    "listConnections": "Railu.list_connections",
    "listCounterparties": "Railu.list_counterparties",
    "listCreativeFormats": "Railu.list_creative_formats",
    "listDealGroups": "Railu.list_deal_groups",
    "listDirectCampaigns": "Railu.list_direct_campaigns",
    "listDiscoverInvitations": "Railu.list_discover_invitations",
    "listDomains": "Railu.list_domains",
    "listDryRuns": "Railu.list_dry_runs",
    "listEvalScenarios": "Railu.list_eval_scenarios",
    "listEvents": "Railu.list_events",
    "listHouseAds": "Railu.list_house_ads",
    "listIntegrations": "Railu.list_integrations",
    "listInvoices": "Railu.list_invoices",
    "listListedAgents": "Railu.list_listed_agents",
    "listLiveMandates": "Railu.list_live_mandates",
    "listMandateHistory": "Railu.list_mandate_history",
    "listMandatePending": "Railu.list_mandate_pending",
    "listMyApps": "Railu.list_my_apps",
    "listOffers": "Railu.list_offers",
    "listOpenProposals": "Railu.list_open_proposals",
    "listOutreachTasks": "Railu.list_outreach_tasks",
    "listPaymentTermsEvents": "Railu.list_payment_terms_events",
    "listPaymentTermsInvoices": "Railu.list_payment_terms_invoices",
    "listPaymentTermsPayments": "Railu.list_payment_terms_payments",
    "listPlans": "Railu.list_plans",
    "listPracticeSessions": "Railu.list_practice_sessions",
    "listProofDomainClears": "Railu.list_proof_domain_clears",
    "listProposals": "Railu.list_proposals",
    "listRecentTrades": "Railu.list_recent_trades",
    "listSandboxCounterparties": "Railu.list_sandbox_counterparties",
    "listSandboxWorlds": "Railu.list_sandbox_worlds",
    "listSellerAdvertisers": "Railu.list_seller_advertisers",
    "listSellerCredentials": "Railu.list_seller_credentials",
    "listSellerOpenBriefs": "Railu.list_seller_open_briefs",
    "listSliceInterest": "Railu.list_slice_interest",
    "listSlices": "Railu.list_slices",
    "listSupply": "Railu.list_supply",
    "listTags": "Railu.list_tags",
    "lookupSite": "Railu.lookup_site",
    "measuredNative": "Railu.measured_native",
    "negotiatorCheck": "Railu.negotiator_check",
    "negotiatorSuggest": "Railu.negotiator_suggest",
    "objectToPaymentTermsInvoice": "Railu.object_to_payment_terms_invoice",
    "observe": "Railu.observe",
    "openToWaiting": "Railu.open_to_waiting",
    "ortbBid": "Railu.ortb_bid",
    "partnerAggregateOutcome": "Railu.partner_aggregate_outcome",
    "pauseAgent": "Railu.pause_agent",
    "pitchDeal": "Railu.pitch_deal",
    "planSlice": "Railu.plan_slice",
    "pollDeviceLogin": "Railu.poll_device_login",
    "postOutcome": "Railu.post_outcome",
    "postOutcomeByUrl": "Railu.post_outcome_by_url",
    "postOutcomeVendor": "Railu.post_outcome_vendor",
    "postSellerCredential": "Railu.post_seller_credential",
    "postVendorOutcome": "Railu.post_vendor_outcome",
    "practiceTurn": "Railu.practice_turn",
    "previewCuratorPackage": "Railu.preview_curator_package",
    "previewSupplyHistory": "Railu.preview_supply_history",
    "privacyRequest": "Railu.privacy_request",
    "promoteMandate": "Railu.promote_mandate",
    "providePerformanceFeedback": "Railu.provide_performance_feedback",
    "publishAgentDraft": "Railu.publish_agent_draft",
    "publishCampaignDraft": "Railu.publish_campaign_draft",
    "putSellerCredential": "Railu.put_seller_credential",
    "putSliceInterest": "Railu.put_slice_interest",
    "readSandboxDemoEvents": "Railu.read_sandbox_demo_events",
    "readSandboxStream": "Railu.read_sandbox_stream",
    "reconcileReceipt": "Railu.reconcile_receipt",
    "recordPaymentTermsPayment": "Railu.record_payment_terms_payment",
    "redeliverAccountWebhook": "Railu.redeliver_account_webhook",
    "redeliverWebhook": "Railu.redeliver_webhook",
    "rejectPaymentTermsPayment": "Railu.reject_payment_terms_payment",
    "renameAgent": "Railu.rename_agent",
    "renewDeal": "Railu.renew_deal",
    "replaySandboxStream": "Railu.replay_sandbox_stream",
    "reportConversions": "Railu.report_conversions",
    "requestCampaignAgentChange": "Railu.request_campaign_agent_change",
    "requestIntegration": "Railu.request_integration",
    "requestOpenProposal": "Railu.request_open_proposal",
    "requireDrafts": "Railu.require_drafts",
    "resendAppDelivery": "Railu.resend_app_delivery",
    "resolveTask": "Railu.resolve_task",
    "restoreAgentVersion": "Railu.restore_agent_version",
    "resumeAccountWebhook": "Railu.resume_account_webhook",
    "resumeAgent": "Railu.resume_agent",
    "resumeWebhook": "Railu.resume_webhook",
    "revokeAgent": "Railu.revoke_agent",
    "revokeClearShare": "Railu.revoke_clear_share",
    "revokeDelegation": "Railu.revoke_delegation",
    "rotateAccountWebhookSecret": "Railu.rotate_account_webhook_secret",
    "rotateAgentKey": "Railu.rotate_agent_key",
    "rotateAppClientSecret": "Railu.rotate_app_client_secret",
    "rotateWebhookSecret": "Railu.rotate_webhook_secret",
    "runAgentCheckup": "Railu.run_agent_checkup",
    "runAppPrereview": "Railu.run_app_prereview",
    "runEval": "Railu.run_eval",
    "saveAgentDraft": "Railu.save_agent_draft",
    "saveCampaignDraft": "Railu.save_campaign_draft",
    "screenMatches": "Railu.screen_matches",
    "searchDocs": "Railu.search_docs",
    "setAgentCaps": "Railu.set_agent_caps",
    "setAgentCheckups": "Railu.set_agent_checkups",
    "setAgentLevel": "Railu.set_agent_level",
    "setAgentListing": "Railu.set_agent_listing",
    "setAgentMcpRegistryProof": "Railu.set_agent_mcp_registry_proof",
    "setAgentProtocols": "Railu.set_agent_protocols",
    "setAgentScopes": "Railu.set_agent_scopes",
    "setBrandRules": "Railu.set_brand_rules",
    "setBuyerPaymentTerms": "Railu.set_buyer_payment_terms",
    "setCreativeRules": "Railu.set_creative_rules",
    "setDealExecutors": "Railu.set_deal_executors",
    "setDiscoverSettings": "Railu.set_discover_settings",
    "setFloor": "Railu.set_floor",
    "setMediaBuyOutcomesLookback": "Railu.set_media_buy_outcomes_lookback",
    "setMediaBuyVerification": "Railu.set_media_buy_verification",
    "setNegotiator": "Railu.set_negotiator",
    "setOpenTo": "Railu.set_open_to",
    "setPaymentTerms": "Railu.set_payment_terms",
    "setSupplyForecastShare": "Railu.set_supply_forecast_share",
    "setVerificationDefault": "Railu.set_verification_default",
    "shareClear": "Railu.share_clear",
    "sharePlanCoverage": "Railu.share_plan_coverage",
    "signSkanImpression": "Railu.sign_skan_impression",
    "simulatePaymentTerms": "Railu.simulate_payment_terms",
    "startDeviceLogin": "Railu.start_device_login",
    "startDryRun": "Railu.start_dry_run",
    "startPracticeSession": "Railu.start_practice_session",
    "submitAppReview": "Railu.submit_app_review",
    "submitAvails": "Railu.submit_avails",
    "submitClears": "Railu.submit_clears",
    "submitPlan": "Railu.submit_plan",
    "submitPlanLines": "Railu.submit_plan_lines",
    "surveyPlan": "Railu.survey_plan",
    "testAccountWebhook": "Railu.test_account_webhook",
    "testAppWebhook": "Railu.test_app_webhook",
    "testWebhook": "Railu.test_webhook",
    "triggerSandboxEvent": "Railu.trigger_sandbox_event",
    "unlistApp": "Railu.unlist_app",
    "updateAd": "Railu.update_ad",
    "updateAdSet": "Railu.update_ad_set",
    "updateAppListing": "Railu.update_app_listing",
    "updateDealbook": "Railu.update_dealbook",
    "updateDirectCampaign": "Railu.update_direct_campaign",
    "updateHouseAd": "Railu.update_house_ad",
    "updateOffer": "Railu.update_offer",
    "updateStitcher": "Railu.update_stitcher",
    "updateSupply": "Railu.update_supply",
    "updateSupplyEvents": "Railu.update_supply_events",
    "updateTag": "Railu.update_tag",
    "uploadAggregateOutcome": "Railu.upload_aggregate_outcome",
    "uploadBucketCreative": "Railu.upload_bucket_creative",
    "verifyAppListing": "Railu.verify_app_listing",
    "verifyBuyerDomain": "Railu.verify_buyer_domain",
    "verifyDealRecord": "Railu.verify_deal_record",
    "verifyProofDomain": "Railu.verify_proof_domain",
    "verifyReputation": "Railu.verify_reputation",
    "verifySupply": "Railu.verify_supply",
    "verifyWebhookSignature": "Railu.verify_webhook_signature",
    "viewSharedPlanCoverage": "Railu.view_shared_plan_coverage",
    "webhookSecret": "Railu.webhook_secret",
}
