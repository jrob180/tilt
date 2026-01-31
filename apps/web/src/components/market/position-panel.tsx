"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Wallet } from "lucide-react";
import { useAccount } from "wagmi";
import { useUserBalance, useUserPosition } from "@/hooks/use-market-data";
import { useClosePosition } from "@/hooks/use-market-actions";
import { formatUSDC } from "@/lib/utils";
import { useEffect } from "react";

interface PositionPanelProps {
  marketId: string;
}

export function PositionPanel({ marketId }: PositionPanelProps) {
  const { address, isConnected } = useAccount();
  const { depositedBalance } = useUserBalance(marketId);
  const { hasPosition, formattedSize, direction, formattedPnL, unrealizedPnL, refetch } = useUserPosition(marketId);
  const { closePosition, isPending, isSuccess } = useClosePosition(marketId);

  // Refetch position after closing
  useEffect(() => {
    if (isSuccess) {
      refetch();
    }
  }, [isSuccess, refetch]);

  const directionText = direction === 1 ? "LONG" : direction === 2 ? "SHORT" : "None";
  const pnlColor = unrealizedPnL > 0n ? "text-long" : unrealizedPnL < 0n ? "text-short" : "";

  if (!isConnected) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Your Position</CardTitle>
          <CardDescription>Current holdings and P&L</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            Connect wallet to view your position
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your Position</CardTitle>
        <CardDescription>Current holdings and P&L</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Wallet className="h-4 w-4" />
              <span>Deposited Balance</span>
            </div>
            <div className="font-semibold">{formatUSDC(depositedBalance)} USDC</div>
          </div>
          
          <Separator />
          
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Position</span>
              <span className="font-medium">
                {hasPosition ? `${directionText} ${formattedSize} USDC` : "None"}
              </span>
            </div>
            
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Unrealized P&L</span>
              <span className={`font-medium ${pnlColor}`}>
                {hasPosition ? `${formattedPnL} USDC` : "$0.00 USDC"}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-2">
          <Button 
            variant="outline" 
            className="w-full" 
            disabled={!hasPosition || isPending}
            onClick={() => closePosition()}
          >
            {isPending ? "Closing..." : "Close Position"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
