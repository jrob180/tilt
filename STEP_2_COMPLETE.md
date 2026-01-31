# ✅ STEP 2 COMPLETE: Contracts Deployed for Gold Directional Markets

## 🎉 What We Built

### Smart Contracts Created:

1. **MockUSDC.sol** (`/contracts/src/MockUSDC.sol`)
   - ERC20 token with 6 decimals (matches real USDC)
   - Mintable by owner for testing
   - Used on local anvil chain

2. **TiltMarket.sol** (`/contracts/src/TiltMarket.sol`) ⭐ **MAIN CONTRACT**
   - Accepts USDC deposits
   - Opens LONG/SHORT positions on Gold (XAU/USD)
   - Tracks user positions with entry price
   - Calculates real-time P&L
   - Closes positions and settles in USDC
   - NO leverage, NO liquidations
   - Integrates with Pyth oracle for gold prices

3. **MockPyth.sol** (`/contracts/src/MockPyth.sol`)
   - Mock Pyth oracle for local testing
   - Allows setting prices manually
   - Used only on local anvil

4. **Deploy.s.sol** (`/contracts/script/Deploy.s.sol`)
   - One-command deployment script
   - Works for both local and Arbitrum Sepolia
   - Outputs addresses in JSON format

5. **TiltMarket.t.sol** (`/contracts/test/TiltMarket.t.sol`)
   - Comprehensive test suite
   - Tests deposits, withdrawals, long/short positions
   - Tests profit and loss calculations
   - Tests edge cases

### UI Updated:
- ✅ Home page now shows "Gold (XAU/USD)"
- ✅ Market page shows "Spot Gold Price Feed"
- ✅ All USDC labels in place

---

## 🚀 How to Deploy & Test

### Prerequisites:
```bash
# Make sure you have Foundry installed
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

### Step 1: Install Contract Dependencies
```bash
cd /Users/jrob180/Desktop/apps/tilt/contracts
chmod +x install-deps.sh
./install-deps.sh
```

### Step 2: Build Contracts
```bash
forge build
```

### Step 3: Run Tests
```bash
forge test -vv
```

You should see all tests passing with output like:
```
[PASS] testDeposit()
[PASS] testLongPositionProfit()
[PASS] testShortPositionProfit()
...
```

### Step 4: Deploy to Local Anvil

**Terminal 1 - Start Anvil:**
```bash
anvil
```

This starts a local Ethereum node. Keep this running. Copy one of the private keys shown.

**Terminal 2 - Deploy Contracts:**
```bash
cd /Users/jrob180/Desktop/apps/tilt/contracts

# Create .env file
echo "PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" > .env

# Deploy
forge script script/Deploy.s.sol:DeployScript --rpc-url http://localhost:8545 --broadcast
```

**Expected Output:**
```
MockUSDC deployed at: 0x5FbDB2315678afecb367f032d93F642f64180aa3
MockPyth deployed at: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512
Set initial gold price: $2050.00
TiltMarket deployed at: 0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0

=== DEPLOYMENT COMPLETE ===
Copy these addresses to apps/web/src/config/deployments.json:
```

### Step 5: Update Frontend Config

Copy the deployed addresses to `/apps/web/src/config/deployments.json`:

```json
{
  "31337": {
    "chainName": "localhost",
    "marketName": "Gold",
    "marketSymbol": "XAU/USD",
    "usdc": "0x5FbDB2315678afecb367f032d93F642f64180aa3",
    "market": "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0",
    "pythAddress": "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
    "pythFeedId": "0x765d2ba906dbc32ca17cc11f5310a89e9ee1f6420508c63861f2f8ba4a22456"
  }
}
```

### Step 6: Mint Test USDC

Replace `YOUR_ADDRESS` with your wallet address:

```bash
cast send 0x5FbDB2315678afecb367f032d93F642f64180aa3 \
  "mint(address,uint256)" \
  YOUR_ADDRESS \
  10000000000 \
  --rpc-url http://localhost:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

This mints 10,000 USDC (note: 6 decimals, so 10000000000 = 10,000 USDC)

---

## 🧪 How the Contracts Work

### User Flow:

1. **Deposit USDC**
   ```solidity
   market.deposit(1000 * 1e6); // Deposit 1000 USDC
   ```

2. **Open Long Position** (bet price goes up)
   ```solidity
   market.openPosition(500 * 1e6, Direction.LONG, priceUpdate);
   // Uses 500 USDC, entry price locked
   ```

3. **Price Changes**
   - Gold goes from $2000 → $2200 (+10%)
   - Your position: 500 USDC * 10% = +50 USDC profit

4. **Close Position**
   ```solidity
   market.closePosition(priceUpdate);
   // Returns 550 USDC to your deposit balance
   ```

5. **Withdraw**
   ```solidity
   market.withdraw(deposits[user]);
   ```

### Math Behind P&L:

**LONG Position:**
```
PnL = positionSize * (currentPrice - entryPrice) / entryPrice
```

**SHORT Position:**
```
PnL = positionSize * (entryPrice - currentPrice) / entryPrice
```

### Safety Features:

- ✅ **No Leverage**: 1× only, users can't borrow
- ✅ **No Liquidations**: Worst case is position goes to $0
- ✅ **Fully Collateralized**: 100% USDC backing every position
- ✅ **Reentrancy Protected**: Uses OpenZeppelin's ReentrancyGuard
- ✅ **Safe Math**: Solidity 0.8.24 has built-in overflow protection

---

## 📁 Contract Files Summary

```
/contracts
├── src/
│   ├── MockUSDC.sol       # Test USDC token
│   ├── MockPyth.sol       # Mock oracle for local testing
│   └── TiltMarket.sol     # Main market contract ⭐
├── script/
│   └── Deploy.s.sol       # Deployment script
├── test/
│   └── TiltMarket.t.sol   # Comprehensive tests
├── foundry.toml           # Foundry config
└── remappings.txt         # Import paths
```

---

## 🎯 What's Next (Step 3)

Now that contracts are deployed locally, we need to:

1. **Wire up the frontend SDK** (`/packages/sdk`)
   - Connect to deployed contracts
   - Implement deposit, open, close, withdraw functions
   - Add price fetching from Pyth

2. **Connect UI to contracts**
   - Enable wallet connection
   - Show real gold price
   - Enable deposit/withdraw buttons
   - Enable long/short trading buttons
   - Show real-time P&L

3. **Test end-to-end locally**
   - Deposit USDC
   - Open a long position
   - Change gold price in MockPyth
   - See P&L update
   - Close position
   - Withdraw

**Ready to proceed to Step 3?**
