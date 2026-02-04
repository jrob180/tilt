"use client";

import { useReadContract, useChainId } from "wagmi";
import { getContracts } from "@/lib/contracts";
import { formatUnits } from "viem";

/**
 * Admin-side market data for P2P V3: exposure, limits, fee recipient.
 */
export function useAdminMarketData(marketId: string) {
  const chainId = useChainId();

  let contracts: ReturnType<typeof getContracts> | null = null;
  try {
    contracts = getContracts(chainId, marketId);
  } catch {
    return {
      isV3: false,
      netLongExposure: 0n,
      totalOpenInterest: 0n,
      exposureRatio: 0,
      maxPositionSize: 0n,
      maxTotalOpenInterest: 0n,
      maxNetExposure: 0n,
      marketPaused: false,
      entryFee: 0n,
      exitFee: 0n,
      owner: undefined,
      feeRecipient: undefined,
      isLoading: false,
      refetch: () => {},
      formatted: {},
    };
  }

  const isV3 = contracts.version === "v3";
  const address = contracts.tiltMarket.address;
  const abi = contracts.tiltMarket.abi;

  const { data: marketState, refetch: refetchState } = useReadContract({
    address,
    abi,
    functionName: "getMarketState",
  });

  const { data: exposureRatio, refetch: refetchRatio } = useReadContract({
    address,
    abi,
    functionName: "getExposureRatio",
  });

  const { data: owner } = useReadContract({
    address,
    abi,
    functionName: "owner",
  });

  const { data: maxPositionSize } = useReadContract({
    address,
    abi,
    functionName: "maxPositionSize",
  });

  const { data: maxTotalOpenInterest } = useReadContract({
    address,
    abi,
    functionName: "maxTotalOpenInterest",
  });

  const { data: maxNetExposure } = useReadContract({
    address,
    abi,
    functionName: "maxNetExposure",
  });

  const { data: marketPaused } = useReadContract({
    address,
    abi,
    functionName: "marketPaused",
  });

  const { data: entryFee } = useReadContract({
    address,
    abi,
    functionName: "entryFee",
  });

  const { data: exitFee } = useReadContract({
    address,
    abi,
    functionName: "exitFee",
  });

  const refetch = () => {
    refetchState();
    refetchRatio();
  };

  if (!isV3) {
    return {
      isV3: false,
      netLongExposure: 0n,
      totalOpenInterest: 0n,
      exposureRatio: 0,
      maxPositionSize: 0n,
      maxTotalOpenInterest: 0n,
      maxNetExposure: 0n,
      marketPaused: false,
      entryFee: 0n,
      exitFee: 0n,
      owner: undefined,
      feeRecipient: undefined,
      isLoading: false,
      refetch,
      formatted: {},
    };
  }

  const [netExposure, openInterest, feeRecipientAddr] =
    marketState != null ? (marketState as [bigint, bigint, string]) : [0n, 0n, undefined];
  const ratio = exposureRatio != null ? Number(exposureRatio as bigint) : 0;

  const formatUsdc = (v: bigint) => formatUnits(v, 6);
  const formatBps = (v: bigint) => `${Number(v) / 100}%`;

  return {
    isV3: true,
    netLongExposure: netExposure,
    totalOpenInterest: openInterest,
    exposureRatio: ratio / 100,
    maxPositionSize: (maxPositionSize as bigint) ?? 0n,
    maxTotalOpenInterest: (maxTotalOpenInterest as bigint) ?? 0n,
    maxNetExposure: (maxNetExposure as bigint) ?? 0n,
    marketPaused: (marketPaused as boolean) ?? false,
    entryFee: (entryFee as bigint) ?? 0n,
    exitFee: (exitFee as bigint) ?? 0n,
    owner: owner as `0x${string}` | undefined,
    feeRecipient: feeRecipientAddr as `0x${string}` | undefined,
    isLoading: marketState === undefined,
    refetch,
    formatted: {
      netLongExposure: formatUsdc(netExposure),
      totalOpenInterest: formatUsdc(openInterest),
      maxPositionSize: formatUsdc((maxPositionSize as bigint) ?? 0n),
      maxTotalOpenInterest: formatUsdc((maxTotalOpenInterest as bigint) ?? 0n),
      maxNetExposure: formatUsdc((maxNetExposure as bigint) ?? 0n),
      entryFeeBps: formatBps((entryFee as bigint) ?? 0n),
      exitFeeBps: formatBps((exitFee as bigint) ?? 0n),
    },
  };
}
