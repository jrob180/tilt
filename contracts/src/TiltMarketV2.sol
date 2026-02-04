// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./PriceOracle.sol";

/**
 * @title TiltMarketV2
 * @notice Directional markets for Vodafone Idea with centralized oracle
 * @dev NO leverage, NO liquidations - fully collateralized positions
 */
contract TiltMarketV2 is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============ State Variables ============

    IERC20 public immutable usdc;
    PriceOracle public immutable priceOracle;
    string public assetName;

    enum Direction {
        NONE,
        LONG,
        SHORT
    }

    struct Position {
        uint256 size;           // Position size in USDC (6 decimals)
        Direction direction;    // LONG or SHORT
        int64 entryPrice;       // Entry price (8 decimals)
        uint256 timestamp;      // When position was opened
    }

    mapping(address => uint256) public deposits;
    mapping(address => Position) public positions;

    // ============ Events ============

    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event PositionOpened(address indexed user, Direction direction, uint256 size, int64 price);
    event PositionClosed(address indexed user, uint256 size, int256 pnl, uint256 finalAmount);

    // ============ Errors ============

    error InsufficientDeposit();
    error NoPosition();
    error PositionAlreadyOpen();
    error InvalidAmount();

    // ============ Constructor ============

    constructor(
        address _usdc,
        address _priceOracle,
        string memory _assetName
    ) {
        usdc = IERC20(_usdc);
        priceOracle = PriceOracle(_priceOracle);
        assetName = _assetName;
    }

    // ============ External Functions ============

    function deposit(uint256 amount) external nonReentrant {
        if (amount == 0) revert InvalidAmount();
        deposits[msg.sender] += amount;
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        emit Deposited(msg.sender, amount);
    }

    function withdraw(uint256 amount) external nonReentrant {
        if (amount == 0) revert InvalidAmount();
        if (positions[msg.sender].direction != Direction.NONE) revert PositionAlreadyOpen();
        if (deposits[msg.sender] < amount) revert InsufficientDeposit();

        deposits[msg.sender] -= amount;
        usdc.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }

    function openPosition(uint256 size, Direction direction) external nonReentrant {
        if (size == 0) revert InvalidAmount();
        if (direction == Direction.NONE) revert InvalidAmount();
        if (positions[msg.sender].direction != Direction.NONE) revert PositionAlreadyOpen();
        if (deposits[msg.sender] < size) revert InsufficientDeposit();

        (int64 currentPrice, ) = priceOracle.getPrice();

        positions[msg.sender] = Position({
            size: size,
            direction: direction,
            entryPrice: currentPrice,
            timestamp: block.timestamp
        });

        deposits[msg.sender] -= size;

        emit PositionOpened(msg.sender, direction, size, currentPrice);
    }

    function depositAndOpenPosition(uint256 amount, Direction direction) external nonReentrant {
        if (amount == 0) revert InvalidAmount();
        if (direction == Direction.NONE) revert InvalidAmount();
        if (positions[msg.sender].direction != Direction.NONE) revert PositionAlreadyOpen();

        // Transfer USDC from user
        usdc.safeTransferFrom(msg.sender, address(this), amount);
        
        // Get current price
        (int64 currentPrice, ) = priceOracle.getPrice();

        // Open position directly (no need to deposit to balance first)
        positions[msg.sender] = Position({
            size: amount,
            direction: direction,
            entryPrice: currentPrice,
            timestamp: block.timestamp
        });

        emit Deposited(msg.sender, amount);
        emit PositionOpened(msg.sender, direction, amount, currentPrice);
    }

    function closePosition() external nonReentrant {
        Position memory pos = positions[msg.sender];
        if (pos.direction == Direction.NONE) revert NoPosition();

        (int64 currentPrice, ) = priceOracle.getPrice();

        int256 pnl = _calculatePnL(pos.size, pos.direction, pos.entryPrice, currentPrice);

        uint256 finalAmount;
        if (pnl >= 0) {
            finalAmount = pos.size + uint256(pnl);
        } else {
            uint256 loss = uint256(-pnl);
            finalAmount = loss >= pos.size ? 0 : pos.size - loss;
        }

        delete positions[msg.sender];
        deposits[msg.sender] += finalAmount;

        emit PositionClosed(msg.sender, pos.size, pnl, finalAmount);
    }

    // ============ View Functions ============

    function getCurrentPrice() external view returns (int64 price, uint256 timestamp) {
        return priceOracle.getPriceUnsafe();
    }

    function getUnrealizedPnL(address user) external view returns (int256 pnl) {
        Position memory pos = positions[user];
        if (pos.direction == Direction.NONE) return 0;

        (int64 currentPrice, ) = priceOracle.getPriceUnsafe();
        return _calculatePnL(pos.size, pos.direction, pos.entryPrice, currentPrice);
    }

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
                return depositBalance;
            } else {
                return depositBalance + pos.size - loss;
            }
        }
    }

    // ============ Internal Functions ============

    function _calculatePnL(
        uint256 size,
        Direction direction,
        int64 entryPrice,
        int64 currentPrice
    ) internal pure returns (int256) {
        int256 priceChange = direction == Direction.LONG
            ? int256(int64(currentPrice)) - int256(int64(entryPrice))
            : int256(int64(entryPrice)) - int256(int64(currentPrice));

        // P&L = size * priceChange / entryPrice
        // size is in USDC (6 decimals), prices are 8 decimals
        return (int256(size) * priceChange) / int256(int64(entryPrice));
    }
}
