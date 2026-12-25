// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {LibClone} from "solady/utils/LibClone.sol";
import {ERC20} from "solady/tokens/ERC20.sol";
import {DigVerifier} from "src/DigVerifier.sol";
import {TreasureVault} from "src/TreasureVault.sol";
import {TreasureBase} from "test/TreasureBase.sol";

contract MockUsd is ERC20 {
    mapping(address => bool) public blocked;

    function name() public pure override returns (string memory) {
        return "USD";
    }

    function symbol() public pure override returns (string memory) {
        return "USD";
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function setBlocked(address who) external {
        blocked[who] = true;
    }

    function _beforeTokenTransfer(address, address to, uint256) internal view override {
        require(!blocked[to], "blocked");
    }
}

contract MockLauncher {
    address public quoteToken;
    uint256 public mapCommit;
    uint256 public targetRaise = 3200 ether;
    mapping(address => uint256) public contributions;

    constructor(address quote, uint256 commit) {
        quoteToken = quote;
        mapCommit = commit;
    }

    function set(address who, uint256 amount) external {
        contributions[who] = amount;
    }
}

contract TreasureVaultTest is TreasureBase {
    MockUsd usd;
    MockLauncher launcher;
    TreasureVault vault;
    address me = makeAddr("me");
    address other = makeAddr("other");

    function setUp() public {
        _loadFixtures();
        usd = new MockUsd();
        launcher = new MockLauncher(address(usd), commit);
        launcher.set(me, 3100 ether); // 31 digs
        launcher.set(other, 100 ether); // 1 dig
        TreasureVault impl = new TreasureVault(address(new DigVerifier()));
        vault = TreasureVault(payable(LibClone.clone(address(impl))));
        vault.initialize(address(0xBEEF), address(launcher));
        usd.mint(address(vault), 1000 ether);
    }

    function _settle(Proof memory p, bool hit) internal {
        vault.settle(p.cell, hit, p.a, p.b, p.c);
    }

    function _dig(address who, uint256 cell) internal {
        vm.prank(who);
        vault.dig(cell);
    }

    function test_hitPaysTenPercentToDigger() public {
        _openIsland(vault);
        _dig(me, hitProof.cell);
        vm.prank(other); // anyone may deliver the proof, the prize still goes to the digger
        _settle(hitProof, true);
        assertEq(usd.balanceOf(me), 100 ether);
        assertEq(usd.balanceOf(other), 0);
        assertEq(vault.chest(), 900 ether);
        assertEq(vault.pendingDigs(), 0);
    }

    function test_missPaysNothing() public {
        _openIsland(vault);
        _dig(me, missProof.cell);
        _settle(missProof, false);
        assertEq(usd.balanceOf(me), 0);
        assertEq(vault.chest(), 1000 ether);
    }

    function test_cannotLieEitherWay() public {
        _openIsland(vault);
        _dig(me, missProof.cell);
        _dig(me, hitProof.cell);
        vm.expectRevert(TreasureVault.BadProof.selector);
        _settle(missProof, true);
        vm.expectRevert(TreasureVault.BadProof.selector);
        _settle(hitProof, false);
    }

    function test_proofForAnotherCellIsRefused() public {
        _openIsland(vault);
        _dig(me, missProof.cell);
        vm.expectRevert(TreasureVault.BadProof.selector);
        vault.settle(missProof.cell, true, hitProof.a, hitProof.b, hitProof.c);
    }

    function test_proofForAnotherSeedIsRefused() public {
        uint256 b = vault.seedBlock();
        vm.roll(b + 1);
        vm.setBlockhash(b, keccak256("another block"));
        vault.openIsland();
        _dig(me, hitProof.cell);
        vm.expectRevert(TreasureVault.BadProof.selector);
        _settle(hitProof, true);
    }

    function test_proofForAnotherSecretIsRefused() public {
        MockLauncher l2 = new MockLauncher(address(usd), commit + 1);
        l2.set(me, 3200 ether);
        TreasureVault v2 =
            TreasureVault(payable(LibClone.clone(address(new TreasureVault(address(new DigVerifier()))))));
        v2.initialize(address(0xBEEF), address(l2));
        usd.mint(address(v2), 1 ether);
        _openIsland(v2);
        vm.prank(me);
        v2.dig(hitProof.cell);
        vm.expectRevert(TreasureVault.BadProof.selector);
        v2.settle(hitProof.cell, true, hitProof.a, hitProof.b, hitProof.c);
    }

    function test_noDoubleSettle() public {
        _openIsland(vault);
        _dig(me, hitProof.cell);
        _settle(hitProof, true);
        vm.expectRevert(TreasureVault.NothingToSettle.selector);
        _settle(hitProof, true);
        vm.warp(block.timestamp + 1 days);
        vm.expectRevert(TreasureVault.NothingToSettle.selector);
        vault.settleTimeout(hitProof.cell);
    }

    function test_cannotSettleUndugCell() public {
        _openIsland(vault);
        vm.expectRevert(TreasureVault.NothingToSettle.selector);
        _settle(hitProof, true);
    }

    function test_silenceClosesTheDigAndPaysNothing() public {
        _openIsland(vault);
        _dig(me, missProof.cell);
        vm.warp(block.timestamp + 10 minutes);
        vm.expectRevert(TreasureVault.ProofStillPossible.selector);
        vault.settleTimeout(missProof.cell);
        vm.warp(block.timestamp + 1);
        vault.settleTimeout(missProof.cell);
        assertEq(usd.balanceOf(me), 0);
        assertEq(vault.chest(), 1000 ether);
        assertEq(vault.pendingDigs(), 0);
        assertEq(vault.digsUsed(1, me), 1); // the turn is not returned
    }

    function test_prizeIsFixedAtTheDig() public {
        _openIsland(vault);
        _dig(me, hitProof.cell);
        usd.mint(address(vault), 99_000 ether); // tax keeps arriving while the answer is held back
        _settle(hitProof, true);
        assertEq(usd.balanceOf(me), 100 ether);
    }

    function test_cannotDigAnEmptyChest() public {
        _openIsland(vault);
        deal(address(usd), address(vault), 0);
        vm.expectRevert(TreasureVault.EmptyChest.selector);
        _dig(me, 0);
    }

    function test_digLimits() public {
        vm.expectRevert(TreasureVault.IslandClosed.selector);
        _dig(me, 0);
        _openIsland(vault);
        _dig(other, 0);
        vm.expectRevert(TreasureVault.NoDigsLeft.selector);
        _dig(other, 1);
        vm.expectRevert(TreasureVault.CellTaken.selector);
        _dig(me, 0);
        vm.expectRevert(TreasureVault.BadCell.selector);
        _dig(me, 64);
        vm.expectRevert(TreasureVault.NoDigsLeft.selector);
        _dig(makeAddr("stranger"), 2);
    }

    function test_seedWaitsAndRearms() public {
        vm.expectRevert(TreasureVault.SeedNotReady.selector);
        vault.openIsland();
        uint256 b = vault.seedBlock();
        vm.roll(b + 300); // hash no longer readable
        vault.openIsland();
        assertEq(vault.seed(), 0);
        assertEq(vault.seedBlock(), b + 301);
        _openIsland(vault);
        assertGt(vault.seed(), 0);
        vm.expectRevert(TreasureVault.IslandAlreadyOpen.selector);
        vault.openIsland();
    }

    function test_nextRoundNeedsEveryDigSettled() public {
        _openIsland(vault);
        _dig(me, missProof.cell);
        vm.warp(block.timestamp + 1 days);
        vm.expectRevert(TreasureVault.RoundNotOver.selector);
        vault.nextRound();
        _settle(missProof, false);
        vault.nextRound();
        assertEq(vault.round(), 2);
        _openIsland(vault);
        _dig(me, missProof.cell); // the same cell is free again
    }

    function test_nextRoundTooEarly() public {
        _openIsland(vault);
        vm.expectRevert(TreasureVault.RoundNotOver.selector);
        vault.nextRound();
    }

    function test_fullRoundCanEndAtOnce() public {
        _openIsland(vault);
        for (uint256 i; i < 31; ++i) {
            _dig(me, i);
        }
        _dig(other, 31);
        vm.warp(block.timestamp + 10 minutes + 1);
        for (uint256 i; i < 32; ++i) {
            vault.settleTimeout(i);
        }
        vault.nextRound();
        assertGt(vault.chest(), 0);
    }

    function test_blockedWalletCannotFreezeTheRound() public {
        _openIsland(vault);
        usd.setBlocked(me);
        _dig(me, hitProof.cell);
        _settle(hitProof, true);
        assertEq(vault.pendingDigs(), 0);
        assertEq(vault.chest(), 1000 ether);
    }

    function test_pingIsHarmlessAndBnbIsRefused() public {
        (bool ok,) = address(vault).call("");
        assertTrue(ok);
        vm.deal(address(this), 1);
        (ok,) = address(vault).call{value: 1}("");
        assertFalse(ok);
    }

    function test_cannotInitializeTwice() public {
        vm.expectRevert();
        vault.initialize(address(1), address(launcher));
    }

    function testFuzz_digsNeverExceedTheRound(uint96 x, uint96 y) public {
        uint256 total = uint256(x) + y;
        vm.assume(total > 0);
        MockLauncher l = new MockLauncher(address(usd), commit);
        l.set(me, x);
        l.set(other, y);
        vm.mockCall(address(l), abi.encodeWithSignature("targetRaise()"), abi.encode(total));
        TreasureVault v =
            TreasureVault(payable(LibClone.clone(address(new TreasureVault(address(vault.verifier()))))));
        v.initialize(address(0xBEEF), address(l));
        assertLe(v.digsAllowed(me) + v.digsAllowed(other), 32);
    }
}
