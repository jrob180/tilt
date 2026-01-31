// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "forge-std/console.sol";
import "../src/MockUSDC.sol";
import "../src/PriceOracle.sol";
import "../src/TiltMarketV2.sol";

/**
 * @title DeployV2Script
 * @notice Deploys Vodafone Idea directional markets with centralized oracle
 * 
 * USAGE:
 * Local: forge script script/DeployV2.s.sol:DeployV2Script --rpc-url localhost --broadcast
 * Testnet: forge script script/DeployV2.s.sol:DeployV2Script --rpc-url arbitrum-sepolia --broadcast --verify
 */
contract DeployV2Script is Script {
    // Vodafone Idea initial price: ₹12.50 = 1250000000 (8 decimals)
    int64 constant INITIAL_PRICE = 1250000000;
    
    // Real USDC on Arbitrum Sepolia
    address constant USDC_ARBITRUM_SEPOLIA = 0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        uint256 chainId = block.chainid;
        address deployer = vm.addr(deployerPrivateKey);
        
        vm.startBroadcast(deployerPrivateKey);

        address usdcAddress;
        
        console.log("Deploying to chain ID:", chainId);
        console.log("Deployer address:", deployer);

        // Deploy based on chain
        if (chainId == 31337 || chainId == 1337) {
            // LOCAL ANVIL DEPLOYMENT
            console.log("Deploying to LOCAL (anvil)...");
            
            // Deploy MockUSDC
            MockUSDC mockUsdc = new MockUSDC();
            usdcAddress = address(mockUsdc);
            console.log("MockUSDC deployed at:", usdcAddress);
            
        } else if (chainId == 421614) {
            // ARBITRUM SEPOLIA DEPLOYMENT
            console.log("Deploying to ARBITRUM SEPOLIA...");
            usdcAddress = USDC_ARBITRUM_SEPOLIA;
            console.log("Using USDC at:", usdcAddress);
            
        } else {
            revert("Unsupported chain");
        }

        // Deploy Price Oracle
        // Note: deployer is both owner and initial price updater
        PriceOracle oracle = new PriceOracle(
            deployer,           // price updater
            "Vodafone Idea",    // asset symbol
            INITIAL_PRICE       // initial price: ₹12.50
        );
        console.log("PriceOracle deployed at:", address(oracle));
        console.log("Initial price set: Rs.12.50");
        console.log("Price updater:", deployer);

        // Deploy TiltMarketV2
        TiltMarketV2 market = new TiltMarketV2(
            usdcAddress,
            address(oracle),
            "Vodafone Idea (IDEA.NS)"
        );
        console.log("TiltMarketV2 deployed at:", address(market));

        vm.stopBroadcast();

        // Output deployment info
        console.log("\n=== DEPLOYMENT COMPLETE ===");
        console.log("Copy these addresses to apps/web/src/config/deployments.json:\n");
        console.log('{');
        console.log('  "chainId":', chainId, ',');
        console.log('  "usdc": "', usdcAddress, '",');
        console.log('  "market": "', address(market), '",');
        console.log('  "oracle": "', address(oracle), '",');
        console.log('  "assetName": "Vodafone Idea",');
        console.log('  "assetSymbol": "IDEA.NS"');
        console.log('}');
        
        console.log("\n=== ORACLE PUBLISHER SETUP ===");
        console.log("1. cd oracle-publisher");
        console.log("2. Copy .env.example to .env");
        console.log("3. Set these values in .env:");
        console.log("   ORACLE_ADDRESS=", address(oracle));
        console.log("   ORACLE_PRIVATE_KEY=", vm.toString(deployerPrivateKey));
        console.log("   RPC_URL=", chainId == 31337 ? "http://localhost:8545" : "https://sepolia-rollup.arbitrum.io/rpc");
        console.log("4. npm install");
        console.log("5. npm start");
        
        if (chainId == 31337 || chainId == 1337) {
            console.log("\n=== NEXT STEPS (Local) ===");
            console.log("1. Mint test USDC:");
            console.log("   cast send", usdcAddress, '"mint(address,uint256)" <YOUR_ADDRESS> 10000000000');
            console.log("2. Start oracle publisher (see above)");
            console.log("3. Start frontend: pnpm dev");
        }

        console.log("\n=== TRUST MODEL ===");
        console.log("This oracle is CENTRALIZED. Price updates controlled by:", deployer);
        console.log("All updates are logged onchain and publicly auditable.");
        console.log("Emergency pause available to owner.");
    }
}
