"use client";

import Link from "next/link";
import { ArrowRight, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Header } from "@/components/header";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { useChainId } from "wagmi";
import { getMarkets } from "@/lib/contracts";

export default function HomePage() {
  const chainId = useChainId();
  const markets = getMarkets(chainId);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <DisclaimerBanner />
      
      <main className="flex-1 container max-w-6xl mx-auto px-4 py-8 md:py-16">
        <div className="text-center mb-12 md:mb-16">
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-4">
            Directional Markets
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            Take fully collateralized long or short positions. No leverage. No liquidations.
          </p>
        </div>

        <div className="grid gap-6 md:gap-8 max-w-4xl mx-auto">
          {markets.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-muted-foreground">No markets available. Please connect to a network with deployed contracts.</p>
            </Card>
          ) : (
            markets.map((market) => (
              <MarketCard key={market.id} market={market} />
            ))
          )}

          )}

          <div className="grid md:grid-cols-3 gap-4 text-center">
            <div className="p-6 rounded-lg bg-muted/50">
              <div className="text-2xl font-bold mb-2">1×</div>
              <div className="text-sm text-muted-foreground">No Leverage</div>
            </div>
            <div className="p-6 rounded-lg bg-muted/50">
              <div className="text-2xl font-bold mb-2">100%</div>
              <div className="text-sm text-muted-foreground">Fully Collateralized</div>
            </div>
            <div className="p-6 rounded-lg bg-muted/50">
              <div className="text-2xl font-bold mb-2">0</div>
              <div className="text-sm text-muted-foreground">Liquidations</div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        <div className="container">
          tilt · testnet only · not financial advice
        </div>
      </footer>
    </div>
  );
}

interface MarketCardProps {
  market: {
    id: string;
    name: string;
    symbol: string;
    description: string;
  };
}

function MarketCard({ market }: MarketCardProps) {
  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <CardTitle className="text-2xl">{market.name} ({market.symbol})</CardTitle>
              <CardDescription>{market.description}</CardDescription>
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm text-muted-foreground">View Market →</div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Link href={`/market/${market.id}`}>
          <Button className="w-full" size="lg">
            Open Market <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
