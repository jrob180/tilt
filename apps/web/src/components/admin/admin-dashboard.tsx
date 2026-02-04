"use client";

import { useState } from "react";
import { useAccount, useChainId } from "wagmi";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminMarketData } from "@/hooks/use-admin-market-data";
import { useAdminActions } from "@/hooks/use-admin-actions";
import { getMarkets } from "@/lib/contracts";
import {
  Shield,
  TrendingUp,
  Gauge,
  AlertTriangle,
  Wallet,
  Pause,
  Play,
  Settings,
} from "lucide-react";

function formatUsdcShort(value: string) {
  const n = parseFloat(value);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return Number(value).toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export function AdminDashboard({ marketId }: { marketId: string }) {
  const { address } = useAccount();
  const data = useAdminMarketData(marketId);
  const actions = useAdminActions(marketId);

  const [pauseReason, setPauseReason] = useState("");
  const [maxPos, setMaxPos] = useState("");
  const [maxOI, setMaxOI] = useState("");
  const [maxExposure, setMaxExposure] = useState("");
  const [entryFeePct, setEntryFeePct] = useState("");
  const [exitFeePct, setExitFeePct] = useState("");
  const [newFeeRecipientAddr, setNewFeeRecipientAddr] = useState("");

  const isOwner = address && data.owner && address.toLowerCase() === data.owner.toLowerCase();
  const canOwnerActions = isOwner;

  if (!data.isV3) {
    return (
      <Card className="border-amber-500/50">
        <CardContent className="pt-6">
          <p className="text-muted-foreground">
            This market is not a V3 market. Admin dashboard is only available for V3 markets.
          </p>
        </CardContent>
      </Card>
    );
  }

  const netLongExposureNum = Number(data.formatted.netLongExposure ?? "0");
  const exposureNote =
    netLongExposureNum > 0
      ? "Net long (more longs than shorts). P2P: no house exposure."
      : netLongExposureNum < 0
        ? "Net short. P2P: no house exposure."
        : "Exposure balanced.";

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Fee recipient</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-sm font-mono truncate" title={data.feeRecipient}>
              {data.feeRecipient ? `${data.feeRecipient.slice(0, 6)}…${data.feeRecipient.slice(-4)}` : "—"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Interest</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">
              ${formatUsdcShort(data.formatted.totalOpenInterest ?? "0")}
            </div>
            <p className="text-xs text-muted-foreground">
              Net long/short: ${data.formatted.netLongExposure ?? "0"}
            </p>
            <p className="text-xs text-muted-foreground">
              Exposure ratio: {data.exposureRatio.toFixed(1)}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Risk Limits</CardTitle>
            <Gauge className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-sm space-y-1">
              <p>Max position: ${formatUsdcShort(data.formatted.maxPositionSize ?? "0")}</p>
              <p>Max OI: ${formatUsdcShort(data.formatted.maxTotalOpenInterest ?? "0")}</p>
              <p>Max net exposure: ${formatUsdcShort(data.formatted.maxNetExposure ?? "0")}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Exposure</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{exposureNote}</p>
          </CardContent>
        </Card>
      </div>

      {/* Market status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Market status
            {data.marketPaused ? (
              <span className="text-sm font-normal text-amber-600">(Paused)</span>
            ) : (
              <span className="text-sm font-normal text-green-600">(Active)</span>
            )}
          </CardTitle>
          <CardDescription>
            Fees: entry {data.formatted.entryFeeBps ?? "—"} / exit {data.formatted.exitFeeBps ?? "—"}
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Admin actions — gated by role */}
      {!address ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground">Connect your wallet to perform admin actions.</p>
          </CardContent>
        </Card>
      ) : !canOwnerActions ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground">
              Your wallet is not the contract owner. Read-only view only.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Admin actions
            </CardTitle>
            <CardDescription>Owner: pause, limits, fees, fee recipient.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Pause / unpause */}
            {canOwnerActions && (
              <div className="space-y-4 rounded-lg border p-4">
                <h4 className="font-medium flex items-center gap-2">
                  {data.marketPaused ? (
                    <Play className="h-4 w-4" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                  Pause / Unpause
                </h4>
                <div className="flex flex-wrap gap-4 items-end">
                  {data.marketPaused ? (
                    <Button
                      onClick={() => actions.unpauseMarket()}
                      disabled={actions.isPending}
                    >
                      Unpause market
                    </Button>
                  ) : (
                    <>
                      <Input
                        className="max-w-xs"
                        type="text"
                        placeholder="Reason (e.g. circuit breaker)"
                        value={pauseReason}
                        onChange={(e) => setPauseReason(e.target.value)}
                      />
                      <Button
                        variant="destructive"
                        onClick={() => actions.pauseMarket(pauseReason || "Paused by admin")}
                        disabled={actions.isPending}
                      >
                        Pause market
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Owner: update limits */}
            {canOwnerActions && (
              <div className="space-y-4 rounded-lg border p-4">
                <h4 className="font-medium">Update limits (USDC)</h4>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="max-pos">Max position size</Label>
                    <Input
                      id="max-pos"
                      type="text"
                      placeholder={data.formatted.maxPositionSize}
                      value={maxPos}
                      onChange={(e) => setMaxPos(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="max-oi">Max total open interest</Label>
                    <Input
                      id="max-oi"
                      type="text"
                      placeholder={data.formatted.maxTotalOpenInterest}
                      value={maxOI}
                      onChange={(e) => setMaxOI(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="max-exp">Max net exposure</Label>
                    <Input
                      id="max-exp"
                      type="text"
                      placeholder={data.formatted.maxNetExposure}
                      value={maxExposure}
                      onChange={(e) => setMaxExposure(e.target.value)}
                    />
                  </div>
                </div>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (maxPos && maxOI && maxExposure)
                      actions.updateLimits(maxPos, maxOI, maxExposure);
                  }}
                  disabled={actions.isPending}
                >
                  Update limits
                </Button>
              </div>
            )}

            {/* Owner: update fees */}
            {canOwnerActions && (
              <div className="space-y-4 rounded-lg border p-4">
                <h4 className="font-medium">Update fees (%)</h4>
                <div className="flex gap-4 items-end">
                  <div className="space-y-2">
                    <Label htmlFor="entry-fee">Entry fee %</Label>
                    <Input
                      id="entry-fee"
                      type="text"
                      placeholder={data.formatted.entryFeeBps}
                      value={entryFeePct}
                      onChange={(e) => setEntryFeePct(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="exit-fee">Exit fee %</Label>
                    <Input
                      id="exit-fee"
                      type="text"
                      placeholder={data.formatted.exitFeeBps}
                      value={exitFeePct}
                      onChange={(e) => setExitFeePct(e.target.value)}
                    />
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (entryFeePct && exitFeePct) actions.updateFees(entryFeePct, exitFeePct);
                    }}
                    disabled={actions.isPending}
                  >
                    Update fees
                  </Button>
                </div>
              </div>
            )}

            {/* Owner: set fee recipient */}
            {canOwnerActions && (
              <div className="space-y-4 rounded-lg border p-4">
                <h4 className="font-medium">Set fee recipient</h4>
                <div className="flex gap-4 items-end">
                  <Input
                    className="max-w-md font-mono text-sm"
                    type="text"
                    placeholder="0x..."
                    value={newFeeRecipientAddr}
                    onChange={(e) => setNewFeeRecipientAddr(e.target.value)}
                  />
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (newFeeRecipientAddr.startsWith("0x"))
                        actions.setFeeRecipient(newFeeRecipientAddr as `0x${string}`);
                    }}
                    disabled={actions.isPending || !newFeeRecipientAddr.startsWith("0x")}
                  >
                    Set fee recipient
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function AdminDashboardWrapper() {
  const chainId = useChainId();
  let markets: ReturnType<typeof getMarkets> = [];
  try {
    markets = getMarkets(chainId);
  } catch {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground">
            Unsupported network (chain {chainId}). Switch to a deployed network (e.g. localhost).
          </p>
        </CardContent>
      </Card>
    );
  }
  const v3Market = markets.find((m) => (m as { version?: string }).version === "v3");

  if (!v3Market) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground">
            No V3 market on this chain. Switch to a network where a TiltMarketV3 is deployed (e.g.
            localhost).
          </p>
        </CardContent>
      </Card>
    );
  }

  const marketId = (v3Market as { id: string }).id;
  return (
    <>
      <p className="text-sm text-muted-foreground mb-4">
        Managing market: <span className="font-medium text-foreground">{marketId}</span>
      </p>
      <AdminDashboard marketId={marketId} />
    </>
  );
}
