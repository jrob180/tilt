"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAccount, useChainId, useReadContract } from "wagmi";
import { useUserPosition, useUserBalance } from "@/hooks/use-market-data";
import { useClosePosition, useAddToPosition } from "@/hooks/use-market-actions";
import { getContracts } from "@/lib/contracts";
import { formatUSDC } from "@/lib/utils";
import { parseUnits, formatUnits } from "viem";
import { TrendingUp, TrendingDown, Info, Minus } from "lucide-react";

type ActionMode = "increase" | "sell" | null;

interface PositionPanelProps {
  marketId: string;
}

export function PositionPanel({ marketId }: PositionPanelProps) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { isConnected } = useAccount();
  const { hasPosition, formattedSize, direction, formattedPnL, unrealizedPnL, pnlPercentStr, isLoading: positionLoading, positionError, refetch } = useUserPosition(marketId);
  const { walletBalance } = useUserBalance(marketId);
  const { closePosition, isPending: isClosing, isSuccess: closeSuccess } = useClosePosition(marketId);
  const { addToPosition, isPending: isAdding, isSuccess: addSuccess } = useAddToPosition(marketId);
  const [mode, setMode] = useState<ActionMode>(null);
  const [closeAmount, setCloseAmount] = useState("");
  const [addAmount, setAddAmount] = useState("");

  const amountInWei = addAmount && parseFloat(addAmount) > 0 ? parseUnits(addAmount, 6) : 0n;
  const { data: feeData } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "calculateEntryFee",
    args: [amountInWei],
    query: { enabled: contracts.version === "v3" && amountInWei > 0n },
  });
  const fee = feeData ? formatUnits(feeData as bigint, 6) : "0";
  const feePercent = addAmount && parseFloat(addAmount) > 0
    ? ((parseFloat(fee) / parseFloat(addAmount)) * 100).toFixed(2)
    : "0";

  useEffect(() => {
    if (closeSuccess) {
      refetch();
      setCloseAmount("");
    }
  }, [closeSuccess, refetch]);

  useEffect(() => {
    if (addSuccess) {
      refetch();
      setAddAmount("");
    }
  }, [addSuccess, refetch]);

  const directionText = direction === 1 ? "LONG" : direction === 2 ? "SHORT" : "None";
  const pnlColor = unrealizedPnL > 0n ? "text-long" : unrealizedPnL < 0n ? "text-short" : "text-muted-foreground";
  const isV3 = contracts.version === "v3";
  const closeAmountNum = closeAmount ? parseFloat(closeAmount) : 0;
  const sizeNum = parseFloat(formattedSize);
  const canClose = isV3 && closeAmountNum > 0;
  const canAdd = isV3 && addAmount && parseFloat(addAmount) > 0;

  const handleClose = () => {
    if (!canClose) return;
    const amountToClose = closeAmountNum >= sizeNum ? formattedSize : closeAmount;
    closePosition(amountToClose);
  };

  const handleAdd = () => {
    if (!canAdd) return;
    addToPosition(addAmount);
  };

  if (!isConnected) {
    return null;
  }

  if (!hasPosition) {
    return (
      <Card className="border-border/50 rounded-xl sm:rounded-2xl">
        <CardHeader className="pb-2 px-4 pt-4 sm:px-6 sm:pt-6">
          <CardTitle className="text-base font-medium text-muted-foreground">
            Your position
          </CardTitle>
          <p className="text-sm text-muted-foreground/80">
            {positionLoading ? "Loading…" : positionError ? "Couldn’t load position" : "No open position"}
          </p>
          {positionError && (
            <Button variant="outline" size="sm" className="mt-2" onClick={() => refetch()}>
              Refetch
            </Button>
          )}
          {!positionLoading && !positionError && (
            <p className="text-xs text-muted-foreground mt-1">Place a long or short order below; someone can take the other side.</p>
          )}
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="border-border/50 rounded-xl sm:rounded-2xl">
      <CardHeader className="pb-4 px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <div className="space-y-1">
            <CardTitle className="text-base font-medium text-muted-foreground">
              Your position
            </CardTitle>
            <p className="text-sm text-muted-foreground/80">
              {directionText === "None"
                ? "No open position"
                : `${directionText} · ${formattedSize} USDC`}
            </p>
          </div>
          {directionText !== "None" && (
            <div className="text-sm sm:text-right">
              <div className={`font-medium ${pnlColor}`}>
                {formattedPnL} USDC {pnlPercentStr ?? ""}
              </div>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5 pt-0 px-4 pb-4 sm:px-6 sm:pb-6">
        {/* Primary actions — stack on xs, row on sm+ */}
        <div className="flex flex-col gap-2 sm:flex-row sm:gap-2">
          <Button
            variant="ghost"
            className={`flex-1 h-11 rounded-lg border border-border/70 bg-background/60 text-foreground text-sm font-medium transition-all duration-200 ease-out hover:bg-background min-h-11 ${
              mode === "increase"
                ? "ring-2 ring-primary/40 bg-background"
                : mode === "sell"
                  ? "opacity-40 pointer-events-none"
                  : ""
            }`}
            onClick={() => setMode("increase")}
          >
            Increase position
          </Button>
          <Button
            variant="ghost"
            className={`flex-1 h-11 rounded-lg bg-primary/80 text-primary-foreground text-sm font-semibold shadow-sm border border-primary/80 transition-all duration-200 ease-out hover:bg-primary min-h-11 ${
              mode === "sell"
                ? "ring-2 ring-primary/40"
                : mode === "increase"
                  ? "opacity-40 pointer-events-none"
                  : ""
            }`}
            onClick={() => setMode("sell")}
          >
            <Minus className="mr-2 h-4 w-4" />
            Sell
          </Button>
        </div>

        {/* Contextual action area */}
        <div className="space-y-4 transition-all duration-200 ease-out">
          {mode === "increase" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Increase position</h3>
                <button
                  type="button"
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  onClick={() => setMode(null)}
                  disabled={isAdding}
                >
                  Cancel
                </button>
              </div>
              <div className="space-y-2">
                <Label htmlFor="add-amount" className="text-xs text-muted-foreground">
                  Amount (USDC)
                </Label>
                <Input
                  id="add-amount"
                  type="number"
                  placeholder="0.00"
                  value={addAmount}
                  onChange={(e) => setAddAmount(e.target.value)}
                  disabled={isAdding}
                  className="rounded-xl h-10"
                />
                {addAmount && parseFloat(addAmount) > 0 && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Info className="h-3.5 w-3.5" />
                    <span>
                      Fee: {parseFloat(fee).toFixed(2)} USDC ({feePercent}%)
                    </span>
                  </div>
                )}
              </div>
              <Button
                variant="outline"
                className="w-full h-11 rounded-xl border-border/80 bg-background text-foreground text-sm font-medium hover:bg-background/80 hover:shadow-sm transition-all disabled:opacity-50 disabled:pointer-events-none"
                disabled={isAdding || !canAdd}
                onClick={handleAdd}
              >
                {direction === 1 ? (
                  <TrendingUp className="mr-2 h-4 w-4" />
                ) : (
                  <TrendingDown className="mr-2 h-4 w-4" />
                )}
                {isAdding ? "Adding..." : "Add to position"}
              </Button>
              <div className="flex justify-between text-xs text-muted-foreground pt-1">
                <span>Wallet balance</span>
                <span className="font-medium text-foreground">
                  {formatUSDC(walletBalance)} USDC
                </span>
              </div>
            </div>
          )}

          {mode === "sell" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Close position</h3>
                <button
                  type="button"
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  onClick={() => setMode(null)}
                  disabled={isClosing}
                >
                  Cancel
                </button>
              </div>
              <div className="space-y-2">
                <Label htmlFor="close-amount" className="text-xs text-muted-foreground">
                  Amount to close (USDC)
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="close-amount"
                    type="number"
                    placeholder="0.00"
                    value={closeAmount}
                    onChange={(e) => setCloseAmount(e.target.value)}
                    disabled={isClosing}
                    className="rounded-xl h-10"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl h-10 px-4 shrink-0 text-xs font-medium"
                    onClick={() => setCloseAmount(formattedSize)}
                    disabled={isClosing}
                  >
                    Max
                  </Button>
                </div>
              </div>
              <Button
                variant="ghost"
                className="w-full h-11 rounded-xl bg-primary/90 text-primary-foreground text-sm font-semibold shadow-sm border border-primary/90 transition-all duration-200 ease-out hover:bg-primary disabled:opacity-50 disabled:pointer-events-none"
                disabled={isClosing || !canClose}
                onClick={handleClose}
              >
                {isClosing ? "Closing..." : closeAmount ? `Close ${closeAmount} USDC` : "Close position"}
              </Button>
              <p className="text-xs text-muted-foreground">
                You will receive USDC at the current price.
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
