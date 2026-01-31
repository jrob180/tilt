"use client";

import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RefreshCw, TrendingUp } from "lucide-react";
import { useMarketPrice } from "@/hooks/use-market-data";
import { useEffect } from "react";
import { useChainId } from "wagmi";
import { getContracts } from "@/lib/contracts";

interface MarketOverviewProps {
  marketId: string;
}

export function MarketOverview({ marketId }: MarketOverviewProps) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { formattedPrice, publishTime, isLoading, refetch } = useMarketPrice(marketId);

  // Auto-refresh every 3 seconds for live updates
  useEffect(() => {
    const interval = setInterval(() => {
      refetch();
    }, 3000);
    return () => clearInterval(interval);
  }, [refetch]);

  const lastUpdated = publishTime
    ? new Date(publishTime * 1000).toLocaleTimeString()
    : "--";

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <CardTitle className="text-2xl">{contracts.marketName} ({contracts.marketSymbol})</CardTitle>
              <p className="text-sm text-muted-foreground">{contracts.marketDescription}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-3xl md:text-4xl font-bold">
                {isLoading ? "Loading..." : formattedPrice || "--"}
              </div>
              <div className="text-xs text-muted-foreground">
                Last updated: {lastUpdated}
              </div>
            </div>
            <Button 
              variant="outline" 
              size="icon" 
              onClick={() => refetch()}
              disabled={isLoading}
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
    </Card>
  );
}
