// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {LibClone} from "solady/utils/LibClone.sol";
import {DirectLaunchVaultFactoryBase} from "src/flap/DirectLaunchVaultFactoryBase.sol";
import {Distribution} from "src/flap/Distribution.sol";
import {IPortal, IPortalTypes} from "src/flap/IPortal.sol";
import {VaultDataSchema, FieldDescriptor, FactoryPolicy} from "src/flap/IVaultSchemas.sol";
import {TreasureVault} from "src/TreasureVault.sol";
import {ITreasureLauncher} from "src/TreasureTypes.sol";

/// @title TreasureVaultFactory
/// @notice Creates one TreasureVault per launch, only for launchers made by the paired factory.
///         Vaults are plain clones: nobody can upgrade them.
contract TreasureVaultFactory is DirectLaunchVaultFactoryBase {
    address public immutable implementation;
    address public immutable launcherFactory;

    error NotFromLauncherFactory(address launcher);
    error LauncherMismatch(address got);
    error LauncherNotReady(address launcher);
    error QuoteMismatch(address got);
    error UpgradesDisabled();

    event TreasureVaultCreated(address indexed vault, address indexed token, address indexed launcher);

    constructor(address launcherFactory_, address verifier_) {
        if (launcherFactory_ == address(0)) revert ZeroAddress();
        launcherFactory = launcherFactory_;
        implementation = address(new TreasureVault(verifier_));
    }

    /// @inheritdoc DirectLaunchVaultFactoryBase
    function newVault(address token, address creator, uint8 launchKind, bytes calldata launchParams)
        external
        override
        onlyHub
        returns (address vault)
    {
        (IPortalTypes.CreateTaxTokenParams memory p, Distribution memory d, bytes memory vaultData) =
            _validateLaunch(token, creator, launchKind, launchParams);
        _requireNoReserveDistribution(d);

        // `creator` is the contract that called the Portal: our launcher.
        if (IPortal(_getHub()).getLauncher(creator).launcherFactory != launcherFactory) {
            revert NotFromLauncherFactory(creator);
        }
        if (vaultData.length != 32) revert InvalidVaultData();
        address named = abi.decode(vaultData, (address));
        if (named != creator) revert LauncherMismatch(named);

        ITreasureLauncher l = ITreasureLauncher(creator);
        if (!l.launching() || l.raised() != l.targetRaise()) revert LauncherNotReady(creator);
        if (p.quoteToken != l.quoteToken()) revert QuoteMismatch(p.quoteToken);

        vault = LibClone.cloneDeterministic(implementation, bytes32(uint256(uint160(token))));
        TreasureVault(payable(vault)).initialize(token, creator);
        emit TreasureVaultCreated(vault, token, creator);
    }

    /// @inheritdoc DirectLaunchVaultFactoryBase
    function isQuoteTokenSupported(address quoteToken) public pure override returns (bool) {
        return quoteToken != address(0); // ERC-20 only
    }

    /// @inheritdoc DirectLaunchVaultFactoryBase
    function factorySpecVersion() public pure override returns (string memory) {
        return "pl-v1";
    }

    /// @inheritdoc DirectLaunchVaultFactoryBase
    function vaultDataSchema() public pure override returns (VaultDataSchema memory schema) {
        schema.description = "Set by the TreasureLauncher, not by hand.";
        schema.fields = new FieldDescriptor[](1);
        schema.fields[0] = FieldDescriptor("launcher", "address", "The TreasureLauncher that is launching", 0);
    }

    /// @inheritdoc DirectLaunchVaultFactoryBase
    function tokenCreationPolicies() public pure override returns (FactoryPolicy[] memory policies) {
        policies = new FactoryPolicy[](1);
        policies[0] = FactoryPolicy({
            target: "quoteToken",
            operator: "neq",
            value: abi.encode(address(0)),
            description: "ERC-20 quote only."
        });
    }

    function upgradeVaultImplementation(address) external pure override {
        revert UpgradesDisabled();
    }
}
