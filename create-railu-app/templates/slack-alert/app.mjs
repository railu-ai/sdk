// Slack (or Teams) alert: posts to a channel when a deal or a campaign falls behind its pace, when a deal is declined or
// countered, and when a webhook endpoint is failing. A Railu starter (create-railu-app --template slack-alert).
//
// Railu delivers events here (in development, `railu listen --forward http://localhost:3000/webhooks`); each one is
// verified and handled once (receiver.mjs), then posted to ALERT_WEBHOOK_URL: a Slack incoming webhook, or a Teams
// incoming webhook with ALERT_FORMAT=teams. Read only on Railu: it never answers a deal or changes anything.
// Run: RAILU_WEBHOOK_SECRET=whsec_... ALERT_WEBHOOK_URL=https://hooks.slack.com/services/... npm start
import { createReceiver } from './receiver.mjs';

const BEHIND = /behind|stalled|at_risk|under/;
/** The line for the channel, or null for an event nobody needs to hear about. Pure. */
export function alertText(e) {
  const d = (e && e.data) || {}, what = d.name || d.deal_id || d.campaign_id || 'a line';
  if (e.type === 'pace.changed' && BEHIND.test(String(d.state || d.status || ''))) return ':warning: ' + what + ' is ' + (d.state || d.status) + ' its pace' + (d.summary ? ': ' + d.summary : '') + ' (agent ' + e.agent_id + ')';
  if (e.type === 'deal.declined') return ':x: Deal ' + (d.name || d.deal_id) + ' was declined' + (d.reason_code ? ' (' + d.reason_code + ')' : '') + ' (agent ' + e.agent_id + ')';
  if (e.type === 'deal.countered') return ':left_right_arrow: Deal ' + (d.name || d.deal_id) + ' was countered: ' + [].concat(d.terms_changed || []).join(', ') + ' changed (agent ' + e.agent_id + ')';
  if (e.type === 'webhook.failing') return ':rotating_light: Endpoint ' + d.url + ' failed ' + d.failures + ' deliveries in a row (last ' + d.last_code + ')';
  if (e.type === 'webhook.dropped') return ':pause_button: Endpoint ' + d.url + ' is paused after ' + (d.attempts || 6) + ' attempts';
  return null;
}
/** The body Slack or Teams takes for one line. Pure. */
export function messageBody(text, format = 'slack', e = {}) {
  if (format === 'teams') return { '@type': 'MessageCard', '@context': 'https://schema.org/extensions', summary: text.slice(0, 80), text, sections: [{ facts: [{ name: 'Event', value: String(e.type || '') }, { name: 'Id', value: String(e.id || '') }] }] };
  return { text, blocks: [{ type: 'section', text: { type: 'mrkdwn', text } }, { type: 'context', elements: [{ type: 'mrkdwn', text: '`' + (e.type || '') + '` ' + (e.id || '') + (e.sandbox ? ' (sandbox)' : '') }] }] };
}

export function createSlackAlert({ secrets, webhookUrl, format = 'slack', fetchImpl = globalThis.fetch } = {}) {
  if (!webhookUrl) throw new Error('Set ALERT_WEBHOOK_URL: a Slack (or, with ALERT_FORMAT=teams, a Teams) incoming webhook.');
  const sent = [], failed = [];
  const onEvent = async (e) => {
    const text = alertText(e); if (!text) return;
    const r = await fetchImpl(webhookUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(messageBody(text, format, e)) });
    if (!r.ok) { failed.push({ event_id: e.id, status: r.status }); throw new Error('the channel answered ' + r.status); } // not handled: Railu delivers it again later
    sent.push({ event_id: e.id, text });
  };
  return { ...createReceiver({ secrets, onEvent }), sent, failed };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const port = Number(process.env.PORT || 3000);
  const app = createSlackAlert({ secrets: process.env.RAILU_WEBHOOK_SECRET, webhookUrl: process.env.ALERT_WEBHOOK_URL, format: process.env.ALERT_FORMAT === 'teams' ? 'teams' : 'slack' });
  app.server.listen(port, () => console.log('Slack alert: webhooks on http://localhost:' + port + '/webhooks'));
}
