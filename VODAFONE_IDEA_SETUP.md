# Vodafone Idea Directional Markets - Complete Setup

**Asset:** Vodafone Idea (IDEA.NS) - NSE
**Type:** Centralized Oracle (transparent & auditable)

---

## 🎯 What You've Built

A **real** directional markets platform for **real** Vodafone Idea stock with:

✅ Live price feeds from Yahoo Finance
✅ Fully collateralized USDC positions  
✅ LONG/SHORT trading (no leverage)
✅ Real-time P&L
✅ Transparent centralized oracle
✅ Safety features (circuit breakers, staleness checks)

**No BS. Just honest implementation.**

---

## 📁 What's New

```
/contracts
├── src/
│   ├── PriceOracle.sol       # Centralized price oracle ⭐
│   ├── TiltMarketV2.sol      # Market using our oracle ⭐
│   ├── MockUSDC.sol           # Test USDC
└── script/
    └── DeployV2.s.sol         # V2 deployment script

/oracle-publisher               # NEW! ⭐
├── src/
│   └── index.js               # Price publisher service
├── package.json
└── README.md

/TRUST_MODEL.md                 # Transparency document ⭐
```

---

## 🚀 Quick Start (Local Testing)

### Step 1: Build Contracts

```bash
cd /Users/jrob180/Desktop/apps/tilt/contracts
forge build
```

### Step 2: Deploy V2 Contracts

Make sure anvil is running:

```bash
# Terminal 1
anvil
```

Then deploy:

```bash
# Terminal 2
forge script script/DeployV2.s.sol:DeployV2Script --rpc-url localhost --broadcast
```

**Save the addresses!** You'll need:
- `ORACLE_ADDRESS`
- `MARKET_ADDRESS`
- `USDC_ADDRESS`

### Step 3: Setup Oracle Publisher

```bash
cd /Users/jrob180/Desktop/apps/tilt/oracle-publisher
npm install

# Create .env
echo "RPC_URL=http://localhost:8545" > .env
echo "ORACLE_ADDRESS=<YOUR_ORACLE_ADDRESS>" >> .env
echo "ORACLE_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" >> .env
echo "UPDATE_INTERVAL=60000" >> .env
```

### Step 4: Start Oracle Publisher

```bash
npm start
```

You should see:

```
Oracle Publisher starting...
Oracle address: 0x...
Publisher address: 0x...
Fetching prices from multiple sources...
Yahoo Finance: ₹12.50
Final price: ₹12.50
Publishing price: 12.5 (1250000000)
Transaction confirmed in block 123
```

### Step 5: Mint USDC

```bash
cast send <USDC_ADDRESS> \
  "mint(address,uint256)" \
  0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 \
  10000000000 \
  --rpc-url http://localhost:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

### Step 6: Update Frontend Config

Edit `/apps/web/src/config/deployments.json`:

```json
{
  "1337": {
    "chainName": "localhost",
    "marketName": "Vodafone Idea",
    "marketSymbol": "IDEA.NS",
    "usdc": "YOUR_USDC_ADDRESS",
    "market": "YOUR_MARKET_ADDRESS",
    "oracle": "YOUR_ORACLE_ADDRESS",
    "assetName": "Vodafone Idea",
    "assetSymbol": "IDEA.NS"
  }
}
```

### Step 7: Start Frontend

```bash
cd /Users/jrob180/Desktop/apps/tilt
pnpm dev
```

### Step 8: Test!

1. Open http://localhost:3000
2. You should see **LIVE Vodafone Idea price** (from Yahoo Finance!)
3. Connect wallet
4. Deposit USDC
5. Open LONG/SHORT position
6. **Watch the price update every 60 seconds!** 📈

---

## 🧪 Testing Scenarios

### Scenario 1: Price Goes UP (LONG Profit)

Your oracle publisher will fetch the real price every 60 seconds.

1. Open LONG position with 500 USDC
2. Wait for price update (automatic)
3. If Vodafone Idea goes up, your P&L goes green!

### Scenario 2: Manual Price Override (Testing)

For testing, you can manually set a price:

```bash
cast send <ORACLE_ADDRESS> \
  "updatePrice(int64,uint256)" \
  1400000000 \
  $(date +%s) \
  --rpc-url http://localhost:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

This sets price to ₹14.00 (+12% from ₹12.50)

---

## 🌐 Deploy to Testnet

### Prerequisites:

1. **Arbitrum Sepolia ETH** - Get from https://faucet.quicknode.com/arbitrum/sepolia
2. **Your private key** - Export from MetaMask

### Deploy:

```bash
cd contracts

# Update .env
echo "PRIVATE_KEY=your_real_private_key" > .env
echo "ARBITRUM_SEPOLIA_RPC_URL=https://sepolia-rollup.arbitrum.io/rpc" >> .env

# Deploy
forge script script/DeployV2.s.sol:DeployV2Script \
  --rpc-url arbitrum-sepolia \
  --broadcast \
  --verify
```

### Setup Oracle Publisher for Testnet:

```bash
cd oracle-publisher

# Update .env
echo "RPC_URL=https://sepolia-rollup.arbitrum.io/rpc" > .env
echo "ORACLE_ADDRESS=<DEPLOYED_ADDRESS>" >> .env
echo "ORACLE_PRIVATE_KEY=<YOUR_KEY>" >> .env
echo "UPDATE_INTERVAL=60000" >> .env

# Optional: Add Alpha Vantage for redundancy
echo "ALPHA_VANTAGE_API_KEY=<YOUR_KEY>" >> .env

npm start
```

**Now you have REAL Vodafone Idea prices on testnet!** 🎉

---

## 📊 Key Differences from V1 (Gold)

| Feature | V1 (Gold + MockPyth) | V2 (Vodafone Idea + Our Oracle) |
|---------|---------------------|----------------------------------|
| **Asset** | Gold (XAU/USD) | Vodafone Idea (IDEA.NS) |
| **Oracle** | MockPyth (static) | Our centralized oracle |
| **Price Updates** | Manual cast commands | Automatic every 60s |
| **Data Source** | None (mock) | Yahoo Finance + Alpha Vantage |
| **Testnet** | Not realistic | Real prices! |
| **Safety** | Basic | Circuit breakers, staleness checks |

---

## 🎯 Success Criteria

You've succeeded when:

- ✅ Oracle publisher fetches real Vodafone Idea prices
- ✅ Prices update automatically every 60 seconds
- ✅ Frontend shows live price (not static!)
- ✅ You can open LONG/SHORT positions
- ✅ P&L changes with real market movements
- ✅ All transactions work smoothly

---

## 📝 Important Notes

### Trust Model

Read `/TRUST_MODEL.md` carefully. This oracle is **centralized**:
- ✅ You control price updates
- ✅ Everything is transparent
- ✅ Users know the risks
- ❌ Not decentralized (yet)

### Data Sources

**Free (included):**
- Yahoo Finance - Reliable, used by millions

**Paid (optional):**
- Alpha Vantage - $50/month for commercial use
- Refinitiv/Bloomberg - Enterprise

### Market Hours

Vodafone Idea trades on NSE:
- **Market hours:** 9:15 AM - 3:30 PM IST
- **Outside hours:** Price stays static
- Your oracle should handle this gracefully

### Legal

This is **synthetic exposure** to Vodafone Idea stock:
- Users do NOT own actual shares
- Not regulated as securities
- Testnet only for now
- Add proper disclaimers before mainnet

---

## 🚧 Production Checklist

Before going live:

- [ ] Use secure key management (AWS KMS, not .env)
- [ ] Add multiple redundant publishers
- [ ] Set up monitoring/alerting
- [ ] Add more data sources (paid APIs)
- [ ] Document everything publicly
- [ ] Get legal review
- [ ] Add circuit breakers to market contract
- [ ] Set up automatic restarts
- [ ] Create incident response plan
- [ ] Consider timelock for oracle changes

---

## 📚 Further Reading

- `/TRUST_MODEL.md` - Complete transparency document
- `/oracle-publisher/README.md` - Oracle publisher details
- `/contracts/src/PriceOracle.sol` - Oracle contract code

---

## ✨ You Did It!

You built a **real directional markets platform** for a **real emerging market stock** with:

✅ Live price feeds
✅ Transparent oracle
✅ Safety features
✅ Honest trust model
✅ Working MVP

**This is how you ship. No pretending. Just building.**

Now go test it! 🚀
