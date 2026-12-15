// @railu/mcp — expose a RailuAgent's execution-layer capabilities as MCP tools. Framework-agnostic: `railuTools(agent)`
// returns the tool definitions + a `call(name,args)` dispatcher a host MCP server mounts, and `mcpHandler(agent)`
// handles a raw JSON-RPC `tools/list` / `tools/call` so you can wire it to any transport in one line.

export const RAILU_MCP_TOOLS = [
  { name: 'railu_open_mandate', description: 'Open a detached-clearing mandate: Railu signs it and reserves the cap against your balance (prepaid-reserve). Call once before clearing.', inputSchema: { type: 'object', required: ['caps', 'context'], properties: { caps: { type: 'object', properties: { max_per_clear_micro: { type: 'integer' }, total_cap_micro: { type: 'integer' } } }, fences: { type: 'object' }, context: { type: 'string' }, max_depth: { type: 'integer' }, ttl_ms: { type: 'integer' } } } },
  { name: 'railu_clear', description: 'Clear one opportunity LOCALLY under the open mandate (no round-trip). Within fence + confident → a signed receipt is queued; low confidence → escalates to a specialist; out of fence → held.', inputSchema: { type: 'object', required: ['opportunity'], properties: { opportunity: { type: 'object', required: ['seller_principal', 'amount_micro'], properties: { seller_principal: { type: 'string' }, amount_micro: { type: 'integer' }, format: { type: 'string' }, geo: { type: 'string' }, floor_micro: { type: 'integer' } } }, confidence: { type: 'number' } } } },
  { name: 'railu_flush', description: 'Submit the queued locally-cleared receipts to Railu for reconciliation (verify + allocate against the reserve).', inputSchema: { type: 'object', properties: {} } },
  { name: 'railu_close', description: 'Close the mandate: release the unused reserve, settle, and return Railu\'s counter-signed settlement (verifiable vs JWKS).', inputSchema: { type: 'object', properties: {} } },
  { name: 'railu_reputation', description: 'Fetch this agent\'s portable, Railu-signed reputation passport.', inputSchema: { type: 'object', properties: {} } },
];

/** Returns { tools, call }. `call(name, args)` dispatches an MCP tool to the embedded RailuAgent. */
export function railuTools(agent) {
  if (!agent) throw new Error('railuTools(agent): an @railu/agent instance is required');
  async function call(name, args = {}) {
    switch (name) {
      case 'railu_open_mandate': return agent.openMandate(args);
      case 'railu_clear': return agent.clear(args.opportunity, { confidence: args.confidence });
      case 'railu_flush': return agent.flush();
      case 'railu_close': return agent.close();
      case 'railu_reputation': return agent.reputation();
      default: throw new Error('unknown_tool: ' + name);
    }
  }
  return { tools: RAILU_MCP_TOOLS, call };
}

/** A minimal MCP JSON-RPC handler over the agent — handles tools/list + tools/call. Wire to any transport. */
export function mcpHandler(agent) {
  const { tools, call } = railuTools(agent);
  return async function handle(req) {
    const id = req && req.id;
    const reply = (result) => ({ jsonrpc: '2.0', id, result });
    const err = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });
    try {
      if (!req || req.jsonrpc !== '2.0') return err(-32600, 'invalid_request');
      if (req.method === 'tools/list') return reply({ tools });
      if (req.method === 'tools/call') {
        const name = req.params && req.params.name;
        if (!tools.some((t) => t.name === name)) return err(-32601, 'unknown_tool');
        const out = await call(name, (req.params && req.params.arguments) || {});
        return reply({ content: [{ type: 'text', text: JSON.stringify(out) }] });
      }
      return err(-32601, 'method_not_found');
    } catch (e) { return err(-32000, String((e && e.message) || e)); }
  };
}

export default railuTools;
