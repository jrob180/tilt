import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { arbitrumSepolia } from "wagmi/chains";
import { defineChain } from "viem";

// Define localhost chain with both possible chain IDs
const localhost = defineChain({
  id: 31337,
  name: 'Localhost',
  nativeCurrency: {
    decimals: 18,
    name: 'Ether',
    symbol: 'ETH',
  },
  rpcUrls: {
    default: {
      http: ['http://127.0.0.1:8545'],
    },
  },
});

export const config = getDefaultConfig({
  appName: "tilt",
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "tilt-local-dev",
  chains: [localhost, arbitrumSepolia],
  ssr: true,
});
