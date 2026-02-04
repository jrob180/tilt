"use client";

import { useWriteContract, useWaitForTransactionReceipt, useChainId } from "wagmi";
import { parseUnits } from "viem";
import { getContracts } from "@/lib/contracts";
import { toast } from "@/hooks/use-toast";
import { useEffect, useRef, useState } from "react";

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
        title: "Order submitted",
        description: "Waiting for a counterparty to match.",
      });
    }
  }, [isSuccess]);

  useEffect(() => {
    if (error) {
      toast({
        title: "Failed to submit order",
        description: error.message,
        variant: "destructive",
      });
    }
  }, [error]);

  const openPosition = async (amount: string, isLong: boolean, limitPremiumBps: number = isLong ? 10 : -10) => {
    const amountWei = parseUnits(amount, 6);
    const direction = isLong ? 1 : 2; // 1 = LONG, 2 = SHORT

    if (contracts.version === "v3") {
      writeContract({
        address: contracts.usdc.address,
        abi: contracts.usdc.abi,
        functionName: "approve",
        args: [contracts.tiltMarket.address, amountWei],
      });
      setTimeout(() => {
        writeContract({
          address: contracts.tiltMarket.address,
          abi: contracts.tiltMarket.abi,
          functionName: "submitOrder",
          args: [amountWei, direction, limitPremiumBps],
        });
      }, 2000);
      return;
    }

    writeContract({
      address: contracts.usdc.address,
      abi: contracts.usdc.abi,
      functionName: "approve",
      args: [contracts.tiltMarket.address, amountWei],
    });
    setTimeout(() => {
      writeContract({
        address: contracts.tiltMarket.address,
        abi: contracts.tiltMarket.abi,
        functionName: "depositAndOpenPosition",
        args: [amountWei, direction],
      });
    }, 2000);
  };

  return {
    openPosition,
    isPending: isPending || isConfirming,
    isSuccess,
    hash,
  };
}

export function useSubmitOrder(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });
  const lastActionRef = useRef<"approve" | "submit" | null>(null);
  const [successKind, setSuccessKind] = useState<"approve" | "submit" | null>(null);

  useEffect(() => {
    if (isSuccess && lastActionRef.current) {
      const kind = lastActionRef.current;
      setSuccessKind(kind);
      lastActionRef.current = null;
      if (kind === "approve") {
        toast({ title: "Approval confirmed", description: "You can now place your order (Long or Short)." });
      } else {
        toast({ title: "Order submitted", description: "Waiting for a counterparty." });
      }
    }
  }, [isSuccess]);
  useEffect(() => {
    if (error) {
      lastActionRef.current = null;
      toast({ title: "Transaction failed", description: friendlyError(error.message), variant: "destructive" });
    }
  }, [error]);

  /** Step 1: Approve USDC for the market. User signs; then allowance updates. */
  const approveOnly = (amount: string) => {
    if (contracts.version !== "v3") return;
    setSuccessKind(null);
    lastActionRef.current = "approve";
    const amountWei = parseUnits(amount, 6);
    writeContract({
      address: contracts.usdc.address,
      abi: contracts.usdc.abi,
      functionName: "approve",
      args: [contracts.tiltMarket.address, amountWei],
    });
  };

  /** Step 2: Submit order (long or short) with limit premium in bps vs oracle. Call only after allowance >= amount. */
  const submitOrderOnly = (amount: string, isLong: boolean, limitPremiumBps: number) => {
    if (contracts.version !== "v3") return;
    setSuccessKind(null);
    lastActionRef.current = "submit";
    const amountWei = parseUnits(amount, 6);
    const direction = isLong ? 1 : 2;
    writeContract({
      address: contracts.tiltMarket.address,
      abi: contracts.tiltMarket.abi,
      functionName: "submitOrder",
      args: [amountWei, direction, limitPremiumBps],
    });
  };

  return {
    approveOnly,
    submitOrderOnly,
    isPending: isPending || isConfirming,
    isSuccess,
    successKind,
    hash,
    error,
  };
}

function friendlyError(msg: string | undefined): string {
  if (!msg) return "Transaction failed.";
  const m = msg.toLowerCase();
  if (m.includes("order not found") || m.includes("ordernotfound")) return "Order not found (may already be matched or cancelled).";
  if (m.includes("not order owner") || m.includes("notorderowner")) return "You can only cancel your own order.";
  if (m.includes("invalid order") || m.includes("invalidorder")) return "Order invalid or already matched.";
  if (m.includes("market is paused") || m.includes("marketispaused")) return "Market is paused.";
  if (m.includes("insufficient") || m.includes("allowance")) return "Check USDC allowance and balance.";
  if (m.includes("positionalreadyopen") || m.includes("position already open")) return "You already have a position. Close it in “Your position” (Sell) first, or refresh the page.";
  if (m.includes("execution reverted") || m.includes("reverted")) return "Transaction reverted. You may already have a position (use Refetch or refresh), or need to approve USDC again.";
  if (m.includes("nomatchableorders") || m.includes("no matchable orders")) return "No matchable orders yet. Best bid and ask don't overlap.";
  if (m.includes("stale") || m.includes("StalePrice")) return "Oracle price is stale. Wait for an update.";
  return msg || "Transaction failed.";
}

export function useCancelOrder(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isSuccess) toast({ title: "Order cancelled", description: "USDC returned." });
  }, [isSuccess]);
  useEffect(() => {
    if (error) toast({ title: "Cancel failed", description: friendlyError(error.message), variant: "destructive" });
  }, [error]);

  const cancelOrder = (orderId: bigint) => {
    if (contracts.version !== "v3") return;
    writeContract({
      address: contracts.tiltMarket.address,
      abi: contracts.tiltMarket.abi,
      functionName: "cancelOrder",
      args: [orderId],
    });
  };

  return { cancelOrder, isPending: isPending || isConfirming, isSuccess, hash, error };
}

export function useMatchOrders(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isSuccess) toast({ title: "Orders matched", description: "Positions opened." });
  }, [isSuccess]);
  useEffect(() => {
    if (error) toast({ title: "Match failed", description: friendlyError(error.message), variant: "destructive" });
  }, [error]);

  const matchOrders = (longOrderId: bigint, shortOrderId: bigint) => {
    if (contracts.version !== "v3") return;
    writeContract({
      address: contracts.tiltMarket.address,
      abi: contracts.tiltMarket.abi,
      functionName: "matchOrders",
      args: [longOrderId, shortOrderId],
    });
  };

  return { matchOrders, isPending: isPending || isConfirming, isSuccess, hash, error };
}

export function useMatchBest(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isSuccess) toast({ title: "Orders matched", description: "Best bid and ask matched." });
  }, [isSuccess]);
  useEffect(() => {
    if (error) toast({ title: "Match failed", description: friendlyError(error.message), variant: "destructive" });
  }, [error]);

  const matchBest = () => {
    if (contracts.version !== "v3") return;
    writeContract({
      address: contracts.tiltMarket.address,
      abi: contracts.tiltMarket.abi,
      functionName: "matchBest",
      args: [],
    });
  };

  return { matchBest, isPending: isPending || isConfirming, isSuccess, hash, error };
}

export function useAddToPosition(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isSuccess) {
      toast({
        title: "Position increased!",
        description: "Additional size has been added to your position.",
      });
    }
  }, [isSuccess]);

  useEffect(() => {
    if (error) {
      toast({
        title: "Failed to add to position",
        description: error.message,
        variant: "destructive",
      });
    }
  }, [error]);

  const addToPosition = (amount: string) => {
    if (contracts.version !== "v3") return;
    const amountWei = parseUnits(amount, 6);
    writeContract({
      address: contracts.usdc.address,
      abi: contracts.usdc.abi,
      functionName: "approve",
      args: [contracts.tiltMarket.address, amountWei],
    });
    setTimeout(() => {
      writeContract({
        address: contracts.tiltMarket.address,
        abi: contracts.tiltMarket.abi,
        functionName: "addToPosition",
        args: [amountWei],
      });
    }, 2000);
  };

  return {
    addToPosition,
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

  const closePosition = (amount: string) => {
    if (contracts.version === "v3") {
      const amountWei = parseUnits(amount, 6);
      writeContract({
        address: contracts.tiltMarket.address,
        abi: contracts.tiltMarket.abi,
        functionName: "closePosition",
        args: [amountWei],
      });
    } else if (contracts.version === "v2") {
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
