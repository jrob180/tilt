# Test tilt Locally - Complete Guide

## ✅ Prerequisites Complete

You should already have:
- ✅ Anvil running (keep it running!)
- ✅ Contracts deployed
- ✅ USDC minted to test account

If not, see STEP_2_COMPLETE.md

---

## 🚀 Start the Frontend

### Terminal 3 - Install & Run Frontend:

```bash
cd /Users/jrob180/Desktop/apps/tilt
pnpm install
```

Then start the dev server:

```bash
pnpm dev
```

Open http://localhost:3000 in your browser!

---

## 🔐 Connect Your Wallet

### Option 1: Import Anvil Test Account (RECOMMENDED)

1. Open MetaMask
2. Click account icon → Import Account
3. Paste this private key:
   ```
   0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
   ```
4. Add Local Network to MetaMask:
   - Network Name: `Localhost 8545`
   - RPC URL: `http://localhost:8545`
   - Chain ID: `31337`
   - Currency Symbol: `ETH`

5. Switch to the Localhost network in MetaMask

6. In the tilt UI, click "Connect Wallet" and select MetaMask

---

## 🧪 Test Flow

### 1. Mint USDC (if you haven't)

In a terminal:

```bash
cast send 0x5FbDB2315678afecb367f032d93F642f64180aa3 \
  "mint(address,uint256)" \
  0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 \
  10000000000 \
  --rpc-url http://localhost:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

### 2. Check the UI

You should see:
- ✅ Gold price: $2,050.00
- ✅ Your wallet balance: 10,000 USDC
- ✅ Deposited: 0.00 USDC

### 3. Deposit USDC

1. Go to `/market` page
2. Click "Funds" tab
3. Enter `1000` (for 1,000 USDC)
4. Click "Deposit"
5. Approve in MetaMask (2 transactions: approve + deposit)
6. Wait for confirmation toast

### 4. Open a LONG Position

1. Click "Position" tab
2. Enter `500` (for 500 USDC)
3. Click "Long"
4. Confirm in MetaMask
5. You should see your position appear in the left panel

### 5. Change Gold Price

Simulate price movement by updating the MockPyth price:

**Gold goes UP to $2,200 (+7.3% profit):**

```bash
cast send 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512 \
  "setPrice(bytes32,int64,int32,uint64)" \
  0x765d2ba906dbc32ca17cc11f5310a89e9ee1f6420508c63861f2f8ba4a224560 \
  220000000000 \
  -8 \
  1000000 \
  --rpc-url http://localhost:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

Click the refresh button or wait 10 seconds. You should see:
- Price updates to $2,200.00
- Unrealized P&L shows profit (~$36.50 USDC)

**Gold goes DOWN to $1,900 (-7.3% loss):**

```bash
cast send 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512 \
  "setPrice(bytes32,int64,int32,uint64)" \
  0x765d2ba906dbc32ca17cc11f5310a89e9ee1f6420508c63861f2f8ba4a224560 \
  190000000000 \
  -8 \
  1000000 \
  --rpc-url http://localhost:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

You should see:
- Price updates to $1,900.00
- Unrealized P&L shows loss (negative, red)

### 6. Close Position

1. Click "Close Position" button in Position Panel
2. Confirm in MetaMask
3. Your position closes and P&L is realized
4. Your deposited balance updates with profit/loss

### 7. Withdraw

1. Go to "Funds" tab
2. Enter amount to withdraw
3. Click "Withdraw"
4. Confirm in MetaMask
5. USDC returns to your wallet

---

## 🧪 Test Scenarios

### Test LONG Position with Profit:
1. Deposit 1000 USDC
2. Open LONG 500 USDC
3. Increase gold price (use cast command above)
4. See green P&L
5. Close position
6. Verify deposited balance increased

### Test SHORT Position with Profit:
1. Deposit 1000 USDC
2. Open SHORT 500 USDC  
3. Decrease gold price
4. See green P&L
5. Close position
6. Verify profit

### Test Safety Features:
- ✅ Can't withdraw with open position
- ✅ Can't open two positions at once
- ✅ Can't lose more than deposited
- ✅ No leverage (1× only)

---

## 🎉 Success Indicators

If everything works, you should be able to:
- ✅ See real-time gold price
- ✅ Connect wallet
- ✅ See USDC balances
- ✅ Deposit USDC
- ✅ Open LONG/SHORT positions
- ✅ See real-time P&L updates
- ✅ Close positions
- ✅ Withdraw USDC
- ✅ See toast notifications for all actions

---

## 🐛 Troubleshooting

**"Insufficient funds"**: Make sure you minted USDC to the right address

**"Network mismatch"**: Make sure MetaMask is on Localhost (Chain ID 31337)

**Transactions failing**: Make sure anvil is still running

**Price not updating**: Click the refresh button or wait 10 seconds for auto-refresh

**Can't connect wallet**: Make sure you added the local network to MetaMask

---

## 📋 Next: Deploy to Testnet

Once local testing works, you can deploy to Arbitrum Sepolia testnet!
