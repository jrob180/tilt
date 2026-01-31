// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@pythnetwork/pyth-sdk-solidity/IPyth.sol";
import "@pythnetwork/pyth-sdk-solidity/PythStructs.sol";

/**
 * @title TiltMarket
 * @notice Directional markets platform for Gold (XAU/USD) with fully collateralized positions
 * @dev NO leverage, NO liquidations - users trade with 100% USDC collateral
 * 
 * HOW IT WORKS:
 * 1. Users deposit USDC
 * 2. Users open LONG or SHORT positions using their deposited USDC
 * 3. P&L is calculated based on price movement: (current price - entry price) / entry price
 * 4. Users can close positions anytime and realize P&L in USDC
 * 5. Users can withdraw their USDC (must close position first)
 * 
 * SAFETY:
 * - Users can never lose more than deposited (worst case: position goes to $0)
 * - No leverage = no liquidations needed
 * - Each position is isolated per user
 */
contract TiltMarket is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============ State Variables ============

    /// @notice USDC token contract
    IERC20 public immutable usdc;

    /// @notice Pyth oracle contract
    IPyth public immutable pyth;

    /// @notice Pyth price feed ID for Gold (XAU/USD)
    bytes32 public immutable goldPriceFeedId;

    /// @notice Position direction
    enum Direction {
        NONE,
        LONG,
        SHORT
    }

    /// @notice User position struct
    struct Position {
        uint256 size;           // Position size in USDC (6 decimals)
        Direction direction;    // LONG or SHORT
        int64 entryPrice;       // Entry price from Pyth (8 decimals, can be negative in theory)
        uint32 entryExpo;       // Price exponent from Pyth
        uint256 timestamp;      // When position was opened
    }

    /// @notice User deposits (USDC balance available for trading)
    mapping(address => uint256) public deposits;

    /// @notice User positions (one position per user for MVP)
    mapping(address => Position) public positions;

    // ============ Events ============

    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event PositionOpened(
        address indexed user,
        Direction direction,
        uint256 size,
        int64 price,
        int32 expo
    );
    event PositionClosed(
        address indexed user,
        uint256 size,
        int256 pnl,
        uint256 finalAmount
    );

    // ============ Errors ============

    error InsufficientDeposit();
    error NoPosition();
    error PositionAlreadyOpen();
    error InvalidAmount();
    error PriceStale();
    error InvalidPriceExponent();

    // ============ Constructor ============

    /**
     * @param _usdc USDC token address
     * @param _pyth Pyth oracle address
     * @param _goldPriceFeedId Pyth feed ID for Gold (XAU/USD)
     */
    constructor(address _usdc, address _pyth, bytes32 _goldPriceFeedId) {
        usdc = IERC20(_usdc);
        pyth = IPyth(_pyth);
        goldPriceFeedId = _goldPriceFeedId;
    }

    // ============ External Functions ============

    /**
     * @notice Deposit USDC into the market
     * @param amount Amount of USDC to deposit (6 decimals)
     */
    function deposit(uint256 amount) external nonReentrant {
        if (amount == 0) revert InvalidAmount();

        deposits[msg.sender] += amount;
        usdc.safeTransferFrom(msg.sender, address(this), amount);

        emit Deposited(msg.sender, amount);
    }

    /**
     * @notice Withdraw USDC from deposits (must have no open position)
     * @param amount Amount to withdraw
     */
    function withdraw(uint256 amount) external nonReentrant {
        if (amount == 0) revert InvalidAmount();
        if (positions[msg.sender].direction != Direction.NONE) revert PositionAlreadyOpen();
        if (deposits[msg.sender] < amount) revert InsufficientDeposit();

        deposits[msg.sender] -= amount;
        usdc.safeTransfer(msg.sender, amount);

        emit Withdrawn(msg.sender, amount);
    }

    /**
     * @notice Open a LONG or SHORT position
     * @param size Position size in USDC (6 decimals)
     * @param direction LONG (1) or SHORT (2)
     * @param priceUpdate Pyth price update data (get from Hermes API)
     */
    function openPosition(
        uint256 size,
        Direction direction,
        bytes[] calldata priceUpdate
    ) external payable nonReentrant {
        if (size == 0) revert InvalidAmount();
        if (direction == Direction.NONE) revert InvalidAmount();
        if (positions[msg.sender].direction != Direction.NONE) revert PositionAlreadyOpen();
        if (deposits[msg.sender] < size) revert InsufficientDeposit();

        // Update Pyth price (user pays fee)
        uint256 fee = pyth.getUpdateFee(priceUpdate);
        pyth.updatePriceFeeds{value: fee}(priceUpdate);

        // Get current gold price
        PythStructs.Price memory priceData = pyth.getPrice(goldPriceFeedId);
        
        // Validate price is recent (within 60 seconds)
        if (block.timestamp - priceData.publishTime > 60) revert PriceStale();

        // Store position
        positions[msg.sender] = Position({
            size: size,
            direction: direction,
            entryPrice: priceData.price,
            entryExpo: uint32(uint256(int256(priceData.expo))), // Convert to uint32 for storage
            timestamp: block.timestamp
        });

        // Lock the USDC
        deposits[msg.sender] -= size;

        emit PositionOpened(msg.sender, direction, size, priceData.price, priceData.expo);
    }

    /**
     * @notice Close an open position and realize P&L
     * @param priceUpdate Pyth price update data
     */
    function closePosition(bytes[] calldata priceUpdate) external payable nonReentrant {
        Position memory pos = positions[msg.sender];
        if (pos.direction == Direction.NONE) revert NoPosition();

        // Update Pyth price
        uint256 fee = pyth.getUpdateFee(priceUpdate);
        pyth.updatePriceFeeds{value: fee}(priceUpdate);

        // Get current gold price
        PythStructs.Price memory currentPriceData = pyth.getPrice(goldPriceFeedId);
        
        // Validate price is recent
        if (block.timestamp - currentPriceData.publishTime > 60) revert PriceStale();

        // Calculate P&L
        int256 pnl = _calculatePnL(
            pos.size,
            pos.direction,
            pos.entryPrice,
            int32(uint32(pos.entryExpo)),
            currentPriceData.price,
            currentPriceData.expo
        );

        // Calculate final amount (can't go below 0)
        uint256 finalAmount;
        if (pnl >= 0) {
            finalAmount = pos.size + uint256(pnl);
        } else {
            uint256 loss = uint256(-pnl);
            if (loss >= pos.size) {
                finalAmount = 0; // Total loss (worst case)
            } else {
                finalAmount = pos.size - loss;
            }
        }

        // Clear position
        delete positions[msg.sender];

        // Return funds
        deposits[msg.sender] += finalAmount;

        emit PositionClosed(msg.sender, pos.size, pnl, finalAmount);
    }

    // ============ View Functions ============

    /**
     * @notice Get current gold price from Pyth (no update)
     * @return price Current price
     * @return expo Price exponent
     * @return publishTime When price was published
     */
    function getCurrentPrice() external view returns (int64 price, int32 expo, uint256 publishTime) {
        PythStructs.Price memory priceData = pyth.getPrice(goldPriceFeedId);
        return (priceData.price, priceData.expo, priceData.publishTime);
    }

    /**
     * @notice Calculate unrealized P&L for a user's open position
     * @param user User address
     * @return pnl Unrealized P&L in USDC (can be negative)
     */
    function getUnrealizedPnL(address user) external view returns (int256 pnl) {
        Position memory pos = positions[user];
        if (pos.direction == Direction.NONE) return 0;

        PythStructs.Price memory currentPriceData = pyth.getPrice(goldPriceFeedId);

        return _calculatePnL(
            pos.size,
            pos.direction,
            pos.entryPrice,
            int32(uint32(pos.entryExpo)),
            currentPriceData.price,
            currentPriceData.expo
        );
    }

    /**
     * @notice Get user's total value (deposits + position value)
     * @param user User address
     * @return totalValue Total value in USDC
     */
    function getTotalValue(address user) external view returns (uint256 totalValue) {
        uint256 depositBalance = deposits[user];
        
        Position memory pos = positions[user];
        if (pos.direction == Direction.NONE) {
            return depositBalance;
        }

        int256 pnl = this.getUnrealizedPnL(user);
        
        if (pnl >= 0) {
            return depositBalance + pos.size + uint256(pnl);
        } else {
            uint256 loss = uint256(-pnl);
            if (loss >= pos.size) {
                return depositBalance; // Position wiped out
            } else {
                return depositBalance + pos.size - loss;
            }
        }
    }

    // ============ Internal Functions ============

    /**
     * @notice Calculate P&L for a position
     * @dev P&L = size * (currentPrice - entryPrice) / entryPrice for LONG
     *      P&L = size * (entryPrice - currentPrice) / entryPrice for SHORT
     */
    function _calculatePnL(
        uint256 size,
        Direction direction,
        int64 entryPrice,
        int32 entryExpo,
        int64 currentPrice,
        int32 currentExpo
    ) internal pure returns (int256) {
        // Normalize prices to same exponent
        int256 normalizedEntry;
        int256 normalizedCurrent;

        if (entryExpo == currentExpo) {
            normalizedEntry = int256(int64(entryPrice));
            normalizedCurrent = int256(int64(currentPrice));
        } else if (entryExpo < currentExpo) {
            // Entry price has smaller exponent (larger number)
            int32 diff = currentExpo - entryExpo;
            normalizedEntry = int256(int64(entryPrice)) * int256(10 ** uint32(diff));
            normalizedCurrent = int256(int64(currentPrice));
        } else {
            // Current price has smaller exponent
            int32 diff = entryExpo - currentExpo;
            normalizedEntry = int256(int64(entryPrice));
            normalizedCurrent = int256(int64(currentPrice)) * int256(10 ** uint32(diff));
        }

        // Calculate price change
        int256 priceChange = direction == Direction.LONG
            ? normalizedCurrent - normalizedEntry
            : normalizedEntry - normalizedCurrent;

        // Calculate P&L: size * priceChange / entryPrice
        // Note: size is in USDC (6 decimals), prices are in Pyth format
        int256 pnl = (int256(size) * priceChange) / normalizedEntry;

        return pnl;
    }

    /**
     * @notice Allow contract to receive ETH for Pyth fees
     */
    receive() external payable {}
}
