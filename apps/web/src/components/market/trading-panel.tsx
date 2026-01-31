"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendingUp, TrendingDown, Wallet } from "lucide-react";
import { useAccount } from "wagmi";
import { useUserBalance, useUserPosition } from "@/hooks/use-market-data";
import { useDeposit, useWithdraw, useOpenPosition } from "@/hooks/use-market-actions";
import { formatUSDC } from "@/lib/utils";

interface TradingPanelProps {
  marketId: string;
}

export function TradingPanel({ marketId }: TradingPanelProps) {
  const [positionAmount, setPositionAmount] = useState("");
  const [fundsAmount, setFundsAmount] = useState("");
  const { isConnected } = useAccount();
  const { walletBalance, depositedBalance } = useUserBalance(marketId);
  const { hasPosition, refetch: refetchPosition } = useUserPosition(marketId);
  const { deposit, isPending: isDepositing, isSuccess: depositSuccess } = useDeposit(marketId);
  const { withdraw, isPending: isWithdrawing, isSuccess: withdrawSuccess } = useWithdraw(marketId);
  const { openPosition, isPending: isOpening, isSuccess: openSuccess } = useOpenPosition(marketId);

  // Clear amount and refetch after successful transactions
  useEffect(() => {
    if (depositSuccess) {
      setFundsAmount("");
    }
  }, [depositSuccess]);

  useEffect(() => {
    if (withdrawSuccess) {
      setFundsAmount("");
    }
  }, [withdrawSuccess]);

  useEffect(() => {
    if (openSuccess) {
      setPositionAmount("");
      refetchPosition();
    }
  }, [openSuccess, refetchPosition]);

  const handleDeposit = () => {
    if (!fundsAmount || parseFloat(fundsAmount) <= 0) return;
    deposit(fundsAmount);
  };

  const handleWithdraw = () => {
    if (!fundsAmount || parseFloat(fundsAmount) <= 0) return;
    withdraw(fundsAmount);
  };

  const handleOpenLong = () => {
    if (!positionAmount || parseFloat(positionAmount) <= 0) return;
    openPosition(positionAmount, true);
  };

  const handleOpenShort = () => {
    if (!positionAmount || parseFloat(positionAmount) <= 0) return;
    openPosition(positionAmount, false);
  };

  if (!isConnected) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Trade</CardTitle>
          <CardDescription>Open long or short positions, deposit or withdraw</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            Connect wallet to start trading
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Trade</CardTitle>
        <CardDescription>Open long or short positions, deposit or withdraw</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="position" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="position">Position</TabsTrigger>
            <TabsTrigger value="funds">Funds</TabsTrigger>
          </TabsList>
          
          <TabsContent value="position" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="position-amount">Amount (USDC)</Label>
              <Input
                id="position-amount"
                type="number"
                placeholder="0.00"
                value={positionAmount}
                onChange={(e) => setPositionAmount(e.target.value)}
                disabled={hasPosition}
              />
              <p className="text-xs text-muted-foreground">
                Enter the USDC amount for your position (1× exposure)
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button 
                className="w-full bg-long hover:bg-long/90" 
                size="lg"
                disabled={hasPosition || isOpening || !positionAmount || parseFloat(positionAmount) <= 0 || depositedBalance === 0n}
                onClick={handleOpenLong}
              >
                <TrendingUp className="mr-2 h-5 w-5" />
                {isOpening ? "Opening..." : "Long"}
              </Button>
              <Button 
                className="w-full bg-short hover:bg-short/90" 
                size="lg"
                disabled={hasPosition || isOpening || !positionAmount || parseFloat(positionAmount) <= 0 || depositedBalance === 0n}
                onClick={handleOpenShort}
              >
                <TrendingDown className="mr-2 h-5 w-5" />
                {isOpening ? "Opening..." : "Short"}
              </Button>
            </div>

            {hasPosition && (
              <div className="text-xs text-center text-muted-foreground pt-2">
                Close your current position to open a new one
              </div>
            )}
            {!hasPosition && depositedBalance === 0n && (
              <div className="text-xs text-center text-muted-foreground pt-2">
                Deposit USDC to start trading
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="funds" className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="funds-amount">Amount (USDC)</Label>
              <Input
                id="funds-amount"
                type="number"
                placeholder="0.00"
                value={fundsAmount}
                onChange={(e) => setFundsAmount(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button 
                variant="default" 
                size="lg" 
                disabled={isDepositing || !fundsAmount || parseFloat(fundsAmount) <= 0}
                onClick={handleDeposit}
              >
                <Wallet className="mr-2 h-4 w-4" />
                {isDepositing ? "Depositing..." : "Deposit"}
              </Button>
              <Button 
                variant="outline" 
                size="lg" 
                disabled={hasPosition || isWithdrawing || !fundsAmount || parseFloat(fundsAmount) <= 0 || depositedBalance === 0n}
                onClick={handleWithdraw}
              >
                {isWithdrawing ? "Withdrawing..." : "Withdraw"}
              </Button>
            </div>

            <div className="p-4 bg-muted/50 rounded-lg space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Wallet Balance</span>
                <span className="font-medium">{formatUSDC(walletBalance)} USDC</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Deposited</span>
                <span className="font-medium">{formatUSDC(depositedBalance)} USDC</span>
              </div>
            </div>

            {hasPosition && (
              <div className="text-xs text-center text-muted-foreground">
                Close your position before withdrawing
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
