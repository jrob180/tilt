// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/TiltMarket.sol";
import "../src/MockUSDC.sol";
import "../src/MockPyth.sol";

/**
 * @title TiltMarketTest
 * @notice Tests for TiltMarket contract
 */
contract TiltMarketTest is Test {
    TiltMarket public market;
    MockUSDC public usdc;
    MockPyth public pyth;
    
    bytes32 constant GOLD_FEED_ID = 0x765d2ba906dbc32ca17cc11f5310a89e9ee1f6420508c63861f2f8ba4a224560;
    
    address alice = address(0x1);
    address bob = address(0x2);
    
    function setUp() public {
        // Deploy contracts
        usdc = new MockUSDC();
        pyth = new MockPyth();
        market = new TiltMarket(address(usdc), address(pyth), GOLD_FEED_ID);
        
        // Set initial gold price: $2000.00
        pyth.setPrice(GOLD_FEED_ID, 200000000000, -8, 1000000);
        
        // Mint USDC to test users
        usdc.mint(alice, 10000 * 1e6); // 10,000 USDC
        usdc.mint(bob, 10000 * 1e6);
    }
    
    function testDeposit() public {
        vm.startPrank(alice);
        
        usdc.approve(address(market), 1000 * 1e6);
        market.deposit(1000 * 1e6);
        
        assertEq(market.deposits(alice), 1000 * 1e6);
        assertEq(usdc.balanceOf(address(market)), 1000 * 1e6);
        
        vm.stopPrank();
    }
    
    function testWithdraw() public {
        vm.startPrank(alice);
        
        // Deposit
        usdc.approve(address(market), 1000 * 1e6);
        market.deposit(1000 * 1e6);
        
        // Withdraw
        market.withdraw(500 * 1e6);
        
        assertEq(market.deposits(alice), 500 * 1e6);
        assertEq(usdc.balanceOf(alice), 9500 * 1e6);
        
        vm.stopPrank();
    }
    
    function testOpenLongPosition() public {
        vm.startPrank(alice);
        
        // Deposit USDC
        usdc.approve(address(market), 1000 * 1e6);
        market.deposit(1000 * 1e6);
        
        // Open LONG position
        bytes[] memory priceUpdate = new bytes[](0);
        market.openPosition(500 * 1e6, TiltMarket.Direction.LONG, priceUpdate);
        
        // Check position
        (uint256 size, TiltMarket.Direction dir, int64 entryPrice, uint32 entryExpo, uint256 timestamp) = 
            market.positions(alice);
        
        assertEq(size, 500 * 1e6);
        assertEq(uint8(dir), uint8(TiltMarket.Direction.LONG));
        assertEq(entryPrice, 200000000000);
        assertEq(market.deposits(alice), 500 * 1e6); // Remaining deposit
        
        vm.stopPrank();
    }
    
    function testLongPositionProfit() public {
        vm.startPrank(alice);
        
        // Deposit and open LONG at $2000
        usdc.approve(address(market), 1000 * 1e6);
        market.deposit(1000 * 1e6);
        
        bytes[] memory priceUpdate = new bytes[](0);
        market.openPosition(1000 * 1e6, TiltMarket.Direction.LONG, priceUpdate);
        
        vm.stopPrank();
        
        // Price increases to $2200 (+10%)
        pyth.setPrice(GOLD_FEED_ID, 220000000000, -8, 1000000);
        
        // Check unrealized P&L
        int256 pnl = market.getUnrealizedPnL(alice);
        
        // Expected P&L: 1000 USDC * (2200 - 2000) / 2000 = 1000 * 0.1 = 100 USDC
        assertApproxEqAbs(pnl, 100 * 1e6, 1e5); // Allow small rounding error
        
        // Close position
        vm.prank(alice);
        market.closePosition(priceUpdate);
        
        // Check final balance (should be ~1100 USDC deposited)
        assertApproxEqAbs(market.deposits(alice), 1100 * 1e6, 1e5);
    }
    
    function testLongPositionLoss() public {
        vm.startPrank(alice);
        
        // Deposit and open LONG at $2000
        usdc.approve(address(market), 1000 * 1e6);
        market.deposit(1000 * 1e6);
        
        bytes[] memory priceUpdate = new bytes[](0);
        market.openPosition(1000 * 1e6, TiltMarket.Direction.LONG, priceUpdate);
        
        vm.stopPrank();
        
        // Price decreases to $1800 (-10%)
        pyth.setPrice(GOLD_FEED_ID, 180000000000, -8, 1000000);
        
        // Check unrealized P&L (should be negative)
        int256 pnl = market.getUnrealizedPnL(alice);
        assertApproxEqAbs(pnl, -100 * 1e6, 1e5);
        
        // Close position
        vm.prank(alice);
        market.closePosition(priceUpdate);
        
        // Check final balance (should be ~900 USDC)
        assertApproxEqAbs(market.deposits(alice), 900 * 1e6, 1e5);
    }
    
    function testShortPositionProfit() public {
        vm.startPrank(alice);
        
        // Deposit and open SHORT at $2000
        usdc.approve(address(market), 1000 * 1e6);
        market.deposit(1000 * 1e6);
        
        bytes[] memory priceUpdate = new bytes[](0);
        market.openPosition(1000 * 1e6, TiltMarket.Direction.SHORT, priceUpdate);
        
        vm.stopPrank();
        
        // Price decreases to $1800 (-10%)
        pyth.setPrice(GOLD_FEED_ID, 180000000000, -8, 1000000);
        
        // Check unrealized P&L (should be positive for SHORT)
        int256 pnl = market.getUnrealizedPnL(alice);
        assertApproxEqAbs(pnl, 100 * 1e6, 1e5);
        
        // Close position
        vm.prank(alice);
        market.closePosition(priceUpdate);
        
        // Check final balance (should be ~1100 USDC)
        assertApproxEqAbs(market.deposits(alice), 1100 * 1e6, 1e5);
    }
    
    function testShortPositionLoss() public {
        vm.startPrank(alice);
        
        // Deposit and open SHORT at $2000
        usdc.approve(address(market), 1000 * 1e6);
        market.deposit(1000 * 1e6);
        
        bytes[] memory priceUpdate = new bytes[](0);
        market.openPosition(1000 * 1e6, TiltMarket.Direction.SHORT, priceUpdate);
        
        vm.stopPrank();
        
        // Price increases to $2200 (+10%)
        pyth.setPrice(GOLD_FEED_ID, 220000000000, -8, 1000000);
        
        // Check unrealized P&L (should be negative for SHORT)
        int256 pnl = market.getUnrealizedPnL(alice);
        assertApproxEqAbs(pnl, -100 * 1e6, 1e5);
        
        // Close position
        vm.prank(alice);
        market.closePosition(priceUpdate);
        
        // Check final balance (should be ~900 USDC)
        assertApproxEqAbs(market.deposits(alice), 900 * 1e6, 1e5);
    }
    
    function testCannotWithdrawWithOpenPosition() public {
        vm.startPrank(alice);
        
        usdc.approve(address(market), 1000 * 1e6);
        market.deposit(1000 * 1e6);
        
        bytes[] memory priceUpdate = new bytes[](0);
        market.openPosition(500 * 1e6, TiltMarket.Direction.LONG, priceUpdate);
        
        // Try to withdraw - should fail
        vm.expectRevert(TiltMarket.PositionAlreadyOpen.selector);
        market.withdraw(100 * 1e6);
        
        vm.stopPrank();
    }
    
    function testCannotOpenTwoPositions() public {
        vm.startPrank(alice);
        
        usdc.approve(address(market), 2000 * 1e6);
        market.deposit(2000 * 1e6);
        
        bytes[] memory priceUpdate = new bytes[](0);
        market.openPosition(500 * 1e6, TiltMarket.Direction.LONG, priceUpdate);
        
        // Try to open another position - should fail
        vm.expectRevert(TiltMarket.PositionAlreadyOpen.selector);
        market.openPosition(500 * 1e6, TiltMarket.Direction.SHORT, priceUpdate);
        
        vm.stopPrank();
    }
    
    function testGetTotalValue() public {
        vm.startPrank(alice);
        
        // Deposit 1000 USDC
        usdc.approve(address(market), 1000 * 1e6);
        market.deposit(1000 * 1e6);
        
        // Open 500 USDC LONG position
        bytes[] memory priceUpdate = new bytes[](0);
        market.openPosition(500 * 1e6, TiltMarket.Direction.LONG, priceUpdate);
        
        vm.stopPrank();
        
        // Price increases 10%
        pyth.setPrice(GOLD_FEED_ID, 220000000000, -8, 1000000);
        
        // Total value should be: 500 (deposit) + 500 (position) + 50 (10% profit) = 1050
        uint256 totalValue = market.getTotalValue(alice);
        assertApproxEqAbs(totalValue, 1050 * 1e6, 1e5);
    }
}
