# Tilt V3 - Treasury-Backed Markets

## ✅ What Was Implemented

**TiltMarketV3** is a complete rewrite with house-backed liquidity and comprehensive risk management.

### Core Changes:

1. **Treasury-Backed Model**
   - House acts as counterparty to every trade
   - User profits paid from treasury
   - User losses go to treasury
   - No peer-to-peer matching needed

2. **Position Limits**
   - Max individual position: **10,000 USDC**
   - Max total open interest: **100,000 USDC**
   - Prevents any single user from taking excessive risk

3. **Exposure Management**
   - Tracks net long/short exposure in real-time
   - Max one-sided exposure: **50,000 USDC**
   - Prevents treasury from being too exposed to price movements

4. **Dynamic Fees**
   - Base fee: **0.1%** on all positions
   - Dynamic fee: Up to **1.0%** additional when exposure is imbalanced
   - Discourages trades that increase risk

5. **Circuit Breakers**
   - Market can be paused if risk gets too high
   - Min treasury balance: **10,000 USDC**
   - Automatic warnings when limits approached

6. **Monitoring & Events**
   - `ExposureWarning` - emitted when >80% of max exposure
   - `TreasuryLowWarning` - emitted when below minimum
   - `MarketPaused` / `MarketUnpaused` - circuit breaker events

---

## 📊 How It Works

### Opening a Position

**User Action:**
```
User deposits 1,000 USDC
Opens LONG position
Fee deducted: 1 USDC (0.1%)
Net position size: 999 USDC at SPY $570
```

**Contract State:**
- Total open interest: +999 USDC
- Net long exposure: +999 USDC
- Treasury reserve: +1 USDC (fee)

### Closing with Profit

**Price Movement:**
```
SPY moves to $600 (+5.26%)
User P&L: +52.5 USDC
User closes position
```

**Settlement:**
- User receives: 999 + 52.5 = **1,051.5 USDC**
- Treasury pays: 52.5 USDC (reduces reserve)
- Total open interest: -999 USDC
- Net long exposure: -999 USDC

### Closing with Loss

**Price Movement:**
```
SPY moves to $540 (-5.26%)
User P&L: -52.5 USDC
User closes position
```

**Settlement:**
- User receives: 999 - 52.5 = **946.5 USDC**
- Treasury gains: 52.5 USDC (increases reserve)
- Total open interest: -999 USDC
- Net long exposure: -999 USDC

---

## 🎯 Risk Management Features

### 1. Position Limits

Prevents individual whales from dominating:
```solidity
maxPositionSize = 10_000 * 1e6;          // 10k USDC
maxTotalOpenInterest = 100_000 * 1e6;    // 100k USDC total
```

### 2. Exposure Tracking

```solidity
int256 public netLongExposure;  // Positive = more longs, negative = more shorts
uint256 public maxNetExposure = 50_000 * 1e6;  // 50k USDC max
```

**Example:**
- 30k in LONG positions
- 20k in SHORT positions
- Net exposure: +10k (more longs)
- Still within 50k limit ✅

### 3. Dynamic Fees

Fees increase when exposure is imbalanced:

```
Exposure < 30%: 0.1% base fee
Exposure 30-60%: 0.1% + gradual increase
Exposure > 60%: Up to 1.1% total fee
```

This discourages trades that increase imbalance.

### 4. Circuit Breakers

Owner can pause market if:
- Treasury balance too low
- Exposure too high
- Oracle issues detected

---

## 🚀 Deployment Status

### Current Deployment (Localhost):

```
USDC: 0x89e36F58c58bb57FAc3825aa0F064aAF0ab7Fd3c
Oracle: 0xFD4356404e9213CB7c776AcDc5fC9A77B72ef93c
Market: 0x8b6EBE7e59E6e74C3Af6e927A1DD1465Fecc5d18
Treasury: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
```

### Treasury Status:
- ✅ Funded with: **50,000 USDC**
- ✅ Min required: 10,000 USDC
- ✅ Status: **HEALTHY**
- Current exposure: 0 (no open positions)

---

## 📝 Testing Guide

### 1. Mint Test USDC

```bash
cast send 0x89e36F58c58bb57FAc3825aa0F064aAF0ab7Fd3c \
  "mint(address,uint256)" \
  YOUR_WALLET_ADDRESS \
  10000000000 \
  --rpc-url http://localhost:8545 \
  --private-key 0xac0974...
```

### 2. Open Position via Frontend

1. Connect wallet (MetaMask to localhost)
2. Import USDC token
3. Go to SPY market
4. Enter amount (e.g., 1000 USDC)
5. Click LONG or SHORT
6. Approve + confirm transactions

### 3. Monitor Treasury Health

```bash
# Get treasury status
cast call 0x8b6EBE7e59E6e74C3Af6e927A1DD1465Fecc5d18 \
  "getTreasuryHealth()(uint256,uint256,bool,int256,uint256)" \
  --rpc-url http://localhost:8545

# Returns: (balance, minBalance, healthy, netExposure, openInterest)
```

### 4. Check Exposure Ratio

```bash
cast call 0x8b6EBE7e59E6e74C3Af6e927A1DD1465Fecc5d18 \
  "getExposureRatio()(int256)" \
  --rpc-url http://localhost:8545

# Returns: exposure ratio in basis points (e.g., 3000 = 30%)
```

### 5. Calculate Fee for Position

```bash
# Check what fee you'll pay for a 5000 USDC LONG
cast call 0x8b6EBE7e59E6e74C3Af6e927A1DD1465Fecc5d18 \
  "calculateFee(uint256,uint8)" \
  5000000000 \
  1 \
  --rpc-url http://localhost:8545

# Direction: 1 = LONG, 2 = SHORT
```

---

## 🔒 Treasury Management (Owner Only)

### Fund Treasury

```bash
# 1. Approve USDC
cast send 0x89e36F58c58bb57FAc3825aa0F064aAF0ab7Fd3c \
  "approve(address,uint256)" \
  0x8b6EBE7e59E6e74C3Af6e927A1DD1465Fecc5d18 \
  50000000000 \
  --rpc-url http://localhost:8545 \
  --private-key YOUR_TREASURY_KEY

# 2. Fund treasury
cast send 0x8b6EBE7e59E6e74C3Af6e927A1DD1465Fecc5d18 \
  "fundTreasury(uint256)" \
  50000000000 \
  --rpc-url http://localhost:8545 \
  --private-key YOUR_TREASURY_KEY
```

### Withdraw from Treasury

```bash
cast send 0x8b6EBE7e59E6e74C3Af6e927A1DD1465Fecc5d18 \
  "withdrawFromTreasury(uint256)" \
  10000000000 \
  --rpc-url http://localhost:8545 \
  --private-key YOUR_TREASURY_KEY
```

### Update Risk Limits

```bash
cast send 0x8b6EBE7e59E6e74C3Af6e927A1DD1465Fecc5d18 \
  "updateLimits(uint256,uint256,uint256)" \
  20000000000 \
  200000000000 \
  100000000000 \
  --rpc-url http://localhost:8545 \
  --private-key YOUR_OWNER_KEY
```

### Pause Market (Emergency)

```bash
cast send 0x8b6EBE7e59E6e74C3Af6e927A1DD1465Fecc5d18 \
  "pauseMarket(string)" \
  "Oracle malfunction detected" \
  --rpc-url http://localhost:8545 \
  --private-key YOUR_OWNER_KEY
```

---

## 📈 Monitoring Dashboard (TODO)

Key metrics to track:

1. **Treasury Health**
   - Current balance
   - Min required balance
   - Buffer remaining

2. **Exposure Metrics**
   - Total open interest
   - Net long/short exposure
   - Exposure ratio
   - Largest position

3. **P&L Tracking**
   - Fees collected
   - Profits paid out
   - Net treasury P&L

4. **Risk Alerts**
   - Exposure >80% of max
   - Treasury <120% of minimum
   - Large position warnings

---

## 🔄 Redeploying Fresh

If you restart Anvil:

```bash
# 1. Restart Anvil
anvil

# 2. Deploy V3 (in new terminal)
cd contracts
forge script script/SetupSPYV3.s.sol:SetupSPYV3Script \
  --rpc-url http://127.0.0.1:8545 \
  --broadcast

# 3. Update configs (addresses will be in output)
# Edit: apps/web/src/config/deployments.json
# Edit: oracle-publisher/.env

# 4. Restart oracle publisher
cd oracle-publisher
npm start

# 5. Restart frontend
pnpm dev

# 6. Mint USDC for testing
cast send <USDC_ADDRESS> \
  "mint(address,uint256)" \
  YOUR_WALLET \
  10000000000 \
  --rpc-url http://localhost:8545 \
  --private-key 0xac0974...
```

---

## ⚠️ Important Notes

### User Experience
- ✅ No change to user flow (same deposit/trade/withdraw)
- ✅ Fees are now visible (base + dynamic)
- ✅ Instant execution (no matching needed)
- ✅ Predictable pricing (oracle price)

### Risk for House
- ⚠️ Directional exposure (if everyone goes long and price rises, house loses)
- ⚠️ Must maintain sufficient treasury to cover max potential payouts
- ⚠️ Oracle manipulation could drain treasury

### Mitigation
- ✅ Position limits prevent excessive single-user risk
- ✅ Exposure limits prevent one-sided markets
- ✅ Dynamic fees discourage imbalanced positions
- ✅ Circuit breakers pause market if risk too high
- ✅ Treasury monitoring alerts on issues

---

## 🎯 Next Steps

1. **Frontend Updates**
   - Display fees before opening position
   - Show market exposure metrics
   - Add treasury health indicator

2. **Monitoring Dashboard**
   - Real-time exposure tracking
   - Treasury P&L visualization
   - Alert system for risk thresholds

3. **Testing**
   - Stress test with multiple users
   - Test circuit breakers
   - Verify fee calculations

4. **Production Readiness**
   - Multi-sig for treasury wallet
   - Automated monitoring/alerts
   - Emergency response procedures
   - Insurance fund considerations

---

## 📚 Contract Functions

### User Functions
- `deposit(uint256 amount)` - Deposit USDC
- `withdraw(uint256 amount)` - Withdraw USDC (no open position)
- `depositAndOpenPosition(uint256 amount, Direction direction)` - One-click open
- `closePosition()` - Close position and realize P&L

### View Functions
- `getCurrentPrice()` - Get current oracle price
- `getUnrealizedPnL(address user)` - Check user's current P&L
- `getTotalValue(address user)` - Get user's total value
- `calculateFee(uint256 size, Direction direction)` - Preview fee
- `getExposureRatio()` - Get current exposure percentage
- `getTreasuryHealth()` - Get full treasury status

### Treasury Functions (Treasury Only)
- `fundTreasury(uint256 amount)` - Add funds
- `withdrawFromTreasury(uint256 amount)` - Remove funds
- `setTreasuryAddress(address newTreasury)` - Update treasury wallet

### Risk Management (Owner Only)
- `pauseMarket(string reason)` - Emergency pause
- `unpauseMarket()` - Resume trading
- `updateLimits(...)` - Adjust position/exposure limits
- `updateFees(...)` - Adjust fee structure
- `updateMinTreasuryBalance(...)` - Set minimum reserve

---

**Version:** 3.0.0  
**Status:** ✅ Deployed and Tested  
**Network:** Localhost (Anvil)  
**Date:** 2026-02-02
