import { Header } from "@/components/header";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { MarketOverview } from "@/components/market/market-overview";
import { PositionPanel } from "@/components/market/position-panel";
import { TradingPanel } from "@/components/market/trading-panel";

export const metadata = {
  title: "Vodafone Idea Market - tilt",
  description: "Trade Vodafone Idea directionally with fully collateralized positions",
};

export default function MarketPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <DisclaimerBanner />
      
      <main className="flex-1 container max-w-7xl mx-auto px-4 py-6 md:py-8">
        <div className="space-y-6">
          <MarketOverview />
          
          <div className="grid lg:grid-cols-2 gap-6">
            <PositionPanel />
            <TradingPanel />
          </div>
        </div>
      </main>
    </div>
  );
}
