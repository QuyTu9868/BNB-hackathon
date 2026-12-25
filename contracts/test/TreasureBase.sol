// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Test} from "forge-std/Test.sol";
import {TreasureVault} from "src/TreasureVault.sol";

/// @dev Loads real proofs written by scripts/make-fixtures.mjs.
abstract contract TreasureBase is Test {
    struct Proof {
        uint256 cell;
        uint256[2] a;
        uint256[2][2] b;
        uint256[2] c;
    }

    bytes32 internal fixedHash;
    uint256 internal commit;
    Proof internal hitProof;
    Proof internal missProof;

    function _loadFixtures() internal {
        string memory json = vm.readFile("./test/fixtures/dig.json");
        fixedHash = vm.parseJsonBytes32(json, ".blockhash");
        commit = vm.parseJsonUint(json, ".commit");
        hitProof = _proof(json, ".hit");
        missProof = _proof(json, ".miss");
    }

    function _proof(string memory json, string memory key) private pure returns (Proof memory p) {
        p.cell = vm.parseJsonUint(json, string.concat(key, ".cell"));
        uint256[] memory v = vm.parseJsonUintArray(json, string.concat(key, ".proof"));
        p.a = [v[0], v[1]];
        p.b = [[v[2], v[3]], [v[4], v[5]]];
        p.c = [v[6], v[7]];
    }

    /// @dev Opens the island on the block hash the fixtures were made for.
    function _openIsland(TreasureVault vault) internal {
        uint256 b = vault.seedBlock();
        vm.roll(b + 1);
        vm.setBlockhash(b, fixedHash);
        vault.openIsland();
    }
}
