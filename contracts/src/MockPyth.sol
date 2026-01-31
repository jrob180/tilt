// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@pythnetwork/pyth-sdk-solidity/IPyth.sol";
import "@pythnetwork/pyth-sdk-solidity/PythStructs.sol";

/**
 * @title MockPyth
 * @notice Mock Pyth oracle for local testing
 * @dev Allows setting prices manually for testing
 */
contract MockPyth is IPyth {
    mapping(bytes32 => PythStructs.Price) private prices;

    /**
     * @notice Set a price for testing
     * @param id Price feed ID
     * @param price Price value (8 decimals typically)
     * @param expo Price exponent (typically -8 for 8 decimals)
     * @param conf Confidence interval
     */
    function setPrice(bytes32 id, int64 price, int32 expo, uint64 conf) external {
        prices[id] = PythStructs.Price({
            price: price,
            conf: conf,
            expo: expo,
            publishTime: block.timestamp
        });
    }

    function getPrice(bytes32 id) external view override returns (PythStructs.Price memory) {
        PythStructs.Price memory price = prices[id];
        require(price.publishTime > 0, "Price not set");
        return price;
    }

    function getPriceUnsafe(bytes32 id) external view override returns (PythStructs.Price memory) {
        return prices[id];
    }

    function getPriceNoOlderThan(bytes32 id, uint age) external view override returns (PythStructs.Price memory) {
        PythStructs.Price memory price = prices[id];
        require(price.publishTime > 0, "Price not set");
        require(block.timestamp - price.publishTime <= age, "Price too old");
        return price;
    }

    function getUpdateFee(bytes[] calldata) external pure override returns (uint) {
        return 0; // No fee for mock
    }

    function updatePriceFeeds(bytes[] calldata) external payable override {
        // Do nothing in mock
    }

    function updatePriceFeedsIfNecessary(
        bytes[] calldata,
        bytes32[] calldata,
        uint64[] calldata
    ) external payable override {
        // Do nothing in mock
    }

    function getValidTimePeriod() external pure override returns (uint) {
        return 60;
    }

    function getEmaPrice(bytes32 id) external view override returns (PythStructs.Price memory) {
        return prices[id];
    }

    function getEmaPriceUnsafe(bytes32 id) external view override returns (PythStructs.Price memory) {
        return prices[id];
    }

    function getEmaPriceNoOlderThan(bytes32 id, uint age) external view override returns (PythStructs.Price memory) {
        PythStructs.Price memory price = prices[id];
        require(price.publishTime > 0, "Price not set");
        require(block.timestamp - price.publishTime <= age, "Price too old");
        return price;
    }

    function parsePriceFeedUpdates(
        bytes[] calldata,
        bytes32[] calldata,
        uint64,
        uint64
    ) external payable override returns (PythStructs.PriceFeed[] memory) {
        revert("Not implemented");
    }

    function parsePriceFeedUpdatesUnique(
        bytes[] calldata,
        bytes32[] calldata,
        uint64,
        uint64
    ) external payable returns (PythStructs.PriceFeed[] memory) {
        revert("Not implemented");
    }
}
