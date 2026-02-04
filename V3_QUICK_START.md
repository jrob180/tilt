# V3 Quick Start Guide

## 🎉 What's New

**Tilt V3** is now **house-backed** with comprehensive risk management:

- ✅ Treasury acts as counterparty (no peer-to-peer)
- ✅ Position limits (10k USDC per user, 100k total)
- ✅ Exposure limits (50k USDC max one-sided)
- ✅ Dynamic fees (0.1-1.1% based on exposure)
- ✅ Circuit breakers (auto-pause if risk too high)
- ✅ Real-time monitoring (treasury health, exposure tracking)

## 🚀 Current Status

**✅ DEPLOYED AND READY**

All V3 contracts are deployed to localhost (Anvil):
- Market contract with treasury backing
- 50,000 USDC treasury reserve
- All risk limits configured
- Frontend configs updated
- Oracle publisher configured

## 📋 Next Steps

### 1. Restart Oracle Publisher

```bash
cd oracle-publisher
# Press Ctrl+C if running
npm start
```

You should see:
```
[SPY] Publishing price: $570.00
✅ [SPY] Transaction confirmed
```

### 2. Add USDC to MetaMask

In MetaMask (connected to Localhost):
- Import token: `0x89e36F58c58bb57FAc3825aa0F064aAF0ab7Fd3c`
- Symbol: USDC
- Decimals: 6

### 3. Mint Test USDC

Run this with YOUR wallet address:

```bash
cast send 0x89e36F58c58bb57FAc3825aa0F064aAF0ab7Fd3c \
  "mint(address,uint256)" \
  0x1370DdE357D9ec5e6c8D28C9812Fa09C950c5250 \
  10000000000 \
  --rpc-url http://localhost:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

(Replace the address with yours)

### 4. Test Trading

1. Go to `http://localhost:3000`
2. Connect wallet
3. You should see 10,000 USDC
4. Open a position (try 1,000 USDC LONG)
5. Watch real-time P&L
6. Close position

## 🔍 Monitor Treasury

Check treasury health:

```bash
cast call 0x8b6EBE7e59E6e74C3Af6e927A1DD1465Fecc5d18 \
  "getTreasuryHealth()(uint256,uint256,bool,int256,uint256)" \
  --rpc-url http://localhost:8545
```

Returns:
- Treasury balance
- Min required
- Healthy (true/false)
- Net exposure
- Total open interest

## 📊 Key Differences from V2

### For Users:
- **Fee visible**: ~0.1% fee deducted when opening
- **Same UX**: Deposit → Trade → Close → Withdraw
- **Instant execution**: No waiting for counterparty

### For Treasury:
- **House risk**: Treasury wins when users lose (and vice versa)
- **Position limits**: Max 10k per user prevents whales
- **Exposure caps**: Market can't get too one-sided

## ⚠️ Testing Scenarios

### Scenario 1: User Profit
```
1. Open 1000 USDC LONG at $570
2. Price goes to $600 (+5.26%)
3. Close position
4. User gets: 1000 + 52.6 = 1,052.6 USDC
5. Treasury pays: 52.6 USDC
```

### Scenario 2: User Loss
```
1. Open 1000 USDC SHORT at $570
2. Price goes to $600 (+5.26%)
3. Close position
4. User gets: 1000 - 52.6 = 947.4 USDC
5. Treasury keeps: 52.6 USDC
```

### Scenario 3: Hit Position Limit
```
1. Try to open 15,000 USDC position
2. Transaction reverts: "PositionTooLarge"
3. Max is 10,000 USDC per position
```

### Scenario 4: Hit Exposure Limit
```
1. Multiple users open LONG positions
2. Net exposure reaches 50k USDC
3. Next LONG attempt reverts: "ExposureLimitReached"
4. SHORT positions still allowed (reduces exposure)
```

## 🛠️ Troubleshooting

### Frontend shows "Loading..."
- Oracle might not be running
- Check oracle terminal for errors
- Restart oracle publisher

### "Insufficient Treasury Balance"
- Treasury ran out of USDC
- Need to fund treasury (see V3_TREASURY_GUIDE.md)

### "PositionTooLarge"
- Reduce position size to < 10k USDC

### "ExposureLimitReached"
- Try opposite direction (SHORT if LONGs are full)
- Or wait for other users to close positions

## 📚 Full Documentation

See `V3_TREASURY_GUIDE.md` for:
- Complete technical details
- Treasury management commands
- Monitoring setup
- Risk management strategies

## 🎯 Production Checklist (Future)

- [ ] Deploy to testnet (Arbitrum Sepolia)
- [ ] Multi-sig treasury wallet
- [ ] Monitoring dashboard
- [ ] Automated alerts
- [ ] Insurance fund
- [ ] Audit smart contracts
- [ ] Stress test with multiple users

---

**Status:** ✅ Ready for Local Testing  
**Treasury Balance:** 50,000 USDC  
**Risk Status:** All systems nominal
