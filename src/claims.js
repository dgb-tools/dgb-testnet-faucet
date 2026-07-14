// Claim history + cooldown enforcement.
//
// This is the only thing standing between the faucet and someone draining it in
// a loop, so it's deliberately simple and fails closed: if we can't read the
// claim history, we refuse to dispense rather than risk unlimited payouts.
//
// Persisted to a JSON file so cooldowns survive a restart. A faucet handling
// real volume would use SQLite; for a testnet faucet this is plenty and it
// keeps the deployment to "copy files, run node".

import { readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { config } from "./config.js";

let claims = []; // [{ address, ip, amount, txid, at }]

export function loadClaims() {
  if (!existsSync(config.claimsFile)) {
    claims = [];
    return;
  }
  // Deliberately not wrapped in try/catch: a corrupt claims file should crash
  // the faucet on startup, not silently reset every cooldown to zero.
  claims = JSON.parse(readFileSync(config.claimsFile, "utf8"));
}

function persist() {
  // Write to a temp file then rename, so a crash mid-write can't truncate the
  // history (which would reset everyone's cooldown).
  const tmp = `${config.claimsFile}.tmp`;
  writeFileSync(tmp, JSON.stringify(claims, null, 2));
  renameSync(tmp, config.claimsFile);
}

const cooldownMs = () => config.cooldownHours * 60 * 60 * 1000;

// Returns null if allowed, or a { reason, retryAfterMs } object if on cooldown.
export function checkCooldown(address, ip) {
  const now = Date.now();
  const cutoff = now - cooldownMs();

  const recent = claims.filter((c) => c.at >= cutoff);
  const byAddress = recent.find((c) => c.address === address);
  if (byAddress) {
    return {
      reason: "This address already claimed recently.",
      retryAfterMs: byAddress.at + cooldownMs() - now,
    };
  }
  const byIp = recent.find((c) => c.ip === ip);
  if (byIp) {
    return {
      reason: "This IP already claimed recently.",
      retryAfterMs: byIp.at + cooldownMs() - now,
    };
  }
  return null;
}

export function recordClaim(address, ip, amount, txid) {
  claims.push({ address, ip, amount, txid, at: Date.now() });
  persist();
}

export function stats() {
  const cutoff = Date.now() - cooldownMs();
  return {
    totalClaims: claims.length,
    claimsInWindow: claims.filter((c) => c.at >= cutoff).length,
    totalDispensed: claims.reduce((s, c) => s + c.amount, 0),
  };
}

export function recentClaims(n = 5) {
  return claims
    .slice(-n)
    .reverse()
    .map((c) => ({ address: c.address, amount: c.amount, txid: c.txid, at: c.at }));
}
