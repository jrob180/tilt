import { ethers } from 'ethers';
import dotenv from 'dotenv';

dotenv.config();

const ORACLE_ABI = [
  'function updatePrice(int64 _price, uint256 _timestamp) external',
  'function getPrice() external view returns (int64 price, uint256 timestamp)',
  'function priceUpdater() external view returns (address)'
];

async function testUpdate() {
  console.log('Testing oracle update...\n');

  const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || 'http://localhost:8545');
  const wallet = new ethers.Wallet(process.env.ORACLE_PRIVATE_KEY, provider);
  const oracle = new ethers.Contract(process.env.ORACLE_ADDRESS, ORACLE_ABI, wallet);

  console.log('Oracle address:', process.env.ORACLE_ADDRESS);
  console.log('Publisher address:', wallet.address);
  
  // Check who can update
  const authorizedUpdater = await oracle.priceUpdater();
  console.log('Authorized updater:', authorizedUpdater);
  console.log('Match:', authorizedUpdater.toLowerCase() === wallet.address.toLowerCase(), '\n');

  // Get current price
  try {
    const [currentPrice, timestamp] = await oracle.getPrice();
    console.log('Current price:', Number(currentPrice) / 1e8);
    console.log('Last update:', new Date(Number(timestamp) * 1000).toLocaleString(), '\n');
  } catch (error) {
    console.log('Error reading price:', error.message, '\n');
  }

  // Try to update with a new price
  const newPrice = 1320000000; // ₹13.20 (13.20 * 1e8)
  const timestamp = Math.floor(Date.now() / 1000);

  console.log('Attempting to update price to ₹13.20...');
  
  try {
    const tx = await oracle.updatePrice(newPrice, timestamp);
    console.log('Transaction sent:', tx.hash);
    
    const receipt = await tx.wait();
    console.log('✅ Transaction confirmed in block', receipt.blockNumber);
    console.log('Gas used:', receipt.gasUsed.toString());

    // Read new price
    const [updatedPrice, updatedTimestamp] = await oracle.getPrice();
    console.log('\n✅ New price:', Number(updatedPrice) / 1e8);
    console.log('New timestamp:', new Date(Number(updatedTimestamp) * 1000).toLocaleString());
  } catch (error) {
    console.log('❌ Error updating price:', error.message);
    if (error.data) {
      console.log('Error data:', error.data);
    }
  }
}

testUpdate().catch(console.error);
