// SDK entry point - will be implemented after contracts are deployed

export interface TiltConfig {
  chainId: number;
  usdcAddress: `0x${string}`;
  marketAddress: `0x${string}`;
  routerAddress: `0x${string}`;
  pythAddress: `0x${string}`;
  pythFeedId: `0x${string}`;
}

export interface UserPosition {
  size: bigint;
  isLong: boolean;
  entryPrice: bigint;
  unrealizedPnL: bigint;
}

export interface UserBalance {
  deposited: bigint;
  available: bigint;
}

// Placeholder exports - will implement after contracts
export class TiltSDK {
  constructor(config: TiltConfig) {
    // TODO: Initialize SDK
  }

  async getPrice(): Promise<bigint> {
    throw new Error("Not implemented");
  }

  async getUserBalance(address: `0x${string}`): Promise<UserBalance> {
    throw new Error("Not implemented");
  }

  async getUserPosition(address: `0x${string}`): Promise<UserPosition | null> {
    throw new Error("Not implemented");
  }
}

export default TiltSDK;
