"use client";

import {
  useWriteContract,
  useWaitForTransactionReceipt,
  useChainId,
} from "wagmi";
import { parseUnits } from "viem";
import { getContracts } from "@/lib/contracts";
import { toast } from "@/hooks/use-toast";
import { useEffect } from "react";

/**
 * Admin actions for V3 P2P: pause, limits, fees, fee recipient. Owner only.
 */
export function useAdminActions(marketId: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  useEffect(() => {
    if (isSuccess) {
      toast({ title: "Transaction confirmed", description: "Action completed successfully." });
    }
  }, [isSuccess]);

  useEffect(() => {
    if (error) {
      toast({
        title: "Transaction failed",
        description: error.message,
        variant: "destructive",
      });
    }
  }, [error]);

  const isV3 = contracts.version === "v3";
  const address = contracts.tiltMarket.address;
  const abi = contracts.tiltMarket.abi;

  const pauseMarket = (reason: string) => {
    if (!isV3) return;
    writeContract({
      address,
      abi,
      functionName: "pauseMarket",
      args: [reason],
    });
  };

  const unpauseMarket = () => {
    if (!isV3) return;
    writeContract({
      address,
      abi,
      functionName: "unpauseMarket",
    });
  };

  const updateLimits = (
    maxPositionSizeUsdc: string,
    maxTotalOpenInterestUsdc: string,
    maxNetExposureUsdc: string
  ) => {
    if (!isV3) return;
    const maxPositionSize = parseUnits(maxPositionSizeUsdc, 6);
    const maxTotalOpenInterest = parseUnits(maxTotalOpenInterestUsdc, 6);
    const maxNetExposure = parseUnits(maxNetExposureUsdc, 6);
    writeContract({
      address,
      abi,
      functionName: "updateLimits",
      args: [maxPositionSize, maxTotalOpenInterest, maxNetExposure],
    });
  };

  const updateFees = (entryFeePct: string, exitFeePct: string) => {
    if (!isV3) return;
    // Contract uses basis points (100 = 1%). e.g. "2" -> 200 bps = 2%
    const entryFee = BigInt(Math.round(parseFloat(entryFeePct) * 100));
    const exitFee = BigInt(Math.round(parseFloat(exitFeePct) * 100));
    writeContract({
      address,
      abi,
      functionName: "updateFees",
      args: [entryFee, exitFee],
    });
  };

  const setFeeRecipient = (newFeeRecipient: `0x${string}`) => {
    if (!isV3) return;
    writeContract({
      address,
      abi,
      functionName: "setFeeRecipient",
      args: [newFeeRecipient],
    });
  };

  return {
    pauseMarket,
    unpauseMarket,
    updateLimits,
    updateFees,
    setFeeRecipient,
    isPending: isPending || isConfirming,
    isSuccess,
    hash,
  };
}
