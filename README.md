# dgb-testnet-faucet

> ⚠️ **TESTNET ONLY.** This faucet dispenses **testnet26** DigiByte (tDGB) —
> coins that are deliberately worthless and cannot be sold. It refuses to start
> unless the node it talks to reports `chain=test`.

A dead-simple faucet so anyone can get testnet DGB and start building on
DigiDollar without having to ask around in chat for coins.

Paste an address → get tDGB → go build something.

## Why this exists

Getting testnet coins for a small chain means finding a human who has some and
asking nicely. That's a silly first step for a developer who just wants to try
something. This removes it.

## Running your own

You need a synced DigiByte **testnet26** node (v9.26.4+) with RPC enabled, and a
wallet holding some tDGB to give away.

```bash
npm install
cp .env.example .env    # fill in RPC user/password and the faucet wallet name
npm start
```

Then open `http://localhost:8080`.

**A public instance runs at [154.12.247.176:8080](http://154.12.247.176:8080)** — you
do not need to run your own unless you want to.

## How it protects itself

A faucet's only real enemy is someone draining it in a loop. Defences, in order:

- **Cooldown per address and per IP** (default 24h) — persisted to disk, so a
  restart doesn't reset everyone's cooldown.
- **Fails closed** — a corrupt claims file crashes startup rather than silently
  wiping cooldowns and allowing unlimited payouts.
- **Atomic writes** — claim history is written to a temp file and renamed, so a
  crash mid-write can't truncate it.
- **Reserve floor** — stops dispensing before the wallet is fully drained.
- **Node-validated addresses** — the node decides what's a valid address; we
  never hand-roll address parsing.
- **Testnet hard guard** — refuses to run against a non-testnet chain, so it can
  never be pointed at a mainnet wallet.

## Configuration

| Variable | Default | What it does |
|----------|---------|--------------|
| `FAUCET_AMOUNT` | `1000` | tDGB per claim |
| `FAUCET_COOLDOWN_HOURS` | `24` | Per-address and per-IP cooldown |
| `FAUCET_MIN_RESERVE` | `1000` | Stop dispensing below this balance |
| `FAUCET_REQUIRE_TESTNET` | `true` | Refuse to start if the node isn't testnet |
| `TRUST_PROXY` | unset | Set to `1` only behind a reverse proxy, so IP cooldown sees the real client |

## What to build with the coins

- [dgb-digidollar-mcp](https://github.com/dgb-tools/dgb-digidollar-mcp) — let an
  AI agent pay for a service in DigiByte via the x402 pay-and-retry flow.

Independent community project. Not affiliated with the DigiByte Foundation.
MIT licensed.
