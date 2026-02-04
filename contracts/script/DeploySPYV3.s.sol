// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "forge-std/console.sol";
import "../src/MockUSDC.sol";
import "../src/PriceOracle.sol";
import "../src/TiltMarketV3.sol";

/**
 * @title DeploySPYV3Script
 * @notice Deploys SPY market with V3 (P2P, fee recipient)
 */
contract DeploySPYV3Script is Script {
    int64 constant INITIAL_PRICE = 57000000000;

    function run(address usdcAddress, address feeRecipientAddress) external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        uint256 chainId = block.chainid;

        console.log("================================================================================");
        console.log("Deploying SPY V3 Market (P2P)");
        console.log("================================================================================");
        console.log("Chain ID:", chainId);
        console.log("Deployer:", deployer);
        console.log("USDC:", usdcAddress);
        console.log("Fee Recipient:", feeRecipientAddress);
        console.log("");

        vm.startBroadcast(deployerPrivateKey);

        PriceOracle oracle = new PriceOracle(deployer, "SPY", INITIAL_PRICE);
        console.log("PriceOracle (SPY) deployed at:", address(oracle));

        TiltMarketV3 market = new TiltMarketV3(
            usdcAddress,
            address(oracle),
            feeRecipientAddress,
            "SPY (S&P 500 ETF)"
        );
        console.log("TiltMarketV3 (SPY) deployed at:", address(market));

        vm.stopBroadcast();

        console.log("");
        console.log("Add to deployments.json:");
        console.log('  "priceOracle": "', address(oracle), '",');
        console.log('  "market": "', address(market), '"');
        console.log("");
        console.log("Monitoring: cast call <MARKET> 'getMarketState()(int256,uint256,address)'");
        console.log("            cast call <MARKET> 'getExposureRatio()(int256)'");
    }
}
