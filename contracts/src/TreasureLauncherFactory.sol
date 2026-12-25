// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {LibClone} from "solady/utils/LibClone.sol";
import {ECDSA} from "solady/utils/ECDSA.sol";
import {LauncherFactoryBase} from "src/flap/LauncherFactoryBase.sol";
import {LauncherDataSchema, FieldDescriptor} from "src/flap/IVaultSchemas.sol";
import {TreasureLauncher} from "src/TreasureLauncher.sol";
import {TreasureConfig} from "src/TreasureTypes.sol";

/// @title TreasureLauncherFactory
/// @notice Creates TreasureLaunchers when called through `Portal.newLauncher`. Launchers cannot be upgraded.
contract TreasureLauncherFactory is LauncherFactoryBase {
    uint256 public constant MAX_SALE_DURATION = 30 days;
    uint256 internal constant FIELD = 21888242871839275222246405745257275088548364400416034343698204186575808495617;

    address public immutable implementation;
    address public immutable vaultFactory;
    address public immutable mapSigner; // the map server: only commits it signed are accepted

    error ZeroAddress();
    error InvalidData();
    error InvalidConfig();
    error UpgradesDisabled();
    error BadMapSignature();

    event TreasureLauncherCreated(address indexed launcher, address indexed creator, uint256 mapCommit);

    constructor(address vaultFactory_, address mapSigner_) {
        if (vaultFactory_ == address(0) || mapSigner_ == address(0)) revert ZeroAddress();
        vaultFactory = vaultFactory_;
        mapSigner = mapSigner_;
        implementation = address(new TreasureLauncher());
    }

    function _newLauncher(address creator, bytes calldata data) internal override returns (address launcher) {
        TreasureConfig memory c = abi.decode(data, (TreasureConfig));
        if (keccak256(abi.encode(c)) != keccak256(data)) revert InvalidData(); // reject trailing bytes
        if (
            bytes(c.name).length == 0 || bytes(c.name).length > 64 || bytes(c.symbol).length == 0
                || bytes(c.symbol).length > 16 || c.salt == 0 || c.quoteToken == address(0) || c.targetRaise == 0
                || c.targetRaise > type(uint128).max || c.saleDuration == 0 || c.saleDuration > MAX_SALE_DURATION
                || c.mapCommit == 0 || c.mapCommit >= FIELD
        ) revert InvalidConfig();

        bytes32 digest = ECDSA.toEthSignedMessageHash(
            keccak256(abi.encode(block.chainid, address(this), creator, c.salt, c.mapCommit))
        );
        if (ECDSA.tryRecover(digest, c.mapSig) != mapSigner) revert BadMapSignature();

        launcher = LibClone.cloneDeterministic(implementation, keccak256(abi.encode(creator, c.salt)));
        TreasureLauncher(launcher).initialize{value: msg.value}(_getHub(), vaultFactory, creator, c);
        emit TreasureLauncherCreated(launcher, creator, c.mapCommit);
    }

    function launcherDataSchema() external pure override returns (LauncherDataSchema memory schema) {
        schema.description = "Raise an ERC-20 target, launch, then let backers dig a hidden map for the trade tax.";
        schema.fields = new FieldDescriptor[](9);
        schema.fields[0] = FieldDescriptor("name", "string", "Token name", 0);
        schema.fields[1] = FieldDescriptor("symbol", "string", "Token symbol", 0);
        schema.fields[2] = FieldDescriptor("meta", "string", "Metadata URI", 0);
        schema.fields[3] = FieldDescriptor("salt", "bytes32", "Vanity-mined launch salt", 0);
        schema.fields[4] = FieldDescriptor("quoteToken", "address", "ERC-20 enabled on Pool Launch", 0);
        schema.fields[5] = FieldDescriptor("targetRaise", "uint256", "Raise target", 18);
        schema.fields[6] = FieldDescriptor("saleDuration", "uint256", "Seconds, 30 days at most", 0);
        schema.fields[7] = FieldDescriptor("mapCommit", "uint256", "Poseidon hash of the map secret", 0);
        schema.fields[8] = FieldDescriptor("mapSig", "bytes", "Map server signature over the commit", 0);
    }

    function upgradeVaultImplementation(address) external pure override {
        revert UpgradesDisabled();
    }
}
