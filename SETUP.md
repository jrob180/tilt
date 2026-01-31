# Setup Instructions

## Step 1: Install Dependencies

Make sure you have:
- Node.js 18+ installed
- pnpm 8+ installed (`npm install -g pnpm`)
- Foundry installed (https://getfoundry.sh/)

## Step 2: Install Node Modules

```bash
cd /Users/jrob180/Desktop/apps/tilt
pnpm install
```

## Step 3: Environment Variables

### For Web App
Create `apps/web/.env.local`:
```
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your_project_id_here
```

Get a free project ID from: https://cloud.walletconnect.com/

### For Contracts
Create `contracts/.env`:
```
ARBITRUM_SEPOLIA_RPC_URL=https://sepolia-rollup.arbitrum.io/rpc
ARBISCAN_API_KEY=your_arbiscan_api_key_here
PRIVATE_KEY=your_private_key_here
```

## Step 4: Install Foundry Dependencies (after contracts are added)

```bash
cd contracts
forge install
```

## Step 5: Start Development

### Terminal 1 - Start Anvil (local chain):
```bash
anvil
```

### Terminal 2 - Deploy Contracts:
```bash
pnpm deploy:local
```

### Terminal 3 - Start Frontend:
```bash
pnpm dev
```

### Open in Browser:
```
http://localhost:3000
```

## What You'll See

- **Home Page (/)**: Single market card with BTC/USD price feed
- **Market Page (/market)**: Full trading interface with position panel and trading controls
- **Beautiful Mobile-First UI**: Clean shadcn/ui components that work perfectly on mobile and desktop
