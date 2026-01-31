# Tilt Oracle Publisher

**Centralized price oracle for Vodafone Idea stock**

## Trust Model (Clearly Stated)

This is a **centralized oracle**. Here's exactly what that means:

### What We Do:
- Fetch Vodafone Idea stock price from multiple sources (Yahoo Finance, etc.)
- Compute median price to handle outliers
- Validate price changes aren't too large (max 10% per update)
- Sign and publish price updates onchain every 60 seconds
- Log everything for audit trail

### Trust Assumptions:
- ✅ We control the price updates
- ✅ We could publish wrong prices (but it's logged onchain)
- ✅ All updates are publicly auditable
- ✅ Contract has emergency pause function

### Why This is OK for MVP:
- Transparent about limitations
- Can be replaced with decentralized oracle later
- Proves product-market fit first
- Standard approach for emerging market assets

---

## Setup

### 1. Install Dependencies

```bash
cd oracle-publisher
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your settings
```

### 3. Deploy Oracle Contract First

```bash
cd ../contracts
forge script script/DeployV2.s.sol --rpc-url localhost --broadcast
```

Copy the oracle address to `.env`

### 4. Run Publisher

```bash
npm start
```

---

## Data Sources

**Primary:** Yahoo Finance (free, reliable)
**Backup:** Alpha Vantage (optional, requires API key)

Stock: `IDEA.NS` (Vodafone Idea on NSE)

---

## Safety Features

1. **Median pricing** - Uses average of multiple sources
2. **Circuit breaker** - Rejects price changes >10%
3. **Staleness check** - Contract rejects updates >5 minutes old
4. **Emergency pause** - Owner can pause oracle
5. **Full logging** - All updates logged to file and console

---

## Monitoring

Logs are written to:
- `oracle-combined.log` - All activity
- `oracle-error.log` - Errors only
- Console - Real-time output

---

## Production Checklist

- [ ] Use secure key management (AWS KMS, etc.)
- [ ] Set up monitoring/alerts
- [ ] Document price sources publicly
- [ ] Add redundant publisher instances
- [ ] Set up automatic restarts
- [ ] Monitor gas prices
- [ ] Add more data sources

---

## Disclaimer

This publishes Vodafone Idea stock prices. Users do NOT own actual stock.
This is synthetic price exposure only.
