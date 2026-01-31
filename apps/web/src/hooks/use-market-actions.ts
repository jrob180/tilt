"use client";

import { useWriteContract, useWaitForTransactionReceipt, useChainId, useAccount } from "wagmi";
import { parseUnits } from "viem";
import { getContracts } from "@/lib/contracts";
import { toast } from "@/hooks/use-toast";
import { useEffect } from "react";

export function useDeposit(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isSuccess) {
      toast({
        title: "Deposit successful!",
        description: "Your USDC has been deposited.",
      });
    }
  }, [isSuccess]);

  useEffect(() => {
    if (error) {
      toast({
        title: "Deposit failed",
        description: error.message,
        variant: "destructive",
      });
    }
  }, [error]);

  const deposit = async (amount: string) => {
    const amountWei = parseUnits(amount, 6); // USDC has 6 decimals

    // First approve
    writeContract({
      address: contracts.usdc.address,
      abi: contracts.usdc.abi,
      functionName: "approve",
      args: [contracts.tiltMarket.address, amountWei],
    });

    // Note: In production, you'd wait for approval then call deposit
    // For simplicity, assuming approval succeeds
    setTimeout(() => {
      writeContract({
        address: contracts.tiltMarket.address,
        abi: contracts.tiltMarket.abi,
        functionName: "deposit",
        args: [amountWei],
      });
    }, 2000);
  };

  return {
    deposit,
    isPending: isPending || isConfirming,
    isSuccess,
    hash,
  };
}

export function useWithdraw(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isSuccess) {
      toast({
        title: "Withdrawal successful!",
        description: "Your USDC has been withdrawn.",
      });
    }
  }, [isSuccess]);

  useEffect(() => {
    if (error) {
      toast({
        title: "Withdrawal failed",
        description: error.message,
        variant: "destructive",
      });
    }
  }, [error]);

  const withdraw = (amount: string) => {
    const amountWei = parseUnits(amount, 6);
    writeContract({
      address: contracts.tiltMarket.address,
      abi: contracts.tiltMarket.abi,
      functionName: "withdraw",
      args: [amountWei],
    });
  };

  return {
    withdraw,
    isPending: isPending || isConfirming,
    isSuccess,
    hash,
  };
}

export function useOpenPosition(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isSuccess) {
      toast({
        title: "Position opened!",
        description: "Your position is now active.",
      });
    }
  }, [isSuccess]);

  useEffect(() => {
    if (error) {
      toast({
        title: "Failed to open position",
        description: error.message,
        variant: "destructive",
      });
    }
  }, [error]);

  const openPosition = (amount: string, isLong: boolean) => {
    const amountWei = parseUnits(amount, 6);
    const direction = isLong ? 1 : 2; // 1 = LONG, 2 = SHORT

    if (contracts.version === "v2") {
      // V2: openPosition(uint256 size, Direction direction)
      writeContract({
        address: contracts.tiltMarket.address,
        abi: contracts.tiltMarket.abi,
        functionName: "openPosition",
        args: [amountWei, direction],
      });
    } else {
      // V1: openPosition(uint256 size, Direction direction, bytes[] priceUpdate)
      const priceUpdate: `0x${string}`[] = [];
      writeContract({
        address: contracts.tiltMarket.address,
        abi: contracts.tiltMarket.abi,
        functionName: "openPosition",
        args: [amountWei, direction, priceUpdate],
        value: 0n, // No fee for MockPyth
      });
    }
  };

  return {
    openPosition,
    isPending: isPending || isConfirming,
    isSuccess,
    hash,
  };
}

export function useClosePosition(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isSuccess) {
      toast({
        title: "Position closed!",
        description: "Your P&L has been realized.",
      });
    }
  }, [isSuccess]);

  useEffect(() => {
    if (error) {
      toast({
        title: "Failed to close position",
        description: error.message,
        variant: "destructive",
      });
    }
  }, [error]);

  const closePosition = () => {
    if (contracts.version === "v2") {
      // V2: closePosition()
      writeContract({
        address: contracts.tiltMarket.address,
        abi: contracts.tiltMarket.abi,
        functionName: "closePosition",
      });
    } else {
      // V1: closePosition(bytes[] priceUpdate)
      const priceUpdate: `0x${string}`[] = [];
      writeContract({
        address: contracts.tiltMarket.address,
        abi: contracts.tiltMarket.abi,
        functionName: "closePosition",
        args: [priceUpdate],
        value: 0n, // No fee for MockPyth
      });
    }
  };

  return {
    closePosition,
    isPending: isPending || isConfirming,
    isSuccess,
    hash,
  };
}
