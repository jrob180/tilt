import { Address } from "viem";
import deployments from "@/config/deployments.json";
import TiltMarketAbi from "@/config/abis/TiltMarket.json";
import TiltMarketV2Abi from "@/config/abis/TiltMarketV2.json";
import TiltMarketV3Abi from "@/config/abis/TiltMarketV3.json";
import MockUSDCAbi from "@/config/abis/MockUSDC.json";
import MockPythAbi from "@/config/abis/MockPyth.json";
import PriceOracleAbi from "@/config/abis/PriceOracle.json";

export interface Market {
  id: string;
  name: string;
  symbol: string;
  description: string;
  priceOracle: Address;
  market: Address;
  version?: string;
}

export function getDeployment(chainId: number) {
  const deployment = deployments[chainId as keyof typeof deployments];
  
  if (!deployment) {
    throw new Error(`No deployment found for chain ${chainId}`);
  }

  return deployment;
}

export function getMarkets(chainId: number): Market[] {
  const deployment = getDeployment(chainId);
  return (deployment.markets || []) as Market[];
}

export function getMarket(chainId: number, marketId: string) {
  const markets = getMarkets(chainId);
  const market = markets.find(m => m.id === marketId);
  
  if (!market) {
    throw new Error(`Market ${marketId} not found on chain ${chainId}`);
  }

  return market;
}

export function getContracts(chainId: number, marketId?: string) {
  const deployment = getDeployment(chainId);
  const markets = getMarkets(chainId);

  // Use first market if no marketId specified
  const market = marketId ? getMarket(chainId, marketId) : markets[0];

  if (!market) {
    throw new Error(`No markets deployed on chain ${chainId}`);
  }

  // Determine which ABI to use
  const marketAbi = market.version === "v3" ? TiltMarketV3Abi : TiltMarketV2Abi;
  const version = market.version === "v3" ? "v3" as const : "v2" as const;

  return {
    tiltMarket: {
      address: market.market as Address,
      abi: marketAbi,
    },
    usdc: {
      address: deployment.usdc as Address,
      abi: MockUSDCAbi,
    },
    priceOracle: {
      address: market.priceOracle as Address,
      abi: PriceOracleAbi,
    },
    marketId: market.id,
    marketName: market.name,
    marketSymbol: market.symbol,
    marketDescription: market.description,
    version,
  };
}

export { TiltMarketAbi, TiltMarketV2Abi, TiltMarketV3Abi, MockUSDCAbi, MockPythAbi, PriceOracleAbi };
