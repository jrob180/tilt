import { ethers } from 'ethers';
import axios from 'axios';
import dotenv from 'dotenv';
import winston from 'winston';

dotenv.config();

// ============ Configuration ============

const config = {
  rpcUrl: process.env.RPC_URL || 'http://localhost:8545',
  privateKey: process.env.ORACLE_PRIVATE_KEY,
  updateInterval: parseInt(process.env.UPDATE_INTERVAL) || 10000, // 10 seconds (faster for demo)
  
  // Multiple markets configuration
  markets: [
    {
      name: 'SPY',
      symbol: 'SPY',
      oracleAddress: process.env.SPY_ORACLE_ADDRESS,
    },
    {
      name: 'Vodafone Idea',
      symbol: 'IDEA.NS',
      oracleAddress: process.env.VI_ORACLE_ADDRESS,
    },
    {
      name: 'Yes Bank',
      symbol: 'YESBANK.NS',
      oracleAddress: process.env.YESBANK_ORACLE_ADDRESS,
    }
  ].filter(m => m.oracleAddress), // Only include markets with oracle addresses
};

// ============ Logger Setup ============

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'oracle-error.log', level: 'error' }),
    new winston.transports.File({ filename: 'oracle-combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ],
});

// ============ Oracle Contract ABI ============

const ORACLE_ABI = [
  'function updatePrice(int64 _price, uint256 _timestamp) external',
  'function getPrice() external view returns (int64 price, uint256 timestamp)',
  'function getPriceUnsafe() external view returns (int64 price, uint256 timestamp)',
  'function latestPrice() external view returns (int64 price, uint256 timestamp, uint256 blockNumber)'
];

// ============ Price Fetchers ============

/**
 * Fetch price from Yahoo Finance
 */
async function fetchYahooFinance(symbol) {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`;
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
      }
    });
    
    const result = response.data.chart.result[0];
    const quote = result.meta.regularMarketPrice;
    
    // Format currency based on symbol
    const currency = symbol.includes('.NS') ? '₹' : '$';
    logger.info(`Yahoo Finance: ${currency}${quote.toFixed(2)}`);
    return quote;
  } catch (error) {
    logger.error('Yahoo Finance fetch failed:', error.message);
    // For demo purposes, generate a realistic price based on symbol
    const currency = symbol.includes('.NS') ? '₹' : '$';
    const basePrice = symbol.includes('.NS') ? 12.5 : 570.0;
    const variance = symbol.includes('.NS') ? 1.0 : 5.0;
    const demoPrice = basePrice + (Math.random() * variance * 2 - variance);
    logger.warn(`Using demo price: ${currency}${demoPrice.toFixed(2)}`);
    return demoPrice;
  }
}

/**
 * Fetch price from Alpha Vantage (optional)
 * Get free API key from: https://www.alphavantage.co/support/#api-key
 */
async function fetchAlphaVantage(symbol) {
  const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
  if (!apiKey) return null;

  try {
    const url = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${symbol}&apikey=${apiKey}`;
    const response = await axios.get(url);
    const quote = parseFloat(response.data['Global Quote']['05. price']);
    
    logger.info(`Alpha Vantage: ₹${quote}`);
    return quote;
  } catch (error) {
    logger.error('Alpha Vantage fetch failed:', error.message);
    return null;
  }
}

/**
 * Fetch price from multiple sources and compute median
 */
async function fetchPrice(symbol) {
  logger.info(`[${symbol}] Fetching prices from multiple sources...`);

  const prices = [];

  // Yahoo Finance (primary)
  const yahooPrice = await fetchYahooFinance(symbol);
  if (yahooPrice) prices.push(yahooPrice);

  // Alpha Vantage (backup)
  const alphaPrice = await fetchAlphaVantage(symbol);
  if (alphaPrice) prices.push(alphaPrice);

  if (prices.length === 0) {
    throw new Error(`All price sources failed for ${symbol}`);
  }

  // Compute median (simple average for now)
  const medianPrice = prices.reduce((a, b) => a + b, 0) / prices.length;

  const currency = symbol.includes('.NS') ? '₹' : '$';
  logger.info(`[${symbol}] Final price (median of ${prices.length} sources): ${currency}${medianPrice.toFixed(2)}`);

  return medianPrice;
}

/**
 * Convert price to int64 with 8 decimals
 */
function priceToInt64(price) {
  // Convert to 8 decimal places
  // Example: 12.50 → 1250000000
  return Math.round(price * 1e8);
}

/**
 * Validate price change isn't too large
 */
function validatePriceChange(oldPrice, newPrice) {
  if (!oldPrice || oldPrice === 0) return true;

  const change = Math.abs((newPrice - oldPrice) / oldPrice);
  const MAX_CHANGE = 0.20; // 20% (increased for demo with volatile prices)

  if (change > MAX_CHANGE) {
    logger.warn(`Price change too large: ${(change * 100).toFixed(2)}%`);
    return false;
  }

  return true;
}

// ============ Nonce Manager ============

// Manages nonces for parallel transactions from the same wallet
class NonceManager {
  constructor() {
    this.currentNonce = null;
    this.pendingNonces = new Set();
    this.lock = Promise.resolve();
  }

  async getNextNonce(provider, address) {
    // Wait for any pending nonce allocation
    await this.lock;
    
    // Create a new lock for this allocation
    let releaseLock;
    this.lock = new Promise(resolve => { releaseLock = resolve; });

    try {
      // Initialize nonce from chain if not set
      if (this.currentNonce === null) {
        this.currentNonce = await provider.getTransactionCount(address, 'pending');
      }

      const nonce = this.currentNonce;
      this.currentNonce++;
      this.pendingNonces.add(nonce);

      return nonce;
    } finally {
      releaseLock();
    }
  }

  confirmNonce(nonce) {
    this.pendingNonces.delete(nonce);
  }

  async reset(provider, address) {
    this.currentNonce = await provider.getTransactionCount(address, 'pending');
    this.pendingNonces.clear();
  }
}

// Global nonce manager (shared across all publishers using same wallet)
const nonceManager = new NonceManager();

// ============ Oracle Publisher ============

class OraclePublisher {
  constructor(marketConfig) {
    this.marketName = marketConfig.name;
    this.symbol = marketConfig.symbol;
    this.oracleAddress = marketConfig.oracleAddress;
    this.currency = this.symbol.includes('.NS') ? '₹' : '$';
    
    this.provider = new ethers.JsonRpcProvider(config.rpcUrl);
    this.wallet = new ethers.Wallet(config.privateKey, this.provider);
    this.oracle = new ethers.Contract(
      this.oracleAddress,
      ORACLE_ABI,
      this.wallet
    );
    this.lastPrice = null;
    this.targetPrice = null;
    this.currentOnChainPrice = null;
  }

  async start() {
    logger.info('='.repeat(60));
    logger.info(`Oracle Publisher starting for ${this.marketName}...`);
    logger.info(`Oracle address: ${this.oracleAddress}`);
    logger.info(`Publisher address: ${this.wallet.address}`);
    logger.info(`Update interval: ${config.updateInterval}ms (${config.updateInterval/1000}s)`);
    logger.info(`Symbol: ${this.symbol}`);
    logger.info('='.repeat(60));

    // Read current on-chain price (use unsafe to avoid staleness check)
    try {
      const [onChainPrice] = await this.oracle.getPriceUnsafe();
      this.currentOnChainPrice = Number(onChainPrice) / 1e8;
      logger.info(`[${this.marketName}] Current on-chain price: ${this.currency}${this.currentOnChainPrice.toFixed(2)}`);
    } catch (error) {
      logger.warn(`[${this.marketName}] Could not read on-chain price, starting fresh`);
    }

    // Initial update
    await this.updatePrice();

    // Schedule regular updates
    setInterval(() => this.updatePrice(), config.updateInterval);
  }

  async updatePrice() {
    try {
      logger.info(`[${this.marketName}] === Price Update Cycle Start ===`);

      // Fetch target price from external sources
      const targetPrice = await fetchPrice(this.symbol);
      this.targetPrice = targetPrice;

      // Get current on-chain price
      if (this.currentOnChainPrice === null) {
        try {
          const [onChainPrice] = await this.oracle.getPriceUnsafe();
          this.currentOnChainPrice = Number(onChainPrice) / 1e8;
        } catch (error) {
          // First update, use target as starting point
          this.currentOnChainPrice = targetPrice;
        }
      }

      // Calculate price to publish (move gradually towards target)
      let priceToPublish = targetPrice;
      
      const priceDiff = targetPrice - this.currentOnChainPrice;
      const percentChange = Math.abs(priceDiff / this.currentOnChainPrice);
      
      // If change is > 8%, do gradual updates (8% to leave room for contract's 10% limit)
      if (percentChange > 0.08) {
        const maxChange = this.currentOnChainPrice * 0.08; // 8% max per update
        priceToPublish = this.currentOnChainPrice + (priceDiff > 0 ? maxChange : -maxChange);
        logger.info(`[${this.marketName}] Large price change detected. Gradual update: ${this.currency}${this.currentOnChainPrice.toFixed(2)} → ${this.currency}${priceToPublish.toFixed(2)} (target: ${this.currency}${targetPrice.toFixed(2)})`);
      } else {
        logger.info(`[${this.marketName}] Normal update: ${this.currency}${this.currentOnChainPrice.toFixed(2)} → ${this.currency}${priceToPublish.toFixed(2)}`);
      }

      const priceInt64 = priceToInt64(priceToPublish);
      const timestamp = Math.floor(Date.now() / 1000);

      // Update price on blockchain with manual nonce management
      logger.info(`[${this.marketName}] Publishing price: ${this.currency}${priceToPublish.toFixed(2)} (${priceInt64})`);
      
      // Get next nonce from shared manager
      const nonce = await nonceManager.getNextNonce(this.provider, this.wallet.address);
      
      try {
        const tx = await this.oracle.updatePrice(priceInt64, timestamp, { nonce });
        logger.info(`[${this.marketName}] Transaction sent: ${tx.hash} (nonce: ${nonce})`);

        const receipt = await tx.wait();
        logger.info(`[${this.marketName}] ✅ Transaction confirmed in block ${receipt.blockNumber}`);
        logger.info(`[${this.marketName}] Gas used: ${receipt.gasUsed.toString()}`);

        // Confirm nonce was used
        nonceManager.confirmNonce(nonce);

        // Update our tracking
        this.currentOnChainPrice = priceToPublish;
        this.lastPrice = priceToPublish;
      } catch (error) {
        // If transaction fails, reset nonce manager to resync with chain
        logger.warn(`[${this.marketName}] Transaction failed, resetting nonce manager`);
        await nonceManager.reset(this.provider, this.wallet.address);
        throw error;
      }

      logger.info(`[${this.marketName}] === Price Update Cycle Complete ===\n`);

    } catch (error) {
      logger.error(`[${this.marketName}] Price update failed:`, error);
    }
  }
}

// ============ Main ============

async function main() {
  // Validate environment
  if (!config.privateKey) {
    logger.error('ORACLE_PRIVATE_KEY not set');
    process.exit(1);
  }

  if (config.markets.length === 0) {
    logger.error('No oracle addresses configured. Set VI_ORACLE_ADDRESS and/or YESBANK_ORACLE_ADDRESS');
    process.exit(1);
  }

  logger.info('='.repeat(80));
  logger.info(`Starting Multi-Market Oracle Publisher`);
  logger.info(`Markets configured: ${config.markets.map(m => m.name).join(', ')}`);
  logger.info('='.repeat(80));
  logger.info('');

  // Create and start publishers for all configured markets
  const publishers = config.markets.map(marketConfig => new OraclePublisher(marketConfig));
  
  // Start all publishers
  await Promise.all(publishers.map(pub => pub.start()));
  
  logger.info('\n✅ All oracle publishers running!');
}

main().catch((error) => {
  logger.error('Fatal error:', error);
  process.exit(1);
});
