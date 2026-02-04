"use client";

import Link from "next/link";
import { ArrowRight, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { useChainId } from "wagmi";
import { getMarkets } from "@/lib/contracts";

export default function HomePage() {
  const chainId = useChainId();
  const markets = getMarkets(chainId);
  const market = markets[0];

  if (!market) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <DisclaimerBanner />
        <main className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">No market available. Please connect to localhost network.</p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <DisclaimerBanner />
      
      <main className="flex-1 container max-w-4xl mx-auto px-4 py-20">
        {/* Hero - Centered */}
        <div className="text-center space-y-5 mb-24">
          <h1 className="text-5xl md:text-6xl font-semibold tracking-tight">
            tilt
          </h1>
          <p className="text-xl md:text-2xl text-foreground/80 max-w-2xl mx-auto leading-relaxed">
            Fully collateralized synthetic exposure.
          </p>
        </div>

        {/* Content - Left Aligned */}
        <div className="space-y-3">
          <div className="space-y-1">
            <p className="text-xs italic text-foreground/40">
              Markets are added deliberately and stay open
            </p>
            <h2 className="text-sm font-medium text-foreground/60 uppercase tracking-wide">
              Live Market
            </h2>
          </div>
          
          {/* Market Module */}
          <div className="group border border-border/50 rounded-2xl p-6 hover:shadow-lg hover:border-border transition-all duration-200 bg-card">
            <div className="flex items-start justify-between gap-6">
              {/* Left: Market Info */}
              <div className="flex-1 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                    <TrendingUp className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-semibold tracking-tight">SPY</h3>
                    <p className="text-sm text-foreground/60 font-normal">S&P 500 ETF</p>
                  </div>
                </div>
                
                <p className="text-sm text-foreground/70 leading-relaxed font-normal">
                  Synthetic exposure to SPY. Buy or sell anytime. Fully collateralized.
                </p>
                
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 text-xs font-normal bg-muted/50 text-foreground/70 rounded-md">No leverage</span>
                  <span className="px-2.5 py-1 text-xs font-normal bg-muted/50 text-foreground/70 rounded-md">No liquidations</span>
                  <span className="px-2.5 py-1 text-xs font-normal bg-muted/50 text-foreground/70 rounded-md">Cash-settled</span>
                </div>
                
                <div className="text-xs text-foreground/40 pt-2 font-normal">
                  Oracle updates every 10s · Testnet
                </div>
              </div>
              
              {/* Right: CTA */}
              <div className="flex items-center">
                <Link href={`/market/${market.id}`}>
                  <Button 
                    variant="ghost"
                    size="default" 
                    className="btn-primary-custom h-12 rounded-xl px-6 bg-primary/40 text-primary font-semibold shadow-sm border-2 border-primary transition-all duration-200 ease-out hover:bg-primary hover:text-primary-foreground hover:border-primary hover:shadow-md hover:-translate-y-[1px] active:translate-y-0 active:shadow-sm active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    Trade
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              </div>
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
