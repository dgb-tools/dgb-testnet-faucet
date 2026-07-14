// Faucet configuration. All values come from the environment so no secrets
// live in source. Copy .env.example to .env and fill it in.

function req(name, fallback) {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}

export const config = {
  port: Number(req("FAUCET_PORT", "8080")),

  // --- Node RPC ---
  rpcUrl: req("DGB_RPC_URL", "http://127.0.0.1:14026"),
  rpcUser: req("DGB_RPC_USER"),
  rpcPassword: req("DGB_RPC_PASSWORD"),
  walletName: req("DGB_WALLET", "faucet"),
  rpcTimeoutMs: Number(req("DGB_RPC_TIMEOUT_MS", "15000")),

  // --- Dispensing policy ---
  // How much tDGB per claim. Testnet coins are worthless; this just needs to be
  // enough to actually test with.
  amount: Number(req("FAUCET_AMOUNT", "1000")),
  // How long before the same address / IP can claim again.
  cooldownHours: Number(req("FAUCET_COOLDOWN_HOURS", "24")),
  // Refuse to dispense if the wallet drops below this (keeps a reserve so the
  // faucet fails loudly instead of silently handing out dust).
  minReserve: Number(req("FAUCET_MIN_RESERVE", "1000")),

  // Hard guard: refuse to run against anything but testnet.
  requireTestnet: req("FAUCET_REQUIRE_TESTNET", "true") === "true",

  // Where claim history is persisted (for cooldown enforcement).
  claimsFile: req("FAUCET_CLAIMS_FILE", "./claims.json"),
};
