"use client";

import { useReadContract, useAccount, useChainId } from "wagmi";
import { getContracts } from "@/lib/contracts";
import { formatUnits } from "viem";

export function useMarketPrice(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);

  const { data, isLoading, refetch } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "getCurrentPrice",
  });

  if (!data) {
    return { price: null, formattedPrice: null, publishTime: null, isLoading, refetch };
  }

  // V2: Returns (int64 price, uint256 timestamp)
  // V1: Returns (int64 price, int32 expo, uint256 timestamp)
  if (contracts.version === "v2") {
    const [price, publishTime] = data as [bigint, bigint];
    
    // V2 price is already scaled by 1e8
    const priceNum = Number(price) / 1e8;
    const formattedPrice = `₹${priceNum.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

    return {
      price: priceNum,
      formattedPrice,
      publishTime: Number(publishTime),
      isLoading,
      refetch,
    };
  } else {
    // V1 with Pyth
    const [price, expo, publishTime] = data as [bigint, number, bigint];
    
    const priceNum = Number(price) / Math.pow(10, Math.abs(expo));
    const formattedPrice = `$${priceNum.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

    return {
      price: priceNum,
      formattedPrice,
      publishTime: Number(publishTime),
      isLoading,
      refetch,
    };
  }
}

// Keep old name for backwards compatibility
export const useGoldPrice = useMarketPrice;

export function useUserBalance(marketId?: string) {
  const { address } = useAccount();
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);

  // Get USDC balance in wallet
  const { data: walletBalance } = useReadContract({
    address: contracts.usdc.address,
    abi: contracts.usdc.abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
  });

  // Get deposited balance in market
  const { data: depositedBalance } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "deposits",
    args: address ? [address] : undefined,
  });

  return {
    walletBalance: walletBalance ? (walletBalance as bigint) : 0n,
    depositedBalance: depositedBalance ? (depositedBalance as bigint) : 0n,
    formattedWalletBalance: walletBalance
      ? formatUnits(walletBalance as bigint, 6)
      : "0",
    formattedDepositedBalance: depositedBalance
      ? formatUnits(depositedBalance as bigint, 6)
      : "0",
  };
}

export function useUserPosition(marketId?: string) {
  const { address } = useAccount();
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);

  const { data: position, refetch } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "positions",
    args: address ? [address] : undefined,
  });

  const { data: unrealizedPnL } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "getUnrealizedPnL",
    args: address ? [address] : undefined,
  });

  if (!position) {
    return { 
      hasPosition: false, 
      size: 0n, 
      direction: 0, 
      entryPrice: 0n,
      unrealizedPnL: 0n,
      refetch 
    };
  }

  // V2: (uint256 size, Direction direction, int64 entryPrice, uint256 timestamp)
  // V1: (uint256 size, Direction direction, int64 entryPrice)
  const posArray = position as any[];
  const [size, direction, entryPrice] = posArray;
  const hasPosition = direction !== 0; // Direction.NONE = 0

  return {
    hasPosition,
    size,
    direction, // 1 = LONG, 2 = SHORT
    entryPrice,
    unrealizedPnL: unrealizedPnL ? (unrealizedPnL as bigint) : 0n,
    formattedSize: formatUnits(size, 6),
    formattedPnL: unrealizedPnL ? formatUnits(unrealizedPnL as bigint, 6) : "0",
    refetch,
  };
}
