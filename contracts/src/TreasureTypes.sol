// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

/// @notice Settings a creator passes to `Portal.newLauncher(factory, abi.encode(TreasureConfig))`.
struct TreasureConfig {
    string name;
    string symbol;
    string meta;
    bytes32 salt; // vanity salt: the token address must end in 0x7777
    address quoteToken; // ERC-20 the raise, the pool and the prizes use
    uint256 targetRaise; // the launch runs when exactly this much is raised
    uint256 saleDuration; // seconds
    uint256 mapCommit; // Poseidon(secret): fixes the map secret before anyone contributes
    bytes mapSig; // the map server's signature over this commit, so a creator cannot bring a map they can read
}

/// @notice What the vault reads from the launcher that created it.
interface ITreasureLauncher {
    function launching() external view returns (bool);
    function raised() external view returns (uint256);
    function targetRaise() external view returns (uint256);
    function quoteToken() external view returns (address);
    function mapCommit() external view returns (uint256);
    function contributions(address account) external view returns (uint256);
}

/// @notice Groth16 verifier exported by snarkjs for `circuits/dig.circom`.
/// @dev Public signals, in order: [hit, commit, seed, cell].
interface IDigVerifier {
    function verifyProof(uint256[2] calldata a, uint256[2][2] calldata b, uint256[2] calldata c, uint256[4] calldata s)
        external
        view
        returns (bool);
}
