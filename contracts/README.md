# tilt Contracts

Fully collateralized directional markets contracts.

## Setup

1. Install Foundry: https://getfoundry.sh/

2. Install dependencies:
```bash
forge install
```

3. Copy `.env.example` to `.env` and configure

## Architecture

- **MockUSDC.sol** - Local testnet USDC (6 decimals)
- **TiltRouter.sol** - Main entry point for deposits, trades, withdrawals
- Uses Perennial v2 for market mechanics
- Uses Pyth Network for price feeds

## Testing

```bash
forge test
```

## Deployment

**Local (anvil):**
```bash
# Terminal 1
anvil

# Terminal 2
forge script script/Deploy.s.sol:DeployScript --rpc-url localhost --broadcast
```

**Arbitrum Sepolia:**
```bash
forge script script/Deploy.s.sol:DeployScript --rpc-url arbitrum-sepolia --broadcast --verify
```

## Key Principles

- 1× leverage only (no amplification)
- Fully collateralized (100% USDC backing)
- No liquidations
- Isolated positions
