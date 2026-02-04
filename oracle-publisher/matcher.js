#!/usr/bin/env node
/**
 * Offchain matcher bot for TiltMarketV3.
 * Polls getBestLong / getBestShort; when overlap exists, calls matchBest().
 * Rate-limited to avoid nonce issues and allow state to settle.
 *
 * Usage:
 *   RPC_URL=http://localhost:8545 \
 *   MATCHER_PRIVATE_KEY=0x... \
 *   SPY_MARKET_ADDRESS=0x... \
 *   node matcher.js
 *
 * Optional: POLL_INTERVAL_MS=5000 (default 5000), MIN_INTERVAL_BETWEEN_MATCHES=10000 (default 10s)
 */
import { ethers } from 'ethers';
import dotenv from 'dotenv';

dotenv.config();

const RPC_URL = process.env.RPC_URL || 'http://localhost:8545';
const PRIVATE_KEY = process.env.MATCHER_PRIVATE_KEY || process.env.ORACLE_PRIVATE_KEY;
const MARKET_ADDRESS = process.env.SPY_MARKET_ADDRESS;
const POLL_INTERVAL_MS = parseInt(process.env.POLL_INTERVAL_MS || '5000', 10);
const MIN_INTERVAL_BETWEEN_MATCHES_MS = parseInt(process.env.MIN_INTERVAL_BETWEEN_MATCHES || '10000', 10);

const MARKET_ABI = [
  'function getBestLong() external view returns (uint256 orderId, uint256 remaining, int24 limitPremiumBps)',
  'function getBestShort() external view returns (uint256 orderId, uint256 remaining, int24 limitPremiumBps)',
  'function matchBest() external',
];

async function main() {
  if (!PRIVATE_KEY || !MARKET_ADDRESS) {
    console.error('Set MATCHER_PRIVATE_KEY (or ORACLE_PRIVATE_KEY) and SPY_MARKET_ADDRESS in .env');
    process.exit(1);
  }

  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
  const market = new ethers.Contract(MARKET_ADDRESS, MARKET_ABI, wallet);

  let lastMatchTime = 0;

  async function poll() {
    try {
      const [longId, , longBps] = await market.getBestLong();
      const [shortId, , shortBps] = await market.getBestShort();

      const longBpsNum = Number(longBps);
      const shortBpsNum = Number(shortBps);
      const overlap = longId !== 0n && shortId !== 0n && shortBpsNum <= longBpsNum;

      if (overlap) {
        const now = Date.now();
        if (now - lastMatchTime < MIN_INTERVAL_BETWEEN_MATCHES_MS) {
          console.log(`[matcher] Overlap (long ${longBpsNum} / short ${shortBpsNum} bps) but rate-limited. Next match in ${Math.ceil((MIN_INTERVAL_BETWEEN_MATCHES_MS - (now - lastMatchTime)) / 1000)}s`);
          return;
        }
        console.log(`[matcher] Matching best (long ${longBpsNum} bps, short ${shortBpsNum} bps)...`);
        const tx = await market.matchBest();
        await tx.wait();
        lastMatchTime = Date.now();
        console.log(`[matcher] Matched. Tx: ${tx.hash}`);
      }
    } catch (err) {
      if (err.message?.includes('NoMatchableOrders') || err.message?.includes('no matchable')) {
        // Can happen if another matcher or user matched first
        return;
      }
      console.error('[matcher] Error:', err.message || err);
    }
  }

  console.log(`[matcher] Started. Market: ${MARKET_ADDRESS}. Poll every ${POLL_INTERVAL_MS}ms.`);
  setInterval(poll, POLL_INTERVAL_MS);
  await poll();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
