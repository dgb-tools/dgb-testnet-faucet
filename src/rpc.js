// Minimal DigiByte Core JSON-RPC client (same shape as dgb-digidollar-mcp).

import { config } from "./config.js";

let idCounter = 0;

async function call(url, method, params) {
  const auth = Buffer.from(`${config.rpcUser}:${config.rpcPassword}`).toString("base64");
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Basic ${auth}` },
      body: JSON.stringify({ jsonrpc: "1.0", id: `faucet-${++idCounter}`, method, params }),
      signal: AbortSignal.timeout(config.rpcTimeoutMs),
    });
  } catch (e) {
    throw new Error(`Cannot reach the DigiByte node at ${url}: ${e.message}`);
  }

  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Node returned non-JSON (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }
  if (parsed.error) throw new Error(`RPC ${method}: ${parsed.error.message}`);
  return parsed.result;
}

export const rpc = (method, params = []) => call(config.rpcUrl, method, params);

export const walletRpc = (method, params = []) =>
  call(`${config.rpcUrl}/wallet/${encodeURIComponent(config.walletName)}`, method, params);
