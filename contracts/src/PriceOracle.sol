// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title PriceOracle
 * @notice Centralized price oracle for Vodafone Idea stock
 * 
 * TRUST ASSUMPTIONS (clearly stated):
 * - Price updates are published by a single authorized signer
 * - Prices are sourced from multiple exchanges (NSE, Yahoo Finance, etc.)
 * - Updates occur every 60 seconds during market hours
 * - All updates are logged onchain and can be audited
 * 
 * SAFETY FEATURES:
 * - Maximum price change per update (10%)
 * - Maximum staleness window (5 minutes)
 * - Emergency pause function
 * - Public update history via events
 */
contract PriceOracle is Ownable {
    // ============ State Variables ============

    struct PriceData {
        int64 price;        // Price in 8 decimals (e.g. 1250000000 = $12.50)
        uint256 timestamp;  // When price was updated
        uint256 blockNumber; // Block number of update
    }

    /// @notice Current price data
    PriceData public latestPrice;

    /// @notice Authorized price updater address
    address public priceUpdater;

    /// @notice Maximum staleness allowed (5 minutes)
    uint256 public constant MAX_STALENESS = 5 minutes;

    /// @notice Maximum price change per update (10%)
    uint256 public constant MAX_PRICE_CHANGE_BPS = 1000; // 10% in basis points

    /// @notice Whether oracle is paused
    bool public paused;

    /// @notice Asset identifier
    string public assetSymbol;

    // ============ Events ============

    event PriceUpdated(
        int64 price,
        uint256 timestamp,
        address indexed updater
    );

    event PriceUpdaterChanged(
        address indexed oldUpdater,
        address indexed newUpdater
    );

    event OraclePaused();
    event OracleUnpaused();

    // ============ Errors ============

    error Unauthorized();
    error OracleIsPaused();
    error StalePrice();
    error InvalidPrice();
    error PriceChangeTooLarge();

    // ============ Constructor ============

    constructor(
        address _priceUpdater,
        string memory _assetSymbol,
        int64 _initialPrice
    ) Ownable(msg.sender) {
        priceUpdater = _priceUpdater;
        assetSymbol = _assetSymbol;
        
        // Set initial price
        latestPrice = PriceData({
            price: _initialPrice,
            timestamp: block.timestamp,
            blockNumber: block.number
        });

        emit PriceUpdated(_initialPrice, block.timestamp, msg.sender);
    }

    // ============ External Functions ============

    /**
     * @notice Update the price (only callable by price updater)
     * @param _price New price in 8 decimals
     * @param _timestamp Timestamp of the price
     */
    function updatePrice(int64 _price, uint256 _timestamp) external {
        if (msg.sender != priceUpdater) revert Unauthorized();
        if (paused) revert OracleIsPaused();
        if (_price <= 0) revert InvalidPrice();

        // Validate price change isn't too large (prevent fat fingers)
        if (latestPrice.price > 0) {
            uint256 oldPrice = uint256(int256(latestPrice.price));
            uint256 newPrice = uint256(int256(_price));
            
            uint256 priceDiff = newPrice > oldPrice 
                ? newPrice - oldPrice 
                : oldPrice - newPrice;
            
            uint256 changePercentage = (priceDiff * 10000) / oldPrice;
            
            if (changePercentage > MAX_PRICE_CHANGE_BPS) {
                revert PriceChangeTooLarge();
            }
        }

        latestPrice = PriceData({
            price: _price,
            timestamp: _timestamp,
            blockNumber: block.number
        });

        emit PriceUpdated(_price, _timestamp, msg.sender);
    }

    /**
     * @notice Get the current price
     * @return price Current price
     * @return timestamp When price was last updated
     */
    function getPrice() external view returns (int64 price, uint256 timestamp) {
        if (block.timestamp - latestPrice.timestamp > MAX_STALENESS) {
            revert StalePrice();
        }
        
        return (latestPrice.price, latestPrice.timestamp);
    }

    /**
     * @notice Get price without staleness check (use carefully)
     */
    function getPriceUnsafe() external view returns (int64 price, uint256 timestamp) {
        return (latestPrice.price, latestPrice.timestamp);
    }

    // ============ Admin Functions ============

    /**
     * @notice Update the authorized price updater
     */
    function setPriceUpdater(address _newUpdater) external onlyOwner {
        address oldUpdater = priceUpdater;
        priceUpdater = _newUpdater;
        emit PriceUpdaterChanged(oldUpdater, _newUpdater);
    }

    /**
     * @notice Pause the oracle (emergency)
     */
    function pause() external onlyOwner {
        paused = true;
        emit OraclePaused();
    }

    /**
     * @notice Unpause the oracle
     */
    function unpause() external onlyOwner {
        paused = false;
        emit OracleUnpaused();
    }

    /**
     * @notice Check if price is stale
     */
    function isStale() external view returns (bool) {
        return block.timestamp - latestPrice.timestamp > MAX_STALENESS;
    }

    /**
     * @notice Get time since last update
     */
    function timeSinceUpdate() external view returns (uint256) {
        return block.timestamp - latestPrice.timestamp;
    }
}
