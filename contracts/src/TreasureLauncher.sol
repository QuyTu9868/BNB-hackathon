// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Initializable} from "solady/utils/Initializable.sol";
import {ReentrancyGuard} from "solady/utils/ReentrancyGuard.sol";
import {SafeTransferLib} from "solady/utils/SafeTransferLib.sol";
import {LauncherBase} from "src/flap/LauncherBase.sol";
import {LauncherDescription} from "src/flap/LauncherHelper.sol";
import {LaunchExtensionHelper} from "src/flap/LaunchExtensionHelper.sol";
import {Distribution, DistributionTarget} from "src/flap/Distribution.sol";
import {IStrategy} from "src/flap/IStrategy.sol";
import {IPortal, IPortalTypes} from "src/flap/IPortal.sol";
import {TreasureConfig} from "src/TreasureTypes.sol";

/// @title TreasureLauncher
/// @notice Raises an ERC-20 target, then launches one token on Flap. Backers split half of the supply and get digs
///         in the paired TreasureVault, both in proportion to their contribution. A missed target refunds everyone.
contract TreasureLauncher is LauncherBase, Initializable, ReentrancyGuard, IStrategy {
    using SafeTransferLib for address;

    uint256 public constant TOTAL_SUPPLY = 1_000_000 ether;
    uint256 public constant POOL_TOKEN = TOTAL_SUPPLY / 2;
    uint256 public constant BACKER_TOKEN = TOTAL_SUPPLY - POOL_TOKEN;

    address public hub;
    address public vaultFactory;
    address public creator;
    address public quoteToken;
    uint256 public targetRaise;
    uint256 public saleDeadline;
    uint256 public mapCommit;
    bytes32 public launchSalt;
    string public name;
    string public symbol;
    string public meta;

    uint256 public raised;
    mapping(address account => uint256) public contributions;
    mapping(address account => bool) public claimed;

    bool public launching; // true only while the Portal call runs
    bool public launched;
    bool private distributed;
    address public token;
    address public pool;

    error SaleClosed();
    error ZeroAmount();
    error RefundUnavailable();
    error NothingToRefund();
    error NotLaunched();
    error NothingToClaim();
    error BadSaltFee();
    error UnexpectedDistribution();

    event Contributed(address indexed account, uint256 amount);
    event Refunded(address indexed account, uint256 amount);
    event Launched(address indexed token, address indexed pool);
    event Claimed(address indexed account, uint256 amount);

    constructor() {
        _disableInitializers();
    }

    /// @dev Called once by the factory. The launcher locks the salt itself, as the Portal requires.
    function initialize(address hub_, address vaultFactory_, address creator_, TreasureConfig calldata c)
        external
        payable
        initializer
    {
        hub = hub_;
        vaultFactory = vaultFactory_;
        creator = creator_;
        quoteToken = c.quoteToken;
        targetRaise = c.targetRaise;
        saleDeadline = block.timestamp + c.saleDuration;
        mapCommit = c.mapCommit;
        launchSalt = c.salt;
        name = c.name;
        symbol = c.symbol;
        meta = c.meta;

        uint256 fee = IPortal(hub_).SALT_LOCK_FEE();
        if (msg.value != fee) revert BadSaltFee();
        IPortal(hub_).lockSalt{value: fee}(c.salt, uint8(IPortalTypes.LaunchKind.DIRECT_V2_POOL_TAX));
    }

    /// @notice Add to the raise. Only what is still missing is taken, so a tiny front-run cannot make the last
    ///         contribution fail. The contribution that reaches the target launches the token.
    function contribute(uint256 amount) external nonReentrant {
        if (launched || block.timestamp >= saleDeadline) revert SaleClosed();
        if (amount == 0) revert ZeroAmount();
        if (amount > targetRaise - raised) amount = targetRaise - raised;

        raised += amount;
        contributions[msg.sender] += amount;
        emit Contributed(msg.sender, amount);
        quoteToken.safeTransferFrom(msg.sender, address(this), amount);

        if (raised == targetRaise) _launch();
    }

    /// @notice Take a contribution back after the deadline passed without a launch.
    function refund() external nonReentrant {
        if (launched || block.timestamp < saleDeadline) revert RefundUnavailable();
        uint256 amount = contributions[msg.sender];
        if (amount == 0) revert NothingToRefund();
        contributions[msg.sender] = 0;
        raised -= amount;
        emit Refunded(msg.sender, amount);
        quoteToken.safeTransfer(msg.sender, amount);
    }

    /// @notice Collect the caller's share of the backers' half of the supply.
    function claim() external nonReentrant {
        if (!launched) revert NotLaunched();
        uint256 amount = contributions[msg.sender] * BACKER_TOKEN / targetRaise;
        if (amount == 0 || claimed[msg.sender]) revert NothingToClaim();
        claimed[msg.sender] = true;
        emit Claimed(msg.sender, amount);
        token.safeTransfer(msg.sender, amount);
    }

    /// @inheritdoc IStrategy
    /// @dev Portal callback inside the launch: hands over the backers' half of the supply.
    function initializeDistribution(address token_, uint256 amount, bytes calldata, bytes32) external override onlyHub {
        if (!launching || distributed || amount != BACKER_TOKEN) revert UnexpectedDistribution();
        distributed = true;
        token_.safeTransferFrom(msg.sender, address(this), amount);
        emit FlapDistributionInitialized(token_, amount);
    }

    function _launch() private {
        launching = true;
        IPortalTypes.CreatorBuyParams memory noBuy;
        quoteToken.safeApproveWithRetry(hub, targetRaise);
        (address token_, address pool_) = IPortal(hub).launchTaxTokenV2(
            _params(),
            Distribution({
                target: DistributionTarget.EXPLICIT,
                strategy: address(this),
                amount: uint128(BACKER_TOKEN),
                configData: ""
            }),
            noBuy
        );
        launching = false;
        launched = true;
        token = token_;
        pool = pool_;
        emit Launched(token_, pool_);
    }

    function _params() private view returns (IPortalTypes.CreateTaxTokenParams memory p) {
        p.name = name;
        p.symbol = symbol;
        p.meta = meta;
        p.totalSupply = TOTAL_SUPPLY;
        p.salt = launchSalt;
        p.quoteToken = quoteToken;
        p.poolQuote = targetRaise;
        p.poolToken = POOL_TOKEN;
        p.buyTaxRate = 300; // 3%
        p.sellTaxRate = 500; // 5%
        p.taxDuration = 30 days;
        p.antiFarmerDuration = 1 days;
        p.exemptAddrs = new address[](0);
        // All tax goes to the treasure chest.
        p.feeConfigs = new IPortalTypes.FeeConfig[](1);
        p.feeConfigs[0] = IPortalTypes.FeeConfig({
            feeType: IPortalTypes.FeeSlotType.VAULT,
            bps: 10_000,
            configData: abi.encode(
                IPortalTypes.FeeConfigVault({vaultFactory: vaultFactory, vaultData: abi.encode(address(this))})
            )
        });
        (p.extensionID, p.extensionData) = LaunchExtensionHelper.encodeCreator(creator);
    }

    function _getHub() internal view override returns (address) {
        return hub;
    }

    function _description() internal view override returns (LauncherDescription memory d) {
        d.name = name;
        d.symbol = symbol;
        d.quoteToken = quoteToken;
        d.targetRaise = targetRaise;
        d.poolTokenRatio = POOL_TOKEN * 1e18 / TOTAL_SUPPLY;
        d.titleEn = "Hidden treasure launch";
        d.titleZh = unicode"隐藏宝藏发射";
        d.summaryEn = "Backers fund the pool, split half of the supply, and dig a hidden map for the trade tax. A missed target refunds everyone.";
        d.summaryZh = unicode"支持者共同出资建池，分得一半代币，并在隐藏地图上挖掘交易税宝藏。未达目标则全额退款。";
    }
}
