// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "forge-std/console.sol";
import "../src/PriceOracle.sol";
import "../src/TiltMarketV2.sol";

contract DeploySPYScript is Script {
    function run(address usdcAddress) external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        
        uint256 chainId = block.chainid;
        
        console.log("Deploying SPY market to chain ID:", chainId);
        console.log("Deployer address:", deployer);
        console.log("Using USDC at:", usdcAddress);

        vm.startBroadcast(deployerPrivateKey);

        // Deploy PriceOracle for SPY
        // Initial price: $570.00 (57000000000 in 8 decimals)
        PriceOracle oracle = new PriceOracle(
            deployer,
            "SPY",
            57000000000  // $570.00
        );
        console.log("PriceOracle (SPY) deployed at:", address(oracle));

        // Deploy TiltMarketV2 for SPY
        TiltMarketV2 market = new TiltMarketV2(
            usdcAddress,
            address(oracle),
            "SPY (S&P 500 ETF)"
        );
        console.log("TiltMarketV2 (SPY) deployed at:", address(market));

        vm.stopBroadcast();

        console.log("\n=== SPY DEPLOYMENT COMPLETE ===");
        console.log("Add this to deployments.json markets array:");
        console.log("{");
        console.log('  "id": "spy",');
        console.log('  "name": "SPY",');
        console.log('  "symbol": "SPY",');
        console.log('  "description": "S&P 500 ETF",');
        console.log('  "priceOracle": "', address(oracle), '",');
        console.log('  "market": "', address(market), '"');
        console.log("}");
    }
}
