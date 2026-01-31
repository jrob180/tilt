"use client";

import { AlertCircle } from "lucide-react";

export function DisclaimerBanner() {
  return (
    <div className="bg-amber-500/10 border-b border-amber-500/20">
      <div className="container max-w-7xl mx-auto px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span className="font-medium">
            This is synthetic price exposure. You do not own any stocks. Testnet only.
          </span>
        </div>
      </div>
    </div>
  );
}
