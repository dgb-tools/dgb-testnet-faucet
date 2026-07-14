// DigiByte testnet26 faucet — TESTNET ONLY.
//
// Hands out free, worthless testnet DGB so anyone can build and test on
// DigiDollar without begging for coins in chat.

import express from "express";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { config } from "./config.js";
import { rpc, walletRpc } from "./rpc.js";
import { loadClaims, checkCooldown, recordClaim, stats, recentClaims } from "./claims.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(express.json());
// We sit behind no proxy by default; if you put one in front, set TRUST_PROXY=1
// so req.ip is the real client and not the proxy (otherwise IP cooldown is
// useless — every request would look like it came from the proxy).
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
app.use(express.static(join(__dirname, "..", "public")));

// Verified once at startup — see the guard in start().
let chainVerified = false;

async function faucetBalance() {
  const b = await walletRpc("getbalances");
  return b.mine.trusted;
}

// --- GET /api/status : what the page shows on load -----------------------
app.get("/api/status", async (_req, res) => {
  try {
    const [balance, chain] = await Promise.all([faucetBalance(), rpc("getblockchaininfo")]);
    res.json({
      ok: true,
      chain: chain.chain,
      synced: !chain.initialblockdownload,
      blocks: chain.blocks,
      balance,
      amountPerClaim: config.amount,
      cooldownHours: config.cooldownHours,
      dry: balance < config.minReserve + config.amount,
      ...stats(),
      recent: recentClaims(5),
    });
  } catch (e) {
    res.status(503).json({ ok: false, error: e.message });
  }
});

// --- POST /api/claim : dispense ------------------------------------------
app.post("/api/claim", async (req, res) => {
  const address = String(req.body?.address ?? "").trim();
  const ip = req.ip;

  try {
    if (!chainVerified) {
      return res.status(503).json({ ok: false, error: "Faucet is not ready." });
    }
    if (!address) {
      return res.status(400).json({ ok: false, error: "Please enter a testnet address." });
    }

    // Let the node decide what's a valid address — never hand-roll this.
    const info = await rpc("validateaddress", [address]);
    if (!info.isvalid) {
      return res.status(400).json({
        ok: false,
        error: "That isn't a valid DigiByte testnet address. Testnet addresses start with dgbt1 (or m/n/2).",
      });
    }

    const cooling = checkCooldown(address, ip);
    if (cooling) {
      const hours = Math.ceil(cooling.retryAfterMs / 3_600_000);
      return res.status(429).json({
        ok: false,
        error: `${cooling.reason} Try again in ~${hours}h.`,
      });
    }

    const balance = await faucetBalance();
    if (balance < config.minReserve + config.amount) {
      return res.status(503).json({
        ok: false,
        error: "The faucet is empty. Please let the maintainer know, or send some tDGB back when you're done.",
      });
    }

    const txid = await walletRpc("sendtoaddress", [address, config.amount, "testnet faucet"]);
    recordClaim(address, ip, config.amount, txid);

    res.json({ ok: true, txid, address, amount: config.amount });
  } catch (e) {
    console.error("claim failed:", e.message);
    res.status(500).json({ ok: false, error: "Something went wrong sending the coins. Try again shortly." });
  }
});

async function start() {
  loadClaims();

  // Hard guard: never, ever run this against mainnet. A faucet pointed at a
  // mainnet wallet would give away real money to anyone who asked.
  const chain = await rpc("getblockchaininfo");
  if (config.requireTestnet && chain.chain !== "test") {
    throw new Error(
      `REFUSING TO START: node reports chain='${chain.chain}', expected 'test'. ` +
        `This faucet is testnet-only by policy.`
    );
  }
  chainVerified = true;

  const balance = await faucetBalance();
  app.listen(config.port, () => {
    console.log(`DigiByte testnet faucet listening on :${config.port}`);
    console.log(`  chain=${chain.chain} blocks=${chain.blocks} balance=${balance} tDGB`);
    console.log(`  dispensing ${config.amount} tDGB per claim, ${config.cooldownHours}h cooldown`);
  });
}

start().catch((e) => {
  console.error("Faucet failed to start:", e.message);
  process.exit(1);
});
