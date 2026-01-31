import { Header } from "@/components/header";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { MarketOverview } from "@/components/market/market-overview";
import { PositionPanel } from "@/components/market/position-panel";
import { TradingPanel } from "@/components/market/trading-panel";

interface MarketPageProps {
  params: {
    marketId: string;
  };
}

export function generateMetadata({ params }: MarketPageProps) {
  return {
    title: `${params.marketId} Market - tilt`,
    description: "Trade directionally with fully collateralized positions",
  };
}

export default function MarketPage({ params }: MarketPageProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <DisclaimerBanner />
      
      <main className="flex-1 container max-w-7xl mx-auto px-4 py-6 md:py-8">
        <div className="space-y-6">
          <MarketOverview marketId={params.marketId} />
          
          <div className="grid lg:grid-cols-2 gap-6">
            <PositionPanel marketId={params.marketId} />
            <TradingPanel marketId={params.marketId} />
          </div>
        </div>
      </main>
    </div>
  );
}
