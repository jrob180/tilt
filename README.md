# tilt

A directional markets platform for fully collateralized long/short positions.

## What is tilt?

tilt lets users take directional exposure to external prices with:
- ✅ Fully collateralized positions (100% USDC deposit)
- ✅ No leverage (1× only)
- ✅ No liquidations
- ✅ Open/close positions anytime
- ✅ Real-time PnL tracking

**Important:** This is synthetic price exposure. You do not own any underlying assets. Testnet only.

## Tech Stack

- **Contracts:** Foundry + Perennial v2 + Pyth Oracle
- **Frontend:** Next.js 14 + TypeScript + shadcn/ui + Tailwind
- **Web3:** wagmi + viem + RainbowKit
- **Monorepo:** pnpm workspaces

## Structure

```
/apps/web         # Next.js frontend
/contracts        # Foundry smart contracts
/packages/sdk     # TypeScript SDK for contract interaction
```

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm 8+
- Foundry (https://getfoundry.sh/)

### Local Development

1. **Install dependencies:**
```bash
pnpm install
```

2. **Start local chain (anvil):**
```bash
anvil
```

3. **Deploy contracts (in another terminal):**
```bash
pnpm deploy:local
```

4. **Start frontend:**
```bash
pnpm dev
```

5. **Open app:**
```
http://localhost:3000
```

### Testnet Deployment

Deploy to Arbitrum Sepolia:
```bash
pnpm deploy:testnet
```

## User Flow

1. Connect wallet (RainbowKit)
2. Acquire test USDC (mint locally or faucet on testnet)
3. Deposit USDC
4. Open LONG or SHORT position
5. Monitor real-time PnL
6. Close position anytime
7. Withdraw USDC

## Safety

- Users can never lose more than deposited
- No leverage = no liquidations
- Fully isolated positions
- All funds returned on position close
