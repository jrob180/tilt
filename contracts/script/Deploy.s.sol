// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "forge-std/console.sol";
import "../src/MockUSDC.sol";
import "../src/MockPyth.sol";
import "../src/TiltMarket.sol";

/**
 * @title DeployScript
 * @notice Deploys all contracts for tilt platform
 * 
 * USAGE:
 * Local: forge script script/Deploy.s.sol:DeployScript --rpc-url localhost --broadcast
 * Testnet: forge script script/Deploy.s.sol:DeployScript --rpc-url arbitrum-sepolia --broadcast --verify
 */
contract DeployScript is Script {
    // Gold price feed ID on Pyth (same across all chains)
    bytes32 constant GOLD_FEED_ID = 0x765d2ba906dbc32ca17cc11f5310a89e9ee1f6420508c63861f2f8ba4a224560;
    
    // Pyth contract on Arbitrum Sepolia
    address constant PYTH_ARBITRUM_SEPOLIA = 0x4374e5a8b9C22271E9EB878A2AA31DE97DF15DAF;
    
    // Real USDC on Arbitrum Sepolia (for testnet)
    address constant USDC_ARBITRUM_SEPOLIA = 0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        uint256 chainId = block.chainid;
        
        vm.startBroadcast(deployerPrivateKey);

        address usdcAddress;
        address pythAddress;
        
        console.log("Deploying to chain ID:", chainId);

        // Deploy based on chain
        if (chainId == 31337) {
            // LOCAL ANVIL DEPLOYMENT
            console.log("Deploying to LOCAL (anvil)...");
            
            // Deploy MockUSDC
            MockUSDC mockUsdc = new MockUSDC();
            usdcAddress = address(mockUsdc);
            console.log("MockUSDC deployed at:", usdcAddress);
            
            // Deploy MockPyth
            MockPyth mockPyth = new MockPyth();
            pythAddress = address(mockPyth);
            console.log("MockPyth deployed at:", pythAddress);
            
            // Set initial gold price: $2050.00 (price: 205000000000, expo: -8)
            mockPyth.setPrice(
                GOLD_FEED_ID,
                205000000000, // $2050.00 with 8 decimals
                -8,
                1000000       // confidence: $0.01
            );
            console.log("Set initial gold price: $2050.00");
            
        } else if (chainId == 421614) {
            // ARBITRUM SEPOLIA DEPLOYMENT
            console.log("Deploying to ARBITRUM SEPOLIA...");
            
            // Use existing USDC testnet token
            usdcAddress = USDC_ARBITRUM_SEPOLIA;
            console.log("Using USDC at:", usdcAddress);
            
            // Use real Pyth oracle
            pythAddress = PYTH_ARBITRUM_SEPOLIA;
            console.log("Using Pyth at:", pythAddress);
            
        } else {
            revert("Unsupported chain");
        }

        // Deploy TiltMarket
        TiltMarket market = new TiltMarket(
            usdcAddress,
            pythAddress,
            GOLD_FEED_ID
        );
        console.log("TiltMarket deployed at:", address(market));

        vm.stopBroadcast();

        // Output deployment addresses in JSON format
        console.log("\n=== DEPLOYMENT COMPLETE ===");
        console.log("Copy these addresses to apps/web/src/config/deployments.json:\n");
        console.log('{');
        console.log('  "chainId":', chainId, ',');
        console.log('  "usdc": "', usdcAddress, '",');
        console.log('  "market": "', address(market), '",');
        console.log('  "pythAddress": "', pythAddress, '",');
        console.log('  "pythFeedId": "', vm.toString(GOLD_FEED_ID), '"');
        console.log('}');
        
        if (chainId == 31337) {
            console.log("\n=== NEXT STEPS (Local) ===");
            console.log("1. Update deployments.json with addresses above");
            console.log("2. Mint test USDC:");
            console.log("   cast send", usdcAddress, '"mint(address,uint256)" <YOUR_ADDRESS> 10000000000');
            console.log("   (This mints 10,000 USDC - note 6 decimals)");
            console.log("3. Start frontend: pnpm dev");
        }
    }
}
