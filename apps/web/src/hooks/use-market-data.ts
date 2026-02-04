"use client";

import { useReadContract, useReadContracts, useAccount, useChainId } from "wagmi";
import { getContracts } from "@/lib/contracts";
import { formatUnits, type Abi } from "viem";

export function useMarketPrice(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);

  const { data, isLoading, refetch } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "getCurrentPrice",
  });

  if (!data) {
    return { price: null, formattedPrice: null, publishTime: null, priceAgeSeconds: null, isStale: false, isLoading, refetch };
  }

  // V2/V3: Returns (int64 price, uint256 timestamp)
  // V1: Returns (int64 price, int32 expo, uint256 timestamp)
  const STALE_SECONDS = 5 * 60; // 5 min, align with PriceOracle.MAX_STALENESS
  if (contracts.version === "v2" || contracts.version === "v3") {
    const [price, publishTime] = data as [bigint, bigint];
    const publishTimeNum = Number(publishTime);
    const priceAgeSeconds = publishTimeNum > 0 ? Math.max(0, Math.floor(Date.now() / 1000) - publishTimeNum) : null;
    const isStale = priceAgeSeconds !== null && priceAgeSeconds > STALE_SECONDS;

    // V2/V3 price is already scaled by 1e8
    const priceNum = Number(price) / 1e8;

    // Determine currency symbol based on market
    const currency = contracts.marketSymbol.includes('.NS') || contracts.marketSymbol === 'YESBANK' ? '₹' : '$';

    const formattedPrice = `${currency}${priceNum.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

    return {
      price: priceNum,
      formattedPrice,
      publishTime: publishTimeNum,
      priceAgeSeconds,
      isStale,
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

    const publishTimeNum = Number(publishTime);
    const priceAgeSeconds = publishTimeNum > 0 ? Math.max(0, Math.floor(Date.now() / 1000) - publishTimeNum) : null;
    const isStale = priceAgeSeconds !== null && priceAgeSeconds > 5 * 60;
    return {
      price: priceNum,
      formattedPrice,
      publishTime: publishTimeNum,
      priceAgeSeconds,
      isStale,
      isLoading,
      refetch,
    };
  }
}

/** Market status for trading UX: paused, etc. V3 only has marketPaused. */
export function useMarketStatus(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);

  const { data: marketPaused } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "marketPaused",
  });

  return {
    marketPaused: contracts.version === "v3" ? Boolean(marketPaused) : false,
  };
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

  // USDC allowance for the market (for V3 submitOrder)
  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: contracts.usdc.address,
    abi: contracts.usdc.abi,
    functionName: "allowance",
    args: address ? [address, contracts.tiltMarket.address] : undefined,
  });

  return {
    walletBalance: walletBalance ? (walletBalance as bigint) : 0n,
    depositedBalance: depositedBalance ? (depositedBalance as bigint) : 0n,
    allowance: (allowance as bigint) ?? 0n,
    refetchAllowance,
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

  const { data: position, refetch, isLoading: positionLoading, isError: positionError } = useReadContract({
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
      formattedSize: "0",
      formattedPnL: "0",
      pnlPercentStr: null,
      isLoading: positionLoading,
      positionError: !!positionError,
      refetch,
    };
  }

  // V2/V3: (uint256 size, Direction direction, int64 entryPrice, uint256 timestamp, uint256 feePaid)
  // V1: (uint256 size, Direction direction, int64 entryPrice)
  const posArray = position as any[];
  const [size, direction, entryPrice] = posArray;
  const hasPosition = direction !== 0; // Direction.NONE = 0

  // Percentage P&L = (unrealizedPnL / size) * 100; scale by 100 for 2 decimals
  const pnlPercentScaled =
    hasPosition && size > 0n && unrealizedPnL
      ? (BigInt(unrealizedPnL as bigint) * 10000n) / size
      : 0n;
  const pnlPercentStr =
    !hasPosition || size === 0n
      ? null
      : pnlPercentScaled >= 0n
        ? `(+${(Number(pnlPercentScaled) / 100).toFixed(2)}%)`
        : `(${(Number(pnlPercentScaled) / 100).toFixed(2)}%)`;

  return {
    hasPosition,
    size,
    direction, // 1 = LONG, 2 = SHORT
    entryPrice,
    unrealizedPnL: unrealizedPnL ? (unrealizedPnL as bigint) : 0n,
    formattedSize: formatUnits(size, 6),
    formattedPnL: unrealizedPnL ? formatUnits(unrealizedPnL as bigint, 6) : "0",
    pnlPercentStr,
    isLoading: false,
    positionError: false,
    refetch,
  };
}

export interface OpenOrder {
  orderId: bigint;
  direction: 1 | 2;
  remainingAmount: bigint;
  formattedSize: string;
}

export function useOpenOrderIds(marketId?: string) {
  const { address } = useAccount();
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);

  const { data: orderIds, refetch } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "getOrderIdsByUser",
    args: address ? [address] : undefined,
  });

  const ids = (orderIds as bigint[] | undefined) ?? [];
  return {
    orderIds: contracts.version === "v3" ? ids : [],
    refetch,
  };
}

export function useOrderBook(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);

  const { data: longIds } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "getOpenLongOrderIds",
  });
  const { data: shortIds } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "getOpenShortOrderIds",
  });

  const longOrderIds = (longIds as bigint[] | undefined) ?? [];
  const shortOrderIds = (shortIds as bigint[] | undefined) ?? [];

  return {
    longOrderIds: contracts.version === "v3" ? longOrderIds : [],
    shortOrderIds: contracts.version === "v3" ? shortOrderIds : [],
  };
}

export interface BestBidAsk {
  bestLongBps: number | null;
  bestShortBps: number | null;
  impliedSpreadBps: number | null;
  bestLongOrderId: bigint | null;
  bestShortOrderId: bigint | null;
  hasOverlap: boolean;
}

export function useBestBidAsk(marketId?: string): BestBidAsk {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);

  const { data: bestLong } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "getBestLong",
    query: { enabled: contracts.version === "v3" },
  });
  const { data: bestShort } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "getBestShort",
    query: { enabled: contracts.version === "v3" },
  });
  const { data: spreadBps } = useReadContract({
    address: contracts.tiltMarket.address,
    abi: contracts.tiltMarket.abi,
    functionName: "getImpliedSpreadBps",
    query: { enabled: contracts.version === "v3" },
  });

  if (contracts.version !== "v3") {
    return { bestLongBps: null, bestShortBps: null, impliedSpreadBps: null, bestLongOrderId: null, bestShortOrderId: null, hasOverlap: false };
  }
  const [longId = 0n, , longBps] = (bestLong as [bigint, bigint, number] | undefined) ?? [0n, 0n, 0];
  const [shortId = 0n, , shortBps] = (bestShort as [bigint, bigint, number] | undefined) ?? [0n, 0n, 0];
  const spread = spreadBps != null ? Number(spreadBps) : null;
  const hasOverlap = longId !== 0n && shortId !== 0n && shortBps <= longBps;

  return {
    bestLongBps: longId !== 0n ? Number(longBps) : null,
    bestShortBps: shortId !== 0n ? Number(shortBps) : null,
    impliedSpreadBps: spread,
    bestLongOrderId: longId !== 0n ? longId : null,
    bestShortOrderId: shortId !== 0n ? shortId : null,
    hasOverlap,
  };
}

export interface OpenOrderDetail {
  orderId: bigint;
  direction: 1 | 2;
  remainingAmount: bigint;
  limitPremiumBps: number;
  formattedSize: string;
  user?: string;
}

/** Fetch full order details (size, etc.) for open long/short order IDs so we can show "take the other side". */
export function useOrderBookDetails(marketId?: string) {
  const chainId = useChainId();
  const contracts = getContracts(chainId, marketId);
  const { longOrderIds, shortOrderIds } = useOrderBook(marketId);

  const orderIds = [...longOrderIds, ...shortOrderIds];
  const contractsConfig = orderIds.map((id) => ({
    address: contracts.tiltMarket.address as `0x${string}`,
    abi: contracts.tiltMarket.abi as Abi,
    functionName: "orders" as const,
    args: [id] as [bigint],
  }));

  const { data: results } = useReadContracts({
    contracts: contracts.version === "v3" && orderIds.length > 0 ? contractsConfig : [],
  });

  const longOrders: OpenOrderDetail[] = [];
  const shortOrders: OpenOrderDetail[] = [];
  if (contracts.version === "v3" && results) {
    longOrderIds.forEach((id, i) => {
      const r = results[i];
      if (r?.status === "success" && r.result) {
        const [user, , remainingAmount, limitPremiumBps] = r.result as [string, number, bigint, number];
        longOrders.push({
          orderId: id,
          direction: 1,
          remainingAmount,
          limitPremiumBps: Number(limitPremiumBps),
          formattedSize: formatUnits(remainingAmount, 6),
          user,
        });
      }
    });
    shortOrderIds.forEach((id, j) => {
      const r = results[longOrderIds.length + j];
      if (r?.status === "success" && r.result) {
        const [user, , remainingAmount, limitPremiumBps] = r.result as [string, number, bigint, number];
        shortOrders.push({
          orderId: id,
          direction: 2,
          remainingAmount,
          limitPremiumBps: Number(limitPremiumBps),
          formattedSize: formatUnits(remainingAmount, 6),
          user,
        });
      }
    });
  }

  return { longOrders, shortOrderIds, shortOrders, longOrderIds };
}
