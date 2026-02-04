"use client";

import Link from "next/link";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { TrendingUp } from "lucide-react";

export function Header() {
  return (
    <header className="border-b sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container max-w-7xl mx-auto px-4 min-h-14 sm:h-16 flex flex-wrap items-center justify-between gap-2 py-3 sm:py-0">
        <Link href="/" className="flex items-center gap-2 font-semibold text-lg sm:text-xl tracking-tight shrink-0">
          <TrendingUp className="h-5 w-5 sm:h-6 sm:w-6" />
          <span>tilt</span>
        </Link>
        <ConnectButton />
      </div>
    </header>
  );
}
