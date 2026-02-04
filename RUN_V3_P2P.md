# Run V3 P2P (Price Discovery) – Commands

Use these in order. Run each in a separate terminal (or background) where noted.

---

## 1. Start the chain

```bash
cd /Users/jrob180/Desktop/apps/tilt
anvil --chain-id 31337
```

Leave this running. Default RPC: `http://127.0.0.1:8545`.

---

## 2. Deploy contracts (first time or after reset)

```bash
cd /Users/jrob180/Desktop/apps/tilt/contracts
export PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
forge script script/SetupSPYV3.s.sol --rpc-url http://127.0.0.1:8545 --broadcast
```

Copy the printed **USDC**, **Oracle**, and **Market** addresses into `apps/web/src/config/deployments.json` under `31337` (see step 2b below).

### 2b. Update frontend config (if you deployed new contracts)

Edit `apps/web/src/config/deployments.json`. Under `"31337"` set:

- `usdc`: the MockUSDC address from the deploy output  
- In `markets[0]`: `priceOracle` and `market` from the deploy output  

Keep `"version": "v3"` and other fields as-is.

---

## 3. Oracle publisher (so price isn’t stale)

```bash
cd /Users/jrob180/Desktop/apps/tilt/oracle-publisher
pnpm install
pnpm start
```

Create a `.env` file in `oracle-publisher/` with at least:

```
RPC_URL=http://127.0.0.1:8545
ORACLE_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
SPY_ORACLE_ADDRESS=0x74FeFc9b47aAea34240D8e015D7eA4201F00cFA4
```

(Use your deploy output if you redeployed; the above match current `deployments.json`.)

To create `.env` in one go (from repo root):

```bash
cd /Users/jrob180/Desktop/apps/tilt/oracle-publisher
printf 'RPC_URL=http://127.0.0.1:8545\nORACLE_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80\nSPY_ORACLE_ADDRESS=0x74FeFc9b47aAea34240D8e015D7eA4201F00cFA4\nSPY_MARKET_ADDRESS=0xbDF04aB3C4283B1531B8Cf812Ef21D4FEd9BE445\n' > .env
```

Leave the oracle running so the price stays fresh.

---

## 4. Matcher bot (optional; matches best bid/ask when they overlap)

```bash
cd /Users/jrob180/Desktop/apps/tilt/oracle-publisher
pnpm run matcher
```

Add to `.env` (same file as step 3):

```
SPY_MARKET_ADDRESS=0xbDF04aB3C4283B1531B8Cf812Ef21D4FEd9BE445
```

Optional: `MATCHER_PRIVATE_KEY=0x...` (defaults to `ORACLE_PRIVATE_KEY`).

Leave this running if you want automatic matching.

---

## 5. Mint USDC to your wallet

Replace `<YOUR_WALLET>` and `<USDC_ADDRESS>` (from deploy or from `deployments.json`):

```bash
cast send <USDC_ADDRESS> "mint(address,uint256)" <YOUR_WALLET> 10000000000 \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

Example with Anvil account #1 and USDC from current config:

```bash
cast send 0x58ea05b958f7997Dd186C71579B40Aa8456c770b "mint(address,uint256)" 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 10000000000 \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

---

## 6. Start the web app

```bash
cd /Users/jrob180/Desktop/apps/tilt
pnpm install
pnpm dev
```

Open **http://localhost:3000**, connect MetaMask to Localhost 8545 (chain ID 31337), then go to the SPY market and trade (approve USDC, set limit bps, Long/Short, Match best).

---

## Quick reference (existing deploy)

If contracts are already deployed and `deployments.json` is correct:

| Step | Command |
|------|--------|
| Chain | `anvil --chain-id 31337` |
| Oracle | `cd oracle-publisher && pnpm start` |
| Matcher | `cd oracle-publisher && pnpm run matcher` |
| Mint USDC | `cast send <USDC> "mint(address,uint256)" <WALLET> 10000000000 --rpc-url http://127.0.0.1:8545 --private-key 0xac09...` |
| Web | `pnpm dev` |

MetaMask: add network RPC `http://127.0.0.1:8545`, chain ID **31337**.
