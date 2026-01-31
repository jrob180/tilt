# Deploying V2 Contracts (Vodafone Idea Market)

This guide walks you through deploying the V2 contracts with the centralized oracle for Vodafone Idea.

## Overview

V2 uses a **centralized oracle** model:
- `PriceOracle.sol`: On-chain oracle that stores the latest Vodafone Idea price
- `TiltMarketV2.sol`: Trading contract that reads from PriceOracle
- `oracle-publisher`: Off-chain Node.js service that fetches and publishes prices

## Step 1: Deploy Contracts

### Local (Anvil)

1. **Start Anvil** (in a separate terminal):
```bash
anvil
```

2. **Deploy contracts**:
```bash
cd contracts
forge script script/DeployV2.s.sol:DeployV2Script --rpc-url http://localhost:8545 --broadcast
```

3. **Copy the addresses** from the output and update `apps/web/src/config/deployments.json`:
```json
{
  "31337": {
    "chainName": "localhost",
    "marketName": "Vodafone Idea",
    "marketSymbol": "VI.NSE",
    "usdc": "0x...",
    "priceOracle": "0x...",
    "marketV2": "0x..."
  }
}
```

### Testnet (Arbitrum Sepolia)

1. **Set environment variables**:
```bash
cd contracts
export PRIVATE_KEY=0x...
export ARBSCAN_API_KEY=...
```

2. **Deploy**:
```bash
forge script script/DeployV2.s.sol:DeployV2Script \
  --rpc-url https://sepolia-rollup.arbitrum.io/rpc \
  --broadcast \
  --verify
```

3. **Update deployments.json** with the Arbitrum Sepolia addresses (chain ID `421614`).

## Step 2: Start Oracle Publisher

The oracle publisher fetches Vodafone Idea prices from external APIs and publishes them on-chain.

1. **Navigate to oracle-publisher**:
```bash
cd oracle-publisher
```

2. **Install dependencies**:
```bash
npm install
```

3. **Create `.env` file**:
```bash
# RPC endpoint
RPC_URL=http://localhost:8545

# Private key of the deployer (same as used for deployment)
# This account needs to be set as the priceUpdater in the oracle
ORACLE_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

# Address of the deployed PriceOracle contract
ORACLE_ADDRESS=0x...  # Copy from deployment output

# Update interval in milliseconds (60000 = 1 minute)
UPDATE_INTERVAL=60000
```

4. **Start the publisher**:
```bash
npm start
```

You should see logs like:
```
Oracle Publisher starting...
Oracle address: 0x...
Publisher address: 0x...
Update interval: 60000ms
=== Price Update Cycle Start ===
Fetching prices from multiple sources...
Yahoo Finance: ₹12.50
Final price (median of 1 sources): ₹12.50
Publishing price: 12.5 (1250000000)
Transaction sent: 0x...
Transaction confirmed in block 123
=== Price Update Cycle Complete ===
```

## Step 3: Mint Test USDC (Local Only)

```bash
cd contracts
cast send <USDC_ADDRESS> "mint(address,uint256)" <YOUR_WALLET_ADDRESS> 10000000000 \
  --rpc-url http://localhost:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

This mints 10,000 USDC (6 decimals).

## Step 4: Start Frontend

```bash
cd apps/web
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) and connect your wallet.

## Step 5: Trade!

1. **Connect Wallet**: Use MetaMask or another wallet
2. **Deposit USDC**: Go to the Deposit tab, enter amount, click Deposit
3. **Open Position**: Switch to Long or Short tab, enter size, click Open
4. **Monitor**: Watch your P&L change as the oracle publisher updates prices
5. **Close Position**: Click "Close Position" when ready
6. **Withdraw**: Go to Withdraw tab to get your USDC back

## Verification

### Check Oracle Status
```bash
cast call <ORACLE_ADDRESS> "getPrice()(int64,uint256)" --rpc-url http://localhost:8545
```

### Check User Position
```bash
cast call <MARKET_V2_ADDRESS> "positions(address)(uint256,uint8,int64,uint256)" <YOUR_ADDRESS> --rpc-url http://localhost:8545
```

### Check User Balance
```bash
cast call <MARKET_V2_ADDRESS> "deposits(address)(uint256)" <YOUR_ADDRESS> --rpc-url http://localhost:8545
```

## Troubleshooting

### Oracle not updating
- Check that the oracle-publisher service is running
- Verify the `ORACLE_ADDRESS` in `.env` matches the deployed address
- Check that the `ORACLE_PRIVATE_KEY` account is set as `priceUpdater` in the contract

### Transactions failing
- Make sure you've approved USDC before depositing
- Check that you have enough deposited balance before opening a position
- Verify the oracle price isn't stale (check `timeSinceUpdate()`)

### Frontend showing errors
- Verify `deployments.json` has the correct addresses for your chain
- Check that MetaMask is connected to the correct network (localhost or Arbitrum Sepolia)
- Make sure the oracle has published at least one price

## Next Steps

- Read `TRUST_MODEL.md` to understand the centralized oracle assumptions
- Read `VODAFONE_IDEA_SETUP.md` for more details on the oracle implementation
- Test different trading scenarios (long profit, short profit, long loss, short loss)
- Deploy to testnet and share with others!

---

**Important**: This is an MVP with a centralized oracle. See `TRUST_MODEL.md` for trust assumptions and limitations.
