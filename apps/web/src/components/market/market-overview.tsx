"use client";

import { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { useMarketPrice } from "@/hooks/use-market-data";
import { AnimatedPrice } from "@/components/ui/animated-price";
import { useChainId } from "wagmi";
import { getContracts } from "@/lib/contracts";

interface MarketOverviewProps {
  marketId: string;
}

function formatPriceAge(seconds: number): string {
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
}

export function MarketOverview({ marketId }: MarketOverviewProps) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { price, publishTime, priceAgeSeconds, isStale, isLoading, refetch } = useMarketPrice(marketId);
  const [, setTick] = useState(0);

  // Auto-refresh price and re-check staleness
  useEffect(() => {
    const interval = setInterval(() => {
      refetch();
      setTick((t) => t + 1);
    }, 3000);
    return () => clearInterval(interval);
  }, [refetch]);

  const lastUpdated = publishTime ? new Date(publishTime * 1000).toLocaleTimeString() : "--";
  const ageStr = priceAgeSeconds != null ? formatPriceAge(priceAgeSeconds) : "--";

  return (
    <Card className="border-none shadow-none bg-transparent px-0">
      <CardHeader className="px-0 pb-3 sm:pb-2">
        <div className="flex flex-col gap-4 sm:gap-4 md:flex-row md:items-baseline md:justify-between">
          <div>
            <CardTitle className="text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
              SPY
            </CardTitle>
            <p className="text-xs text-muted-foreground font-normal sm:text-sm">
              S&amp;P 500 ETF · Cash-settled · No leverage
            </p>
          </div>

          <div className="space-y-1 text-left md:text-right">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl md:text-5xl">
                {isLoading ? (
                  "—"
                ) : (
                  <AnimatedPrice value={price} publishTime={publishTime} currency="$" />
                )}
              </div>
              {isStale && (
                <span className="text-xs font-medium px-2 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400">
                  Stale
                </span>
              )}
            </div>
            <div className="text-xs text-muted-foreground font-normal">
              Updated {lastUpdated} ({ageStr})
            </div>
          </div>
        </div>
      </CardHeader>
    </Card>
  );
}
