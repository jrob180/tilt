// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./PriceOracle.sol";

/**
 * @title TiltMarketV3
 * @notice P2P synthetic market with price discovery. Orders specify limit premium (bps vs oracle).
 * @dev Match when short.limitPremiumBps <= long.limitPremiumBps; execution at maker's limit (taker crosses spread).
 */
contract TiltMarketV3 is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    // ============ State Variables ============

    IERC20 public immutable usdc;
    PriceOracle public immutable priceOracle;
    string public assetName;

    address public feeRecipient;

    uint256 public maxPositionSize = 10_000 * 1e6;
    uint256 public maxTotalOpenInterest = 100_000 * 1e6;
    uint256 public totalOpenInterest;

    int256 public netLongExposure;
    uint256 public maxNetExposure = 50_000 * 1e6;

    uint256 public entryFee = 200;
    uint256 public exitFee = 200;

    bool public marketPaused;

    enum Direction {
        NONE,
        LONG,
        SHORT
    }

    struct Position {
        uint256 size;
        Direction direction;
        int64 entryPrice;
        uint256 timestamp;
        uint256 feePaid;
    }

    /// @param limitPremiumBps Long: max acceptable premium (e.g. +25 = pay up to +0.25% vs oracle). Short: min acceptable premium (e.g. -10 = sell down to -0.10%).
    struct Order {
        address user;
        Direction direction;
        uint256 remainingAmount;
        int24 limitPremiumBps;
        uint64 createdAt;
    }

    uint256 public nextOrderId;
    mapping(uint256 => Order) public orders;
    mapping(address => uint256[]) private _orderIdsByUser;
    uint256[] private _openLongOrderIds;
    uint256[] private _openShortOrderIds;

    mapping(address => uint256) public deposits;
    mapping(address => Position) public positions;

    // ============ Events ============

    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event OrderSubmitted(uint256 indexed orderId, address indexed user, Direction direction, uint256 size, int24 limitPremiumBps);
    event OrderCancelled(uint256 indexed orderId);
    event OrderMatched(uint256 longOrderId, uint256 shortOrderId, uint256 fillAmount, int24 execPremiumBps, int64 execPrice);
    event PositionOpened(address indexed user, Direction direction, uint256 size, int64 price, uint256 fee);
    event PositionIncreased(address indexed user, uint256 amountAdded, uint256 newSize, int64 newEntryPrice, uint256 fee);
    event PositionClosed(address indexed user, uint256 size, int256 pnl, uint256 finalAmount);

    event MarketPaused(string reason);
    event MarketUnpaused();
    event ExposureWarning(int256 netExposure, uint256 threshold);
    event LimitsUpdated(uint256 maxPosition, uint256 maxOpenInterest, uint256 maxExposure);
    event FeesUpdated(uint256 entryFee, uint256 exitFee);
    event FeeRecipientUpdated(address indexed oldRecipient, address indexed newRecipient);

    error InsufficientDeposit();
    error NoPosition();
    error PositionAlreadyOpen();
    error InvalidAmount();
    error MarketIsPaused();
    error PositionTooLarge();
    error OpenInterestCapReached();
    error ExposureLimitReached();
    error InvalidAddress();
    error InvalidOrder();
    error OrderNotFound();
    error NotOrderOwner();
    error NoMatchableOrders();

    constructor(
        address _usdc,
        address _priceOracle,
        address _feeRecipient,
        string memory _assetName
    ) Ownable(msg.sender) {
        if (_usdc == address(0) || _priceOracle == address(0)) revert InvalidAddress();
        usdc = IERC20(_usdc);
        priceOracle = PriceOracle(_priceOracle);
        feeRecipient = _feeRecipient == address(0) ? msg.sender : _feeRecipient;
        assetName = _assetName;
    }

    modifier whenNotPaused() {
        if (marketPaused) revert MarketIsPaused();
        _;
    }

    // ============ User Functions ============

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

    /// @param limitPremiumBps Long: max premium (bps) willing to pay vs oracle. Short: min premium (bps) willing to accept. E.g. +25 = +0.25%, -10 = -0.10%.
    function submitOrder(uint256 amount, Direction direction, int24 limitPremiumBps) external nonReentrant whenNotPaused returns (uint256 orderId) {
        if (amount == 0 || direction == Direction.NONE) revert InvalidAmount();
        if (positions[msg.sender].direction != Direction.NONE) revert PositionAlreadyOpen();

        usdc.safeTransferFrom(msg.sender, address(this), amount);

        orderId = nextOrderId++;
        orders[orderId] = Order({
            user: msg.sender,
            direction: direction,
            remainingAmount: amount,
            limitPremiumBps: limitPremiumBps,
            createdAt: uint64(block.timestamp)
        });
        _orderIdsByUser[msg.sender].push(orderId);
        if (direction == Direction.LONG) _openLongOrderIds.push(orderId);
        else _openShortOrderIds.push(orderId);

        emit OrderSubmitted(orderId, msg.sender, direction, amount, limitPremiumBps);
        return orderId;
    }

    function cancelOrder(uint256 orderId) external nonReentrant {
        Order memory o = orders[orderId];
        if (o.user == address(0)) revert OrderNotFound();
        if (o.user != msg.sender) revert NotOrderOwner();

        uint256 refund = o.remainingAmount;
        delete orders[orderId];
        _removeOrderIdFromUser(msg.sender, orderId);
        _removeOpenOrderId(o.direction, orderId);
        if (refund > 0) usdc.safeTransfer(msg.sender, refund);
        emit OrderCancelled(orderId);
    }

    /// @notice Match a specific long and short order if they overlap (short.limitPremiumBps <= long.limitPremiumBps). Execution at maker's limit (older order).
    function matchOrders(uint256 longOrderId, uint256 shortOrderId) external nonReentrant whenNotPaused {
        _matchOrders(longOrderId, shortOrderId);
    }

    function _matchOrders(uint256 longOrderId, uint256 shortOrderId) internal {
        Order memory longOrder = orders[longOrderId];
        Order memory shortOrder = orders[shortOrderId];
        if (longOrder.user == address(0) || shortOrder.user == address(0)) revert OrderNotFound();
        if (longOrder.direction != Direction.LONG || shortOrder.direction != Direction.SHORT) revert InvalidOrder();
        if (longOrder.user == shortOrder.user) revert InvalidOrder();
        if (shortOrder.limitPremiumBps > longOrder.limitPremiumBps) revert InvalidOrder(); // no overlap

        uint256 fillAmount = longOrder.remainingAmount < shortOrder.remainingAmount ? longOrder.remainingAmount : shortOrder.remainingAmount;
        if (fillAmount == 0) revert InvalidAmount();

        (int64 oraclePrice, ) = priceOracle.getPrice();

        // Maker = older order; execution premium = maker's limit (taker crosses spread)
        int24 execPremiumBps = longOrder.createdAt <= shortOrder.createdAt ? longOrder.limitPremiumBps : shortOrder.limitPremiumBps;
        // execPrice (8 decimals) = oraclePrice * (10_000 + execPremiumBps) / 10_000
        int64 execPrice = int64((int256(oraclePrice) * (10000 + int256(int24(execPremiumBps)))) / 10000);

        uint256 feePerSide = (fillAmount * entryFee) / 10000;
        uint256 netSize = fillAmount - feePerSide;
        uint256 totalFee = feePerSide * 2;

        _checkPositionLimits(netSize, Direction.LONG);
        _checkPositionLimits(netSize, Direction.SHORT);

        if (longOrder.remainingAmount == fillAmount) {
            delete orders[longOrderId];
            _removeOrderIdFromUser(longOrder.user, longOrderId);
            _removeOpenOrderId(Direction.LONG, longOrderId);
        } else {
            orders[longOrderId].remainingAmount -= fillAmount;
        }
        if (shortOrder.remainingAmount == fillAmount) {
            delete orders[shortOrderId];
            _removeOrderIdFromUser(shortOrder.user, shortOrderId);
            _removeOpenOrderId(Direction.SHORT, shortOrderId);
        } else {
            orders[shortOrderId].remainingAmount -= fillAmount;
        }

        if (feeRecipient != address(0) && totalFee > 0) {
            usdc.safeTransfer(feeRecipient, totalFee);
        }

        _openPositionFor(longOrder.user, netSize, Direction.LONG, execPrice, feePerSide);
        _openPositionFor(shortOrder.user, netSize, Direction.SHORT, execPrice, feePerSide);

        emit OrderMatched(longOrderId, shortOrderId, fillAmount, execPremiumBps, execPrice);
    }

    function _openPositionFor(address user, uint256 netSize, Direction direction, int64 price, uint256 feePaid) internal {
        Position memory pos = positions[user];
        if (pos.direction == Direction.NONE) {
            positions[user] = Position({
                size: netSize,
                direction: direction,
                entryPrice: price,
                timestamp: block.timestamp,
                feePaid: feePaid
            });
        } else {
            uint256 newSize = pos.size + netSize;
            int64 newEntry = int64(int256(
                (uint256(int256(pos.entryPrice)) * pos.size + uint256(int256(price)) * netSize) / newSize
            ));
            positions[user] = Position({
                size: newSize,
                direction: pos.direction,
                entryPrice: newEntry,
                timestamp: pos.timestamp,
                feePaid: pos.feePaid + feePaid
            });
        }
        _updateExposure(netSize, direction, true);
        emit PositionOpened(user, direction, netSize, price, feePaid);
    }

    /// @notice Add to an existing position (same direction). Updates entry to volume-weighted average.
    function addToPosition(uint256 amount) external nonReentrant whenNotPaused {
        if (amount == 0) revert InvalidAmount();
        Position memory pos = positions[msg.sender];
        if (pos.direction == Direction.NONE) revert NoPosition();

        uint256 fee = (amount * entryFee) / 10000;
        uint256 netAddSize = amount - fee;

        // Check limits for new total size
        uint256 newSize = pos.size + netAddSize;
        if (newSize > maxPositionSize) revert PositionTooLarge();
        if (totalOpenInterest + netAddSize > maxTotalOpenInterest) revert OpenInterestCapReached();
        int256 newExposure = pos.direction == Direction.LONG
            ? netLongExposure + int256(netAddSize)
            : netLongExposure - int256(netAddSize);
        uint256 newExposureAbs = newExposure >= 0 ? uint256(newExposure) : uint256(-newExposure);
        if (newExposureAbs > maxNetExposure) revert ExposureLimitReached();

        usdc.safeTransferFrom(msg.sender, address(this), amount);
        if (feeRecipient != address(0) && fee > 0) {
            usdc.safeTransfer(feeRecipient, fee);
        }

        (int64 currentPrice, ) = priceOracle.getPrice();
        // Volume-weighted average entry: (oldSize * oldEntry + addSize * current) / (oldSize + addSize)
        int64 newEntryPrice = int64(int256(
            (uint256(int256(pos.entryPrice)) * pos.size + uint256(int256(currentPrice)) * netAddSize) / (pos.size + netAddSize)
        ));

        positions[msg.sender] = Position({
            size: newSize,
            direction: pos.direction,
            entryPrice: newEntryPrice,
            timestamp: pos.timestamp,
            feePaid: pos.feePaid + fee
        });

        _updateExposure(netAddSize, pos.direction, true);

        emit PositionIncreased(msg.sender, netAddSize, newSize, newEntryPrice, fee);
    }

    /// @notice Close all or part of the position. Pass amount in USDC (6 decimals). Use position size to close fully.
    function closePosition(uint256 amount) external nonReentrant {
        Position memory pos = positions[msg.sender];
        if (pos.direction == Direction.NONE) revert NoPosition();
        if (amount == 0) revert InvalidAmount();

        uint256 closeSize = amount > pos.size ? pos.size : amount;

        (int64 currentPrice, ) = priceOracle.getPrice();
        int256 pnl = _calculatePnL(closeSize, pos.direction, pos.entryPrice, currentPrice);

        uint256 amountBeforeFee;
        if (pnl >= 0) {
            uint256 profit = uint256(pnl);
            amountBeforeFee = closeSize + profit;
        } else {
            uint256 loss = uint256(-pnl);
            amountBeforeFee = loss >= closeSize ? 0 : closeSize - loss;
        }

        uint256 exitFeeAmount = (amountBeforeFee * exitFee) / 10000;
        uint256 finalAmount = amountBeforeFee - exitFeeAmount;
        if (feeRecipient != address(0) && exitFeeAmount > 0) {
            usdc.safeTransfer(feeRecipient, exitFeeAmount);
        }

        _updateExposure(closeSize, pos.direction, false);
        totalOpenInterest -= closeSize;

        if (closeSize == pos.size) {
            delete positions[msg.sender];
        } else {
            positions[msg.sender].size -= closeSize;
        }

        if (finalAmount > 0) {
            usdc.safeTransfer(msg.sender, finalAmount);
        }

        emit PositionClosed(msg.sender, closeSize, pnl, finalAmount);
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

    function calculateEntryFee(uint256 size) external view returns (uint256) {
        return (size * entryFee) / 10000;
    }

    function calculateExitFee(uint256 size) external view returns (uint256) {
        return (size * exitFee) / 10000;
    }

    function getExposureRatio() external view returns (int256) {
        if (totalOpenInterest == 0) return 0;
        return (netLongExposure * 10000) / int256(totalOpenInterest);
    }

    function getMarketState() external view returns (
        int256 netExposure,
        uint256 openInterest,
        address _feeRecipient
    ) {
        return (netLongExposure, totalOpenInterest, feeRecipient);
    }

    function getOrderIdsByUser(address user) external view returns (uint256[] memory) {
        return _orderIdsByUser[user];
    }

    /// @return orderId Best long order id (highest limitPremiumBps with remaining > 0), or 0 if none.
    function getBestLong() external view returns (uint256 orderId, uint256 remaining, int24 limitPremiumBps) {
        int24 bestBps = type(int24).min;
        uint256[] memory ids = _openLongOrderIds;
        for (uint256 i = 0; i < ids.length; i++) {
            Order memory o = orders[ids[i]];
            if (o.remainingAmount > 0 && o.limitPremiumBps > bestBps) {
                bestBps = o.limitPremiumBps;
                orderId = ids[i];
                remaining = o.remainingAmount;
                limitPremiumBps = o.limitPremiumBps;
            }
        }
        if (orderId == 0) return (0, 0, 0);
        return (orderId, remaining, limitPremiumBps);
    }

    /// @return orderId Best short order id (lowest limitPremiumBps with remaining > 0), or 0 if none.
    function getBestShort() external view returns (uint256 orderId, uint256 remaining, int24 limitPremiumBps) {
        int24 bestBps = type(int24).max;
        uint256[] memory ids = _openShortOrderIds;
        for (uint256 i = 0; i < ids.length; i++) {
            Order memory o = orders[ids[i]];
            if (o.remainingAmount > 0 && o.limitPremiumBps < bestBps) {
                bestBps = o.limitPremiumBps;
                orderId = ids[i];
                remaining = o.remainingAmount;
                limitPremiumBps = o.limitPremiumBps;
            }
        }
        if (orderId == 0) return (0, 0, 0);
        return (orderId, remaining, limitPremiumBps);
    }

    /// @return Implied spread in bps (best long bps - best short bps). 0 if either side missing.
    function getImpliedSpreadBps() external view returns (int24) {
        (, , int24 bestLongBps) = this.getBestLong();
        (, , int24 bestShortBps) = this.getBestShort();
        return bestLongBps - bestShortBps;
    }

    /// @notice Match best bid (long with highest limitPremiumBps) with best ask (short with lowest limitPremiumBps) if overlap exists.
    function matchBest() external nonReentrant whenNotPaused {
        (uint256 bestLongId,,) = this.getBestLong();
        (uint256 bestShortId,,) = this.getBestShort();
        if (bestLongId == 0 || bestShortId == 0) revert NoMatchableOrders();
        Order memory longOrder = orders[bestLongId];
        Order memory shortOrder = orders[bestShortId];
        if (shortOrder.limitPremiumBps > longOrder.limitPremiumBps) revert NoMatchableOrders();
        _matchOrders(bestLongId, bestShortId);
    }

    // ============ Admin ============

    function setFeeRecipient(address newFeeRecipient) external onlyOwner {
        address old = feeRecipient;
        feeRecipient = newFeeRecipient;
        emit FeeRecipientUpdated(old, newFeeRecipient);
    }

    // ============ Risk Management ============

    function pauseMarket(string calldata reason) external onlyOwner {
        marketPaused = true;
        emit MarketPaused(reason);
    }

    function unpauseMarket() external onlyOwner {
        marketPaused = false;
        emit MarketUnpaused();
    }

    function updateLimits(
        uint256 _maxPositionSize,
        uint256 _maxTotalOpenInterest,
        uint256 _maxNetExposure
    ) external onlyOwner {
        maxPositionSize = _maxPositionSize;
        maxTotalOpenInterest = _maxTotalOpenInterest;
        maxNetExposure = _maxNetExposure;
        emit LimitsUpdated(_maxPositionSize, _maxTotalOpenInterest, _maxNetExposure);
    }

    function updateFees(uint256 _entryFee, uint256 _exitFee) external onlyOwner {
        entryFee = _entryFee;
        exitFee = _exitFee;
        emit FeesUpdated(_entryFee, _exitFee);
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
        return (int256(size) * priceChange) / int256(int64(entryPrice));
    }


    function _checkPositionLimits(uint256 size, Direction direction) internal view {
        // Check individual position size
        if (size > maxPositionSize) revert PositionTooLarge();

        // Check total open interest
        if (totalOpenInterest + size > maxTotalOpenInterest) {
            revert OpenInterestCapReached();
        }

        // Check exposure limits
        int256 newExposure = netLongExposure;
        if (direction == Direction.LONG) {
            newExposure += int256(size);
        } else {
            newExposure -= int256(size);
        }

        uint256 newExposureAbs = newExposure >= 0 
            ? uint256(newExposure) 
            : uint256(-newExposure);

        if (newExposureAbs > maxNetExposure) revert ExposureLimitReached();
    }

    function _updateExposure(uint256 size, Direction direction, bool opening) internal {
        int256 change = int256(size);
        
        if (opening) {
            // Opening position
            if (direction == Direction.LONG) {
                netLongExposure += change;
            } else {
                netLongExposure -= change;
            }
            totalOpenInterest += size;
        } else {
            // Closing position
            if (direction == Direction.LONG) {
                netLongExposure -= change;
            } else {
                netLongExposure += change;
            }
        }

        // Emit warning if exposure is high
        uint256 exposureAbs = netLongExposure >= 0 
            ? uint256(netLongExposure) 
            : uint256(-netLongExposure);

        if (exposureAbs > (maxNetExposure * 80) / 100) { // >80% of max
            emit ExposureWarning(netLongExposure, maxNetExposure);
        }
    }

    function _removeOrderIdFromUser(address user, uint256 orderId) internal {
        uint256[] storage ids = _orderIdsByUser[user];
        for (uint256 i = 0; i < ids.length; i++) {
            if (ids[i] == orderId) {
                ids[i] = ids[ids.length - 1];
                ids.pop();
                break;
            }
        }
    }

    function _removeOpenOrderId(Direction direction, uint256 orderId) internal {
        uint256[] storage arr = direction == Direction.LONG ? _openLongOrderIds : _openShortOrderIds;
        for (uint256 i = 0; i < arr.length; i++) {
            if (arr[i] == orderId) {
                arr[i] = arr[arr.length - 1];
                arr.pop();
                break;
            }
        }
    }

    function getOpenLongOrderIds() external view returns (uint256[] memory) {
        return _openLongOrderIds;
    }

    function getOpenShortOrderIds() external view returns (uint256[] memory) {
        return _openShortOrderIds;
    }

}
