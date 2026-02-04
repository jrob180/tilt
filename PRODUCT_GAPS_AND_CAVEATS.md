# Product gaps and caveats (V3 P2P)

Reference for what’s missing and what was implemented. **Implementations in this pass:** oracle/pause UX (#8), error handling + refetch on fail (#7), market-state UX (#3 partial).

---

## Product-critical gaps

### 1) No credible way to get matches (liquidity bootstrapping)

Right now the market only moves when someone calls `matchOrders(firstLongId, firstShortId)`. On localhost you can click “Match”; with real users the market is dead unless “who matches?” is solved.

**Missing:** An auto-matcher / keeper / bot that watches the order book, calls `matchOrders` when both sides exist, pays its own gas and optionally earns a small incentive. Without this, users sit in “waiting for counterparty” and it feels broken.

**Suggested direction:** Separate keeper service (offchain or dedicated bot) or onchain matcher incentive (e.g. small bounty from fees).

---

### 2) No ordering/pricing beyond FIFO + oracle

Matching is “first long + first short” at oracle price. No limit price, slippage, or time-in-force; oracle updates mid-queue can make fills feel arbitrary; FIFO can be gamed.

**Missing:** At least one of: limit price (“only match within X bps of oracle”), time-in-force/expiry, or a clearer matching policy (e.g. best-priced then FIFO). Even if fills stay oracle-anchored, a clear fairness rule is needed.

---

### 3) Market state UX when matching is impossible — *partially addressed*

**Implemented:** Order book summary (“X long, Y short”), imbalance copy (“mostly longs — place a short to get matched faster”), and suggested action (“No long orders yet — place a long to be first on that side.”).

**Still missing:** “Last match: 2m ago” / “No matches in last 3 hours” (would require indexing `OrdersMatched` or a view), and any “suggested action: place a short to earn better entry fee” tied to fee incentives.

---

### 4) Fee economics + incentives

P2P removes the need for a treasury, but fee design still matters: who receives fees (fee recipient is settable — good), what fees fund (operations, oracle, matcher), and how to incentivize matchers.

**Missing:** A concrete fee budget plan. Entry/exit fees may not cover matching gas; if a third party matches, they need a reason (e.g. matcher bounty from fees onchain, or your own offchain matcher service).

---

## Engineering correctness / safety

### 5) Decimals and rounding (USDC 6, oracle 8)

PnL and sizes use different decimals; rounding direction on close/add can introduce silent bugs.

**Missing:** Explicit unit tests for tiny sizes (e.g. 1 USDC), large sizes, extreme prices, and rounding direction; consider a small internal “math library” for consistency. This is a high-impact area for bugs.

---

### 6) “Increase position” is not P2P-consistent — *caveat*

In `TiltMarketV3`, `addToPosition(amount)` lets a user add size to their existing position at current oracle price. **No counterparty is involved:** the contract takes USDC from the user and updates their position. So **increases are effectively “house”-side:** the pool/contract is the other side, not another matched order.

Implications:

- **Opens:** P2P (submit order → match with opposite order).
- **Increases:** Not P2P; user tops up at oracle; no matching.

To keep a strict P2P model, increase would need to either: (a) create a new order and wait for a counterparty add to match, (b) be disallowed unless a matched counterparty add exists, or (c) be treated as “submit another order” and matched later. Current design is (implicitly) “instant add at oracle” for UX, at the cost of P2P consistency on that flow. Partial closes are similar: they settle against the pool, not a specific counterparty.

**Recommendation:** Document this clearly for users and consider either renaming (“Top up at oracle” vs “Increase (P2P)”) or a future change to a matched-add model.

---

### 7) Cancellation, reorg, and race-condition handling — *addressed in UI*

**Implemented:** Friendly error toasts (e.g. “Order not found (may already be matched or cancelled).”, “You can only cancel your own order.”), and refetch of order book + position when submit/cancel/match fails so the UI doesn’t stay stale after a revert.

**Still useful:** Optimistic UI (e.g. grey out the order while cancel tx is pending) and more granular error mapping if new contract errors are added.

---

### 8) Oracle integrity and stale/paused in trading UX — *addressed*

**Implemented:**

- **Market overview:** “Stale” badge when price age > 5 min; “Updated … (Xm ago)”.
- **Trading panel:** Disable Long/Short and Match when market is paused or price is stale; banner explaining “Market is paused” / “Price feed is stale” and that orders cannot be submitted or matched until the market is active and the oracle has updated.

Staleness is derived from `getCurrentPrice()` timestamp (5 min threshold aligned with `PriceOracle.MAX_STALENESS`). Pause state comes from `marketPaused` on the market contract.

---

## Summary

| # | Topic | Status |
|---|--------|--------|
| 1 | Liquidity bootstrapping / matcher | Missing — needs keeper or incentive design |
| 2 | Limit price / TIF / matching policy | Missing — contract + UX |
| 3 | Market state UX | Partial — imbalance + suggested action done; “last match” not |
| 4 | Fee economics + matcher incentive | Missing — product/design |
| 5 | Decimals/rounding tests | Missing — add tests + math consistency |
| 6 | Increase position P2P consistency | Caveat — current design is house-side; document or change |
| 7 | Cancel/reorg/race UX | Addressed — friendly errors + refetch on fail |
| 8 | Oracle stale/paused UX | Addressed — stale badge, pause/stale banner, submit disabled |
