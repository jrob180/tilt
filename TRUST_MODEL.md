# tilt Trust Model - Vodafone Idea Markets

**Last Updated:** January 2026

## Executive Summary

tilt uses a **centralized price oracle** for Vodafone Idea stock prices. This document clearly states what that means, why we chose this approach, and what safeguards are in place.

---

## What "Centralized Oracle" Means

### We Control the Price Feed

- **Who:** A single authorized address publishes price updates
- **What:** Vodafone Idea stock price from NSE
- **When:** Every 60 seconds during market hours
- **Where:** PriceOracle contract on Arbitrum

### You Should Know:

✅ **We could** publish incorrect prices
✅ **We could** stop publishing (oracle goes stale)
✅ **We could** change the updater address

❌ **We cannot** steal your funds
❌ **We cannot** prevent you from closing positions
❌ **We cannot** hide our actions (everything is onchain)

---

## Why We Chose This Approach

### The Reality of Emerging Market Data

**Pyth, Chainlink, and other decentralized oracles DO NOT support:**
- Indian stock exchanges
- Small/mid-cap emerging market stocks
- Many frontier market assets

**Our options were:**
1. Use centralized oracle (what we chose)
2. Don't build the product
3. Wait years for decentralized infrastructure

### This is How Most DeFi Started

- **Synthetix:** Started with centralized oracle, moved to Chainlink
- **dYdX:** Started with centralized prices, decentralized over time
- **Compound:** Started simple, added complexity as it grew

**We're following the proven path.**

---

## Our Price Sources

### Primary Source
**Yahoo Finance** - `IDEA.NS`
- Free
- Reliable
- Used by millions
- Updates every few seconds

### Backup Source
**Alpha Vantage** (optional)
- Paid API
- Used for redundancy
- Validates Yahoo prices

### Calculation Method
- Fetch from both sources
- Take median (or average if only one succeeds)
- Reject if change >10% from last price
- Log everything

---

## Safety Features

### 1. Circuit Breakers

```solidity
MAX_PRICE_CHANGE_BPS = 1000; // 10%
```

If price changes >10% in one update:
- ✅ Update is rejected
- ✅ Event is logged
- ✅ Manual review required

### 2. Staleness Check

```solidity
MAX_STALENESS = 5 minutes;
```

If price is >5 minutes old:
- ✅ Trading functions revert
- ✅ Users cannot be hurt by stale data

### 3. Emergency Pause

Owner can pause the oracle:
- ✅ Stops new price updates
- ✅ Prevents trading with bad data
- ✅ Positions can still be closed (uses last good price)

### 4. Full Audit Trail

Every price update emits:
```solidity
event PriceUpdated(int64 price, uint256 timestamp, address updater);
```

Anyone can:
- ✅ See all historical prices
- ✅ Verify update frequency
- ✅ Detect manipulation attempts

---

## What We CANNOT Do

Even with control of the oracle, we **cannot:**

### 1. Steal Your Funds
- USDC is in the contract
- Only you can withdraw your deposits
- Only you can close your positions

### 2. Prevent Withdrawals
- If you have no position, you can withdraw
- We cannot block this

### 3. Liquidate You
- No leverage = no liquidations
- Worst case: position goes to $0

### 4. Hide Our Actions
- All updates are onchain
- Blockchain is immutable
- Third parties can verify everything

---

## Risks You Should Understand

### 1. Oracle Manipulation Risk

**What:** We publish wrong price to benefit ourselves

**Mitigation:**
- All updates are public
- Large price changes are blocked
- Reputational cost is enormous
- Legal liability

**Likelihood:** Low (too risky for us)

### 2. Oracle Failure Risk

**What:** Service goes down, prices stop updating

**Mitigation:**
- Multiple redundant publishers (planned)
- Staleness check prevents bad trades
- Emergency pause function

**Likelihood:** Medium (outages happen)

### 3. Regulatory Risk

**What:** We're forced to shut down or censor users

**Mitigation:**
- Users can still close positions
- Funds are non-custodial
- Contract has no admin withdrawal

**Likelihood:** Unknown (depends on jurisdiction)

---

## Our Commitments

### We Will:

1. ✅ **Be transparent** about price sources
2. ✅ **Maintain high uptime** (target: 99%+)
3. ✅ **Publish updates regularly** (every 60s)
4. ✅ **Respond to incidents** (24h response time)
5. ✅ **Keep this document updated**

### We Will NOT:

1. ❌ **Manipulate prices** for personal gain
2. ❌ **Hide our control** over the oracle
3. ❌ **Suddenly change updater** without notice
4. ❌ **Access user funds**

---

## Decentralization Roadmap

### Short Term (Now)
- Centralized oracle
- Single price publisher
- Clear trust assumptions

### Medium Term (6-12 months)
- Add redundant publishers
- Multi-sig control
- Decentralized price aggregation

### Long Term (1-2 years)
- Migrate to decentralized oracle (if/when available)
- Governance over oracle changes
- Minimize trust assumptions

**We'll only decentralize when it improves security, not for ideology.**

---

## Contact & Transparency

### Price Feed Status
- Live updates: [Link to dashboard - TBD]
- Update history: [Link to blockchain explorer - TBD]

### Report Issues
- Security issues: security@tilt.markets (TBD)
- Oracle problems: oracle@tilt.markets (TBD)

### Open Source
- Contracts: [GitHub link]
- Oracle publisher: [GitHub link]
- Frontend: [GitHub link]

---

## Legal Disclaimer

**You are trading synthetic exposure to Vodafone Idea stock price.**

- You do NOT own actual Vodafone Idea shares
- This is NOT regulated as securities trading
- Prices come from public sources but are published by us
- We make no guarantees about price accuracy
- You could lose all deposited funds

**Use at your own risk. This is testnet only for now.**

---

## Questions?

**"Why not wait for Chainlink/Pyth to add IDEA.NS?"**
- Could take years (if ever)
- We want to ship now
- We can migrate later

**"How do I know you won't rug?"**
- You don't
- That's why we're transparent
- That's why funds are non-custodial
- That's why everything is onchain

**"Is this even DeFi?"**
- Depends on your definition
- Smart contracts: Yes
- Permissionless: Yes
- Decentralized: No (oracle)
- Non-custodial: Yes

We're not pretending to be something we're not. This is an honest MVP.

---

**By using tilt, you acknowledge you've read and understood this trust model.**
