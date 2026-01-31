import { ethers } from 'ethers';
import dotenv from 'dotenv';

dotenv.config();

const ORACLE_ABI = [
  'function updatePrice(int64 _price, uint256 _timestamp) external',
  'function getPrice() external view returns (int64 price, uint256 timestamp)'
];

const config = {
  rpcUrl: process.env.RPC_URL || 'http://localhost:8545',
  privateKey: process.env.ORACLE_PRIVATE_KEY,
  oracleAddress: process.env.ORACLE_ADDRESS,
  updateInterval: parseInt(process.env.UPDATE_INTERVAL) || 10000,
};

class SimpleOracle {
  constructor() {
    this.provider = new ethers.JsonRpcProvider(config.rpcUrl);
    this.wallet = new ethers.Wallet(config.privateKey, this.provider);
    this.oracle = new ethers.Contract(config.oracleAddress, ORACLE_ABI, this.wallet);
    this.basePrice = 12.5; // Base Vodafone Idea price in INR
  }

  generatePrice() {
    // Generate realistic price movements around ₹12.5
    const variation = (Math.random() - 0.5) * 0.5; // ±0.25 INR
    const trend = Math.sin(Date.now() / 30000) * 0.3; // Slow oscillation
    const price = this.basePrice + variation + trend;
    return Math.max(11, Math.min(14, price)); // Keep between ₹11-14
  }

  priceToInt64(price) {
    return Math.round(price * 1e8);
  }

  async updatePrice() {
    try {
      const price = this.generatePrice();
      const priceInt64 = this.priceToInt64(price);
      const timestamp = Math.floor(Date.now() / 1000);

      console.log(`[${new Date().toLocaleTimeString()}] Updating price: ₹${price.toFixed(2)}`);

      const tx = await this.oracle.updatePrice(priceInt64, timestamp, {
        gasLimit: 100000
      });
      
      await tx.wait();
      console.log(`✅ Updated! Hash: ${tx.hash.substring(0, 10)}...`);
    } catch (error) {
      console.error('❌ Update failed:', error.message);
    }
  }

  async start() {
    console.log('='.repeat(60));
    console.log('Simple Oracle Publisher');
    console.log('Oracle:', config.oracleAddress);
    console.log('Publisher:', this.wallet.address);
    console.log('Update interval:', config.updateInterval / 1000, 'seconds');
    console.log('='.repeat(60));

    // Initial update
    await this.updatePrice();

    // Schedule updates
    setInterval(() => this.updatePrice(), config.updateInterval);
  }
}

const publisher = new SimpleOracle();
publisher.start().catch(console.error);
