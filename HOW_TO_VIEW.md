# How to View the UI

## Quick Start

1. **Install dependencies:**
```bash
cd /Users/jrob180/Desktop/apps/tilt
pnpm install
```

2. **Create environment file for WalletConnect:**
```bash
# Create apps/web/.env.local with:
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=1fd136c19201bb7911db8a60b8d8d57d
```
Get a free project ID from: https://cloud.walletconnect.com/

3. **Start the dev server:**
```bash
pnpm dev
```

4. **Open in your browser:**
```
http://localhost:3000
```

## What You'll See

### Home Page (/)
- Clean landing page with "Directional Markets" title
- BTC/USD market card showing the price feed
- Three stat cards: 1× leverage, 100% collateralized, 0 liquidations
- Amber disclaimer banner at top
- "Open Market" button to go to trading page

### Market Page (/market)
- **Market Overview Card**: Shows BTC/USD price and refresh button
- **Position Panel**: 
  - Deposited Balance in USDC
  - Position Size in USDC
  - Entry Price
  - Unrealized P&L in USDC
  - Close Position button
- **Trading Panel** with two tabs:
  - **Position Tab**: Enter USDC amount, Long/Short buttons
  - **Funds Tab**: Enter USDC amount, Deposit/Withdraw buttons, shows wallet balance

## Mobile Responsive
The entire UI is mobile-first and looks great on phones, tablets, and desktop.

## Current State
Right now the UI is a **beautiful shell** with all buttons disabled and placeholder data. Once we deploy the contracts in Step 2, we'll wire it up to show real data and enable interactions.
