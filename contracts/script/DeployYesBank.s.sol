// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "forge-std/console.sol";
import "../src/MockUSDC.sol";
import "../src/PriceOracle.sol";
import "../src/TiltMarketV2.sol";

contract DeployYesBankScript is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        
        uint256 chainId = block.chainid;
        
        console.log("Deploying to chain ID:", chainId);
        console.log("Deployer address:", deployer);

        vm.startBroadcast(deployerPrivateKey);

        // Get existing USDC address (should already be deployed)
        address usdcAddress;
        if (chainId == 31337 || chainId == 1337) {
            console.log("Deploying to LOCAL (anvil)...");
            // For local, use the existing USDC or deploy new one
            // You should pass this as an argument or use the existing one
            // For now, we'll assume USDC is already deployed
            console.log("NOTE: Make sure to use existing USDC address!");
            console.log("Pass it via --sig 'run(address)' <USDC_ADDRESS>");
        } else if (chainId == 421614) {
            console.log("Deploying to ARBITRUM SEPOLIA...");
            console.log("NOTE: Make sure to use existing USDC address!");
        }

        // Deploy PriceOracle for Yes Bank
        // Initial price: ₹21.41 (2141000000 in 8 decimals)
        PriceOracle oracle = new PriceOracle(
            deployer,           // priceUpdater
            "YESBANK",         // assetSymbol
            2141000000         // initialPrice: ₹21.41
        );
        console.log("PriceOracle (Yes Bank) deployed at:", address(oracle));
        console.log("Initial price set: Rs.21.41");

        vm.stopBroadcast();

        console.log("\n=== DEPLOYMENT COMPLETE ===");
        console.log("Copy these addresses to apps/web/src/config/deployments.json:");
        console.log("{");
        console.log('  "priceOracle": "', address(oracle), '",');
        console.log('  "marketName": "Yes Bank",');
        console.log('  "marketSymbol": "YESBANK"');
        console.log("}");
        
        console.log("\n=== NEXT STEPS ===");
        console.log("1. Deploy TiltMarketV2 using the USDC and Oracle addresses above");
        console.log("2. Update deployments.json with the new market");
        console.log("3. Start oracle publisher for Yes Bank");
    }

    // Alternative run function that accepts USDC address
    function run(address usdcAddress) external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        
        uint256 chainId = block.chainid;
        
        console.log("Deploying Yes Bank market to chain ID:", chainId);
        console.log("Deployer address:", deployer);
        console.log("Using USDC at:", usdcAddress);

        vm.startBroadcast(deployerPrivateKey);

        // Deploy PriceOracle for Yes Bank
        PriceOracle oracle = new PriceOracle(
            deployer,
            "YESBANK",
            2141000000  // ₹21.41
        );
        console.log("PriceOracle (Yes Bank) deployed at:", address(oracle));

        // Deploy TiltMarketV2 for Yes Bank
        TiltMarketV2 market = new TiltMarketV2(
            usdcAddress,
            address(oracle),
            "Yes Bank"
        );
        console.log("TiltMarketV2 (Yes Bank) deployed at:", address(market));

        vm.stopBroadcast();

        console.log("\n=== YES BANK DEPLOYMENT COMPLETE ===");
        console.log("Add this to deployments.json markets array:");
        console.log("{");
        console.log('  "id": "yesbank",');
        console.log('  "name": "Yes Bank",');
        console.log('  "symbol": "YESBANK",');
        console.log('  "priceOracle": "', address(oracle), '",');
        console.log('  "market": "', address(market), '"');
        console.log("}");
    }
}
