// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "forge-std/console.sol";
import "../src/MockUSDC.sol";
import "../src/PriceOracle.sol";
import "../src/TiltMarketV3.sol";

/**
 * @title SetupSPYV3Script
 * @notice Complete setup: Deploy USDC, Oracle, Market (P2P, fee recipient = deployer)
 */
contract SetupSPYV3Script is Script {
    int64 constant INITIAL_PRICE = 57000000000; // $570.00

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);
        uint256 chainId = block.chainid;

        console.log("================================================================================");
        console.log("SPY V3 COMPLETE SETUP (P2P)");
        console.log("================================================================================");
        console.log("Chain:", chainId);
        console.log("Deployer:", deployer);
        console.log("");

        vm.startBroadcast(deployerPrivateKey);

        // 1. Deploy MockUSDC
        MockUSDC usdc = new MockUSDC();
        console.log("[1/4] MockUSDC deployed:", address(usdc));

        // 2. Deploy PriceOracle
        PriceOracle oracle = new PriceOracle(
            deployer,
            "SPY",
            INITIAL_PRICE
        );
        console.log("[2/4] PriceOracle deployed:", address(oracle));

        // 3. Deploy TiltMarketV3 (P2P; deployer = fee recipient)
        TiltMarketV3 market = new TiltMarketV3(
            address(usdc),
            address(oracle),
            deployer,
            "SPY (S&P 500 ETF)"
        );
        console.log("[3/4] TiltMarketV3 deployed:", address(market));

        // 4. Mint USDC for test users (no treasury funding)
        uint256 userFunding = 50_000 * 1e6;
        usdc.mint(deployer, userFunding);
        console.log("[4/4] Minted", userFunding / 1e6, "USDC to deployer for testing");

        vm.stopBroadcast();

        (int256 netExposure, uint256 openInterest, address feeRecipient) = market.getMarketState();

        console.log("");
        console.log("================================================================================");
        console.log("DEPLOYMENT SUCCESS");
        console.log("================================================================================");
        console.log("");
        console.log("Contract Addresses:");
        console.log("  USDC:", address(usdc));
        console.log("  Oracle:", address(oracle));
        console.log("  Market:", address(market));
        console.log("  Fee Recipient:", feeRecipient);
        console.log("");
        console.log("Market State:");
        console.log("  Open Interest: %s USDC", openInterest / 1e6);
        console.log("");
        console.log("Risk Limits:");
        console.log("  Max Position: 10,000 USDC");
        console.log("  Max Open Interest: 100,000 USDC");
        console.log("  Max Net Exposure: 50,000 USDC");
        console.log("");
        console.log("Fees:");
        console.log("  Entry Fee: 2.0%");
        console.log("  Exit Fee: 2.0%");
        console.log("");

        console.log("================================================================================");
        console.log("UPDATE CONFIGS");
        console.log("================================================================================");
        console.log("");
        console.log("apps/web/src/config/deployments.json:");
        console.log('  "usdc": "', address(usdc), '",');
        console.log('  "markets": [{');
        console.log('    "id": "spy",');
        console.log('    "name": "SPY",');
        console.log('    "symbol": "SPY",');
        console.log('    "description": "S&P 500 ETF",');
        console.log('    "priceOracle": "', address(oracle), '",');
        console.log('    "market": "', address(market), '"');
        console.log('  }]');
        console.log("");
        console.log("oracle-publisher/.env:");
        console.log("  SPY_ORACLE_ADDRESS=", address(oracle));
        console.log("");

        console.log("================================================================================");
        console.log("MINT TEST USDC FOR USERS");
        console.log("================================================================================");
        console.log("cast send <USDC> 'mint(address,uint256)' <USER_WALLET> 10000000000");
        console.log("");
    }
}
