"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TrendingUp, TrendingDown, Info, Loader2, AlertTriangle } from "lucide-react";
import { useAccount, useChainId, useReadContract, useSimulateContract } from "wagmi";
import { useUserBalance, useUserPosition, useOpenOrderIds, useOrderBook, useOrderBookDetails, useMarketPrice, useMarketStatus, useBestBidAsk } from "@/hooks/use-market-data";
import { useSubmitOrder, useCancelOrder, useMatchOrders, useMatchBest } from "@/hooks/use-market-actions";
import { formatUSDC } from "@/lib/utils";
import { getContracts } from "@/lib/contracts";
import { formatUnits } from "viem";

interface TradingPanelProps {
  marketId: string;
}

/** Turn simulation revert into a short, actionable message. */
function submitOrderErrorFriendly(message: string | undefined): { title: string; detail: string } {
  if (!message) return { title: "Order would fail", detail: "Try again or refresh." };
  const m = message.toLowerCase();
  if (m.includes("positionalreadyopen") || m.includes("position already open")) {
    return {
      title: "You already have a position",
      detail: "Close or reduce it in the “Your position” card above (use Sell), then you can place a new order.",
    };
  }
  if (m.includes("insufficient") && (m.includes("allowance") || m.includes("balance"))) {
    return {
      title: "Allowance or balance issue",
      detail: "Approve USDC again, wait for confirmation, then try Long or Short.",
    };
  }
  if (m.includes("marketispaused") || m.includes("market is paused")) {
    return { title: "Market is paused", detail: "Trading is temporarily disabled." };
  }
  if (m.includes("reverted") && m.includes("submitorder")) {
    return {
      title: "You already have a position",
      detail: "Close or reduce it in the “Your position” card above (use Sell), then you can place a new order.",
    };
  }
  if (m.includes("nomatchableorders") || m.includes("no matchable orders")) {
    return { title: "No matchable orders", detail: "Best bid and ask don't overlap yet." };
  }
  if (m.includes("stale") || m.includes("StalePrice")) {
    return { title: "Oracle stale", detail: "Price feed is stale. Wait for an update." };
  }
  if (m.includes("execution reverted") || m.includes("reverted")) {
    return {
      title: "Transaction would fail",
      detail: "Approve USDC first and wait for the approval to confirm. Ensure you have enough USDC in your wallet. Then try Long or Short again.",
    };
  }
  return {
    title: "Order would fail",
    detail: "The contract rejected this order. If you have an open position, close it first. Otherwise approve USDC, wait for confirmation, and try again.",
  };
}

const LIMIT_BPS_CHIPS = [-50, -25, -10, 0, 10, 25, 50];

export function TradingPanel({ marketId }: TradingPanelProps) {
  const [positionAmount, setPositionAmount] = useState("");
  const [limitBps, setLimitBps] = useState<string>("10");
  const [, setTick] = useState(0);
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { walletBalance, allowance, refetchAllowance } = useUserBalance(marketId);
  const { hasPosition, refetch: refetchPosition, isLoading: positionLoading } = useUserPosition(marketId);
  const { isStale, price: oraclePrice } = useMarketPrice(marketId);
  const { marketPaused } = useMarketStatus(marketId);
  const { bestLongBps, bestShortBps, impliedSpreadBps, hasOverlap } = useBestBidAsk(marketId);
  const { approveOnly, submitOrderOnly, isPending: isSubmitting, isSuccess: submitSuccess, successKind, error: submitError } = useSubmitOrder(marketId);
  const { cancelOrder, isPending: isCancelling, error: cancelError } = useCancelOrder(marketId);
  const { orderIds, refetch: refetchOrders } = useOpenOrderIds(marketId);
  const { longOrderIds, shortOrderIds } = useOrderBook(marketId);
  const { longOrders, shortOrders } = useOrderBookDetails(marketId);
  const { matchOrders, isPending: isMatching, isSuccess: matchSuccess, error: matchError } = useMatchOrders(marketId);
  const { matchBest, isPending: isMatchingBest, isSuccess: matchBestSuccess, error: matchBestError } = useMatchBest(marketId);

  // Re-check staleness periodically
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 15000);
    return () => clearInterval(t);
  }, []);

  const tradingDisabled = marketPaused || isStale;

  const amountInWei = positionAmount && parseFloat(positionAmount) > 0 ? BigInt(Math.floor(parseFloat(positionAmount) * 1e6)) : 0n;
  const hasEnoughAllowance = amountInWei > 0n && allowance >= amountInWei;
  const hasEnoughBalance = amountInWei > 0n && walletBalance >= amountInWei;
  const needsApproval = amountInWei > 0n && !hasEnoughAllowance;
  const needsMoreBalance = amountInWei > 0n && !hasEnoughBalance;
  const limitBpsNum = (() => {
    const n = parseInt(limitBps, 10);
    if (Number.isNaN(n) || n < -10000 || n > 10000) return 0;
    return n;
  })();
  const canAttemptSubmit = amountInWei > 0n && hasEnoughAllowance && hasEnoughBalance && !orderIds.length;
  const { data: simLong, error: simLongError } = useSimulateContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "submitOrder",
    args: [amountInWei, 1, limitBpsNum],
    query: { enabled: contracts.version === "v3" && canAttemptSubmit },
  });
  const { data: simShort, error: simShortError } = useSimulateContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "submitOrder",
    args: [amountInWei, 2, limitBpsNum],
    query: { enabled: contracts.version === "v3" && canAttemptSubmit },
  });
  const { data: feeData } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "calculateEntryFee",
    args: [amountInWei],
    query: { enabled: contracts.version === "v3" && amountInWei > 0n },
  });
  const fee = feeData ? formatUnits(feeData as bigint, 6) : "0";
  const feePercent = positionAmount && parseFloat(positionAmount) > 0
    ? ((parseFloat(fee) / parseFloat(positionAmount)) * 100).toFixed(2)
    : "0";

  useEffect(() => {
    if (submitSuccess) {
      refetchAllowance();
      refetchOrders();
      refetchPosition();
      if (successKind === "submit") setPositionAmount("");
    }
  }, [submitSuccess, successKind, refetchOrders, refetchPosition, refetchAllowance]);

  useEffect(() => {
    if (matchSuccess || matchBestSuccess) {
      refetchOrders();
      refetchPosition();
    }
  }, [matchSuccess, matchBestSuccess, refetchOrders, refetchPosition]);

  // Refetch order book and position when a write fails (race / already matched or cancelled)
  useEffect(() => {
    if (submitError || cancelError || matchError || matchBestError) {
      refetchOrders();
      refetchPosition();
    }
  }, [submitError, cancelError, matchError, matchBestError, refetchOrders, refetchPosition]);

  if (!isConnected) {
    return (
      <Card className="rounded-xl sm:rounded-2xl">
        <CardHeader className="px-4 pt-4 sm:px-6 sm:pt-6">
          <CardTitle>Trade</CardTitle>
          <CardDescription>P2P: submit an order, then someone takes the other side</CardDescription>
        </CardHeader>
        <CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
          <div className="text-center py-8 text-muted-foreground text-sm sm:text-base">
            Connect wallet to start trading
          </div>
        </CardContent>
      </Card>
    );
  }

  if (hasPosition && contracts.version === "v3") {
    return null;
  }

  const canMatch = longOrderIds.length > 0 && shortOrderIds.length > 0;

  const simErrorRaw = simLongError?.message || simShortError?.message;
  const simErrorFriendly = submitOrderErrorFriendly(simErrorRaw);
  const longWouldFail = !!simLongError;
  const shortWouldFail = !!simShortError;
  const positionOutOfSync = simErrorRaw && hasEnoughAllowance && !hasPosition && !positionLoading && (longWouldFail || shortWouldFail);

  // Market state UX: imbalance and suggested action
  const imbalanceText =
    longOrderIds.length > 0 && shortOrderIds.length === 0
      ? "Order book: mostly longs. Place a short to get matched faster."
      : shortOrderIds.length > 0 && longOrderIds.length === 0
        ? "Order book: mostly shorts. Place a long to get matched faster."
        : longOrderIds.length > 0 && shortOrderIds.length > 0
          ? "Both sides present. Anyone can match the first long and short."
          : null;
  const suggestedAction =
    longOrderIds.length === 0 && shortOrderIds.length === 0
      ? "Be first: place a long or short; someone else takes the other side."
      : longOrderIds.length === 0
        ? "No long orders yet — place a long to be first on that side."
        : shortOrderIds.length === 0
          ? "No short orders yet — place a short to be first on that side."
          : null;

  return (
    <Card className="border-border/50 rounded-xl sm:rounded-2xl">
      <CardHeader className="px-4 pt-4 sm:px-6 sm:pt-6">
        <CardTitle>Trade</CardTitle>
        <CardDescription>Submit a long or short with a limit premium (bps vs oracle). Execution at overlapping price when matched.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 px-4 pb-4 sm:px-6 sm:pb-6">
        {tradingDisabled && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
            <div>
              {marketPaused && (
                <p className="font-medium text-amber-700 dark:text-amber-300">Market is paused.</p>
              )}
              {isStale && (
                <p className="font-medium text-amber-700 dark:text-amber-300">Price feed is stale.</p>
              )}
              <p className="text-muted-foreground mt-0.5">
                Orders cannot be submitted or matched until the market is active and the oracle has updated.
              </p>
            </div>
          </div>
        )}

        {contracts.version === "v3" && (bestLongBps !== null || bestShortBps !== null) && (
          <div className="p-3 rounded-lg bg-muted/30 text-sm">
            <p className="font-medium text-muted-foreground">
              Best Long: {bestLongBps != null ? `${bestLongBps >= 0 ? "+" : ""}${bestLongBps} bps` : "—"} | Best Short: {bestShortBps != null ? `${bestShortBps >= 0 ? "+" : ""}${bestShortBps} bps` : "—"}
            </p>
            {impliedSpreadBps != null && (
              <p className="text-xs text-muted-foreground mt-0.5">Implied spread: {impliedSpreadBps >= 0 ? "+" : ""}{impliedSpreadBps} bps</p>
            )}
          </div>
        )}

        {orderIds.length > 0 && (
          <div className="p-3 rounded-lg bg-muted/50 text-sm">
            <p className="font-medium text-muted-foreground">Your order waiting for counterparty</p>
            <p className="text-xs text-muted-foreground mt-1">Cancel below to get USDC back, or wait for someone to match.</p>
            <div className="flex flex-wrap gap-2 mt-2">
              {orderIds.map((id) => (
                <Button
                  key={String(id)}
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  disabled={isCancelling}
                  onClick={() => cancelOrder(id)}
                >
                  Cancel order #{String(id)}
                </Button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="position-amount">Amount (USDC)</Label>
          <Input
            id="position-amount"
            type="number"
            placeholder="0.00"
            value={positionAmount}
            onChange={(e) => setPositionAmount(e.target.value)}
          />
          {contracts.version === "v3" && (
            <div className="space-y-1.5">
              <Label htmlFor="limit-bps" className="text-xs">Limit (bps vs oracle)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="limit-bps"
                  type="number"
                  placeholder="+10 long, -10 short"
                  className="w-24"
                  value={limitBps}
                  onChange={(e) => setLimitBps(e.target.value)}
                />
                {LIMIT_BPS_CHIPS.map((bps) => (
                  <Button
                    key={bps}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => setLimitBps(String(bps))}
                  >
                    {bps >= 0 ? `+${bps}` : bps}
                  </Button>
                ))}
              </div>
              {oraclePrice != null && !Number.isNaN(limitBpsNum) && (
                <p className="text-xs text-muted-foreground">
                  Estimated fill price: ${(oraclePrice * (10000 + limitBpsNum) / 10000).toFixed(2)}
                </p>
              )}
            </div>
          )}
          {positionAmount && parseFloat(positionAmount) > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Info className="h-3.5 w-3.5" />
              <span>Fee on match: {parseFloat(fee).toFixed(2)} USDC ({feePercent}%)</span>
            </div>
          )}
        </div>

        {simErrorRaw && hasEnoughAllowance && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0 text-destructive mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-destructive">
                {positionOutOfSync ? "Position data out of sync" : simErrorFriendly.title}
              </p>
              <p className="text-muted-foreground mt-0.5 text-xs">
                {positionOutOfSync
                  ? "The contract says you have a position but it didn’t load here. Click Refetch below, or refresh the page, to see it and close it (Sell) before placing a new order."
                  : simErrorFriendly.detail}
              </p>
              {positionOutOfSync && (
                <div className="flex flex-wrap gap-2 mt-2">
                  <Button variant="outline" size="sm" onClick={() => refetchAllowance()}>
                    Refetch allowance
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => refetchPosition()}>
                    Refetch position
                  </Button>
                  <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => window.location.reload()}>
                    Refresh page
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {needsMoreBalance && (
          <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm">
            <p className="text-destructive font-medium">Insufficient wallet balance.</p>
            <p className="text-muted-foreground mt-0.5">You need {positionAmount || "0"} USDC in your wallet. You have {formatUSDC(walletBalance)} USDC.</p>
          </div>
        )}
        {needsApproval && !needsMoreBalance && (
          <div className="p-3 rounded-lg bg-muted/50 text-sm">
            <p className="text-muted-foreground">Approve USDC once, wait for confirmation, then place your order.</p>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={isSubmitting || !positionAmount || parseFloat(positionAmount) <= 0}
                onClick={() => approveOnly(positionAmount)}
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Approve {positionAmount || "0"} USDC
              </Button>
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => refetchAllowance()}>
                Refetch allowance
              </Button>
            </div>
          </div>
        )}

        {imbalanceText && (
          <p className="text-xs text-muted-foreground">{imbalanceText}</p>
        )}
        {suggestedAction && !imbalanceText && (
          <p className="text-xs text-muted-foreground">{suggestedAction}</p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Button
            className="w-full bg-long hover:bg-long/90 rounded-xl"
            size="lg"
            disabled={tradingDisabled || orderIds.length > 0 || isSubmitting || !positionAmount || parseFloat(positionAmount) <= 0 || needsApproval || needsMoreBalance || longWouldFail}
            onClick={() => submitOrderOnly(positionAmount, true, limitBpsNum)}
          >
            {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <TrendingUp className="mr-2 h-5 w-5" />}
            {isSubmitting ? "Submitting..." : "Long"}
          </Button>
          <Button
            className="w-full bg-short hover:bg-short/90 rounded-xl"
            size="lg"
            disabled={tradingDisabled || orderIds.length > 0 || isSubmitting || !positionAmount || parseFloat(positionAmount) <= 0 || needsApproval || needsMoreBalance || shortWouldFail}
            onClick={() => submitOrderOnly(positionAmount, false, limitBpsNum)}
          >
            {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <TrendingDown className="mr-2 h-5 w-5" />}
            {isSubmitting ? "Submitting..." : "Short"}
          </Button>
        </div>

        <div className="pt-2 border-t space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-muted-foreground">Open orders — take the other side</p>
            {contracts.version === "v3" && hasOverlap && (
              <Button
                variant="default"
                size="sm"
                disabled={tradingDisabled || isMatching || isMatchingBest}
                onClick={() => matchBest()}
              >
                {isMatchingBest ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
                Match best
              </Button>
            )}
          </div>
          {longOrderIds.length > 0 || shortOrderIds.length > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                {(longOrders.length > 0 || longOrderIds.length > 0) && (
                <div className="rounded-lg border border-border/70 p-3 space-y-1.5">
                  <p className="text-xs font-medium text-long">Long ({longOrderIds.length})</p>
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {longOrders.length > 0 ? longOrders.map((o) => (
                      <li key={String(o.orderId)} className="flex justify-between items-center">
                        <span>#{String(o.orderId)} · {o.formattedSize} USDC {contracts.version === "v3" && <span className="text-long">({o.limitPremiumBps >= 0 ? "+" : ""}{o.limitPremiumBps} bps)</span>}</span>
                        {canMatch && shortOrderIds[0] !== undefined && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            disabled={tradingDisabled || isMatching}
                            onClick={() => matchOrders(o.orderId, shortOrderIds[0])}
                          >
                            {isMatching ? "…" : "Match"}
                          </Button>
                        )}
                      </li>
                    )) : longOrderIds.map((id) => (
                      <li key={String(id)}>#{String(id)} — loading…</li>
                    ))}
                  </ul>
                </div>
              )}
              {(shortOrders.length > 0 || shortOrderIds.length > 0) && (
                <div className="rounded-lg border border-border/70 p-3 space-y-1.5">
                  <p className="text-xs font-medium text-short">Short ({shortOrderIds.length})</p>
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {shortOrders.length > 0 ? shortOrders.map((o) => (
                      <li key={String(o.orderId)} className="flex justify-between items-center">
                        <span>#{String(o.orderId)} · {o.formattedSize} USDC {contracts.version === "v3" && <span className="text-short">({o.limitPremiumBps >= 0 ? "+" : ""}{o.limitPremiumBps} bps)</span>}</span>
                        {canMatch && longOrderIds[0] !== undefined && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            disabled={tradingDisabled || isMatching}
                            onClick={() => matchOrders(longOrderIds[0], o.orderId)}
                          >
                            {isMatching ? "…" : "Match"}
                          </Button>
                        )}
                      </li>
                    )) : shortOrderIds.map((id) => (
                      <li key={String(id)}>#{String(id)} — loading…</li>
                    ))}
                  </ul>
                </div>
              )}
              </div>
              {canMatch && (
                <p className="text-xs text-muted-foreground">
                  Matching opens positions for both sides at oracle price. Anyone can call Match.
                </p>
              )}
            </>
          ) : (
            <p className="text-xs text-muted-foreground">No open orders yet. Place a long or short above; others can match or you can match when both sides exist.</p>
          )}
        </div>

        <div className="flex justify-between text-xs text-muted-foreground pt-1">
          <span>Wallet balance</span>
          <span className="font-medium text-foreground">{formatUSDC(walletBalance)} USDC</span>
        </div>
      </CardContent>
    </Card>
  );
}
