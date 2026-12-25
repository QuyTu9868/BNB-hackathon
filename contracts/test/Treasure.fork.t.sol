// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {IPortal} from "src/flap/IPortal.sol";
import {LaunchVaultAddresses} from "src/flap/LaunchVaultAddresses.sol";
import {DigVerifier} from "src/DigVerifier.sol";
import {TreasureConfig} from "src/TreasureTypes.sol";
import {TreasureLauncher} from "src/TreasureLauncher.sol";
import {TreasureLauncherFactory} from "src/TreasureLauncherFactory.sol";
import {TreasureVault} from "src/TreasureVault.sol";
import {TreasureVaultFactory} from "src/TreasureVaultFactory.sol";
import {TreasureBase} from "test/TreasureBase.sol";

interface IUsd {
    function mint(address to, uint256 amount) external;
    function approve(address spender, uint256 amount) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}

interface IRouter {
    function swapExactTokensForTokensSupportingFeeOnTransferTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external;
}

interface ITaxToken {
    function taxProcessor() external view returns (address);
}

interface ITaxProcessor {
    function dispatch() external;
}

/// @notice The whole demo with ONE wallet against the real Flap Portal on a fork of BNB testnet. Nothing is mocked
///         and no admin help is used. Only the seed block hash is fixed, so that the prepared proofs match.
contract TreasureForkTest is TreasureBase {
    address constant USD = 0x190C989D5665a0e404B444b53CAE9AbCfb600157; // Flap's open-mint test USD
    address constant ROUTER = 0xc9D63ddCB9549578057EAB6A83a543DdFEE2b8c3;
    address constant TOKEN_IMPL = 0x7777c57ff7dc441c1715b2e36fa581c48B782222;
    uint256 constant TARGET = 3000 ether;
    uint256 constant MAP_KEY = 0xA11CE; // test-only map server key

    address me = address(uint160(0xC0DE0099));
    address portal;
    TreasureLauncherFactory launcherFactory;
    TreasureVaultFactory vaultFactory;

    function setUp() public {
        string memory rpc = vm.envOr("BSC_TESTNET_RPC_URL", string(""));
        if (bytes(rpc).length == 0) {
            vm.skip(true);
            return;
        }
        vm.createSelectFork(rpc);
        _loadFixtures();
        portal = LaunchVaultAddresses.hub();
        vm.deal(me, 0.1 ether); // a small faucet balance
        vm.startPrank(me);
        DigVerifier verifier = new DigVerifier();
        address predicted = vm.computeCreateAddress(me, vm.getNonce(me) + 1);
        vaultFactory = new TreasureVaultFactory(predicted, address(verifier));
        launcherFactory = new TreasureLauncherFactory(address(vaultFactory), vm.addr(MAP_KEY));
        assertEq(address(launcherFactory), predicted);
        IUsd(USD).mint(me, 100_000 ether);
        vm.stopPrank();
    }

    /// @dev Mines a salt whose token address ends in 0x7777. The Portal deploys standard ERC-1167 clones; solady's
    ///      LibClone uses slightly different bytecode and would predict the wrong address.
    function _salt() internal view returns (bytes32 salt) {
        bytes32 start = keccak256(abi.encode(block.number, "treasure"));
        bytes32 codeHash = keccak256(
            abi.encodePacked(
                hex"3d602d80600a3d3981f3363d3d373d3d3d363d73", TOKEN_IMPL, hex"5af43d82803e903d91602b57fd5bf3"
            )
        );
        bytes memory packed = abi.encodePacked(bytes1(0xff), portal, bytes32(0), codeHash);
        for (uint256 i;; ++i) {
            uint256 predicted;
            assembly ("memory-safe") {
                mstore(0x00, start)
                mstore(0x20, i)
                salt := keccak256(0x00, 0x40)
                mstore(add(packed, 0x35), salt)
                predicted := keccak256(add(packed, 0x20), 85)
            }
            if (uint16(predicted) == 0x7777) return salt;
        }
    }

    function _config(uint256 target, uint256 signerKey) internal view returns (TreasureConfig memory c) {
        c = TreasureConfig("Hidden Treasure", "DIG", "ipfs://demo", _salt(), USD, target, 1 days, commit, "");
        bytes32 h = keccak256(abi.encode(block.chainid, address(launcherFactory), me, c.salt, c.mapCommit));
        (uint8 v, bytes32 r, bytes32 s) =
            vm.sign(signerKey, keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", h)));
        c.mapSig = abi.encodePacked(r, s, v);
    }

    function _create(uint256 target) internal returns (TreasureLauncher l) {
        TreasureConfig memory c = _config(target, MAP_KEY);
        uint256 fee = IPortal(portal).SALT_LOCK_FEE();
        vm.prank(me);
        l = TreasureLauncher(IPortal(portal).newLauncher{value: fee}(address(launcherFactory), abi.encode(c)));
        vm.prank(me);
        IUsd(USD).approve(address(l), type(uint256).max);
    }

    function _swap(address from, address to, uint256 amount) internal {
        address[] memory path = new address[](2);
        (path[0], path[1]) = (from, to);
        IUsd(from).approve(ROUTER, amount);
        IRouter(ROUTER).swapExactTokensForTokensSupportingFeeOnTransferTokens(amount, 0, path, me, block.timestamp);
    }

    function test_oneWalletFullStory() public {
        TreasureLauncher l = _create(TARGET);
        vm.prank(me);
        l.contribute(TARGET);
        assertTrue(l.launched());

        vm.prank(me);
        l.claim();
        address token = l.token();
        assertEq(IUsd(token).balanceOf(me), 500_000 ether);
        vm.expectRevert(TreasureLauncher.NothingToClaim.selector);
        vm.prank(me);
        l.claim();

        (address v, address f) = IPortal(portal).getLaunchVault(token);
        assertEq(f, address(vaultFactory));
        TreasureVault vault = TreasureVault(payable(v));

        // Trade until tax reaches the chest.
        vm.warp(block.timestamp + 601);
        uint256 trades;
        vm.startPrank(me);
        _swap(USD, token, 2000 ether);
        while (vault.chest() == 0 && trades < 40) {
            ++trades;
            _swap(token, USD, IUsd(token).balanceOf(me) / 10);
            ITaxProcessor(ITaxToken(token).taxProcessor()).dispatch();
        }
        vm.stopPrank();
        uint256 chest = vault.chest();
        emit log_named_uint("sells needed before the chest fills", trades);
        emit log_named_decimal_uint("chest (test USD)", chest, 18);
        assertGt(chest, 0);

        _openIsland(vault);
        assertEq(vault.digsAllowed(me), 32);
        vm.startPrank(me);
        vault.dig(missProof.cell);
        vault.settle(missProof.cell, false, missProof.a, missProof.b, missProof.c);
        vault.dig(hitProof.cell);
        uint256 before = IUsd(USD).balanceOf(me);
        vault.settle(hitProof.cell, true, hitProof.a, hitProof.b, hitProof.c);
        vm.stopPrank();
        assertEq(IUsd(USD).balanceOf(me) - before, chest / 10);
        emit log_named_decimal_uint("prize (test USD)", chest / 10, 18);
    }

    function test_missedTargetRefunds() public {
        TreasureLauncher l = _create(TARGET);
        uint256 before = IUsd(USD).balanceOf(me);
        vm.startPrank(me);
        l.contribute(1000 ether);
        vm.expectRevert(TreasureLauncher.RefundUnavailable.selector);
        l.refund();
        vm.warp(block.timestamp + 1 days);
        vm.expectRevert(TreasureLauncher.SaleClosed.selector);
        l.contribute(1);
        l.refund();
        vm.expectRevert(TreasureLauncher.NothingToRefund.selector);
        l.refund();
        vm.stopPrank();
        assertEq(IUsd(USD).balanceOf(me), before);
    }

    function test_onlyThePortalCanCreate() public {
        vm.expectRevert();
        launcherFactory.newLauncher(me, "");
        vm.expectRevert();
        vaultFactory.newVault(address(1), me, 0, "");
    }

    function test_overfillTakesOnlyWhatIsMissing() public {
        TreasureLauncher l = _create(TARGET);
        uint256 before = IUsd(USD).balanceOf(me);
        vm.startPrank(me);
        l.contribute(1); // a front-run of 1 wei
        l.contribute(TARGET);
        vm.stopPrank();
        assertTrue(l.launched());
        assertEq(before - IUsd(USD).balanceOf(me), TARGET);
        assertEq(l.contributions(me), TARGET);
    }

    function test_refusesAMapTheServerDidNotSign() public {
        TreasureConfig memory c = _config(TARGET, 0xBAD);
        uint256 fee = IPortal(portal).SALT_LOCK_FEE();
        vm.prank(me);
        vm.expectRevert();
        IPortal(portal).newLauncher{value: fee}(address(launcherFactory), abi.encode(c));
    }

    function test_smallestTarget() public {
        TreasureLauncher l = _create(1500 ether);
        vm.prank(me);
        l.contribute(1500 ether);
        assertTrue(l.launched());
    }
}
