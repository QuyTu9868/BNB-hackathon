// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Initializable} from "solady/utils/Initializable.sol";
import {ReentrancyGuard} from "solady/utils/ReentrancyGuard.sol";
import {LibString} from "solady/utils/LibString.sol";
import {SafeTransferLib} from "solady/utils/SafeTransferLib.sol";
import {DirectLaunchVaultBase} from "src/flap/DirectLaunchVaultBase.sol";
import {VaultUISchema, VaultMethodSchema, FieldDescriptor} from "src/flap/IVaultSchemas.sol";
import {ITreasureLauncher, IDigVerifier} from "src/TreasureTypes.sol";

/// @title TreasureVault
/// @notice Holds a token's trade tax as a treasure chest. Backers of the launch dig cells on a hidden 8x8 map.
///
///         A cell holds treasure when the low 3 bits of Poseidon(secret, seed, cell) are zero (1 in 8 on average).
///         - `secret` is committed before the raise starts, so it cannot be swapped later.
///         - `seed` is a block hash taken after the launch, so nobody can choose where treasure lands.
///         - the prize of a dig is fixed when the cell is dug, so holding an answer back earns nothing.
///         - each dig is answered by a zero-knowledge proof that reveals that one cell and nothing else.
///
///         Trust limit: whoever knows `secret` can compute the whole map once the seed is known.
///         Liveness: a dig with no proof within PROOF_TIMEOUT can be closed by anyone. It pays nothing and the turn
///         is not returned, so a digger gains nothing by withholding a miss. The map server can withhold an answer.
contract TreasureVault is DirectLaunchVaultBase, Initializable, ReentrancyGuard {
    using SafeTransferLib for address;

    uint256 public constant CELLS = 64;
    uint256 public constant DIGS_PER_ROUND = 32;
    uint256 public constant HIT_BPS = 1000; // a hit pays 10% of the chest
    uint256 public constant PROOF_TIMEOUT = 10 minutes;
    uint256 public constant ROUND_DURATION = 1 days;
    /// @dev BN254 scalar field. Public signals must be below it.
    uint256 internal constant FIELD = 21888242871839275222246405745257275088548364400416034343698204186575808495617;

    struct Dig {
        address digger;
        uint64 dugAt;
        bool settled;
        bool hit;
        uint256 prize; // 10% of the chest at the time of the dig
    }

    IDigVerifier public immutable verifier;

    address public taxToken;
    address public launcher;
    address public quoteToken;
    uint256 public targetRaise;
    uint256 public mapCommit;

    uint256 public round;
    uint256 public seedBlock; // the block whose hash becomes the seed
    uint256 public seed; // zero until the island is open
    uint256 public roundStart;
    uint256 public roundDigs;
    uint256 public pendingDigs;

    mapping(uint256 round => mapping(uint256 cell => Dig)) public digs;
    mapping(uint256 round => mapping(address account => uint256)) public digsUsed;

    error ZeroAddress();
    error NativeNotAccepted();
    error IslandClosed();
    error IslandAlreadyOpen();
    error SeedNotReady();
    error BadCell();
    error CellTaken();
    error NoDigsLeft();
    error NothingToSettle();
    error BadProof();
    error ProofStillPossible();
    error RoundNotOver();
    error EmptyChest();

    event SeedRearmed(uint256 indexed round, uint256 seedBlock);
    event IslandOpened(uint256 indexed round, uint256 seed);
    event Dug(uint256 indexed round, uint256 indexed cell, address indexed digger);
    event Settled(uint256 indexed round, uint256 indexed cell, address indexed digger, bool hit, bool timedOut, uint256 paid);
    event PayoutFailed(address indexed digger, uint256 amount);

    constructor(address verifier_) {
        if (verifier_ == address(0)) revert ZeroAddress();
        verifier = IDigVerifier(verifier_);
        _disableInitializers();
    }

    /// @dev Called once by the factory, in the transaction that deploys the clone.
    function initialize(address taxToken_, address launcher_) external initializer {
        if (taxToken_ == address(0) || launcher_ == address(0)) revert ZeroAddress();
        ITreasureLauncher l = ITreasureLauncher(launcher_);
        taxToken = taxToken_;
        launcher = launcher_;
        quoteToken = l.quoteToken();
        targetRaise = l.targetRaise();
        mapCommit = l.mapCommit();
        round = 1;
        seedBlock = block.number + 1;
    }

    /// @dev The tax processor sends an empty call after each ERC-20 payment. The chest is the live token balance,
    ///      so there is nothing to record and repeated calls are harmless.
    receive() external payable {
        if (msg.value != 0) revert NativeNotAccepted();
    }

    /// @notice Fix this round's map from a block hash nobody knew when the round began. Anyone can call it.
    /// @dev A hash is readable for 256 blocks only. If that window was missed, pick a new future block.
    function openIsland() external {
        if (seed != 0) revert IslandAlreadyOpen();
        if (block.number <= seedBlock) revert SeedNotReady();
        bytes32 h = blockhash(seedBlock);
        if (h == 0) {
            seedBlock = block.number + 1;
            emit SeedRearmed(round, seedBlock);
            return;
        }
        uint256 s = uint256(h) % FIELD;
        seed = s == 0 ? 1 : s;
        roundStart = block.timestamp;
        emit IslandOpened(round, seed);
    }

    /// @notice Digs an account gets each round, in proportion to what it put into the raise.
    function digsAllowed(address account) public view returns (uint256) {
        return ITreasureLauncher(launcher).contributions(account) * DIGS_PER_ROUND / targetRaise;
    }

    /// @notice Claim a cell. The answer comes in a second transaction, so nobody can peek before committing.
    function dig(uint256 cell) external {
        if (seed == 0) revert IslandClosed();
        if (cell >= CELLS) revert BadCell();
        Dig storage d = digs[round][cell];
        if (d.digger != address(0)) revert CellTaken();
        if (digsUsed[round][msg.sender] >= digsAllowed(msg.sender)) revert NoDigsLeft();

        uint256 prize = chest() * HIT_BPS / 10_000;
        if (prize == 0) revert EmptyChest();

        d.digger = msg.sender;
        d.prize = prize;
        d.dugAt = uint64(block.timestamp);
        ++digsUsed[round][msg.sender];
        ++roundDigs;
        ++pendingDigs;
        emit Dug(round, cell, msg.sender);
    }

    /// @notice Settle a dig with a proof of what is in that cell. Anyone holding the proof can call it.
    function settle(uint256 cell, bool hit, uint256[2] calldata a, uint256[2][2] calldata b, uint256[2] calldata c)
        external
        nonReentrant
    {
        Dig storage d = _pending(cell);
        if (!verifier.verifyProof(a, b, c, [hit ? uint256(1) : 0, mapCommit, seed, cell])) revert BadProof();
        _settle(d, cell, hit, false);
    }

    /// @notice No proof in time: close the dig so the round can move on. Nothing is paid. Anyone can call it.
    function settleTimeout(uint256 cell) external nonReentrant {
        Dig storage d = _pending(cell);
        if (block.timestamp <= d.dugAt + PROOF_TIMEOUT) revert ProofStillPossible();
        _settle(d, cell, false, true);
    }

    /// @notice Start a new map once every dig is settled and the round is used up or a day old.
    function nextRound() external {
        if (seed == 0) revert IslandClosed();
        if (pendingDigs != 0) revert RoundNotOver();
        if (roundDigs < DIGS_PER_ROUND && block.timestamp < roundStart + ROUND_DURATION) revert RoundNotOver();
        ++round;
        seed = 0;
        roundDigs = 0;
        seedBlock = block.number + 1;
    }

    /// @notice Tax collected and not yet won.
    function chest() public view returns (uint256) {
        return quoteToken.balanceOf(address(this));
    }

    function _pending(uint256 cell) private view returns (Dig storage d) {
        d = digs[round][cell];
        if (d.digger == address(0) || d.settled) revert NothingToSettle();
    }

    function _settle(Dig storage d, uint256 cell, bool hit, bool timedOut) private {
        d.settled = true;
        d.hit = hit;
        --pendingDigs;
        uint256 paid;
        if (hit) {
            // Never more than 10% of what is in the chest now, so earlier payouts cannot be overdrawn.
            uint256 cap = chest() * HIT_BPS / 10_000;
            paid = d.prize < cap ? d.prize : cap;
        }
        // A payout the token refuses (for example a blocked wallet) stays in the chest, so it cannot freeze the round.
        if (paid != 0 && !_tryTransfer(d.digger, paid)) {
            emit PayoutFailed(d.digger, paid);
            paid = 0;
        }
        emit Settled(round, cell, d.digger, hit, timedOut, paid);
    }

    function _tryTransfer(address to, uint256 amount) private returns (bool) {
        (bool ok, bytes memory ret) = quoteToken.call(abi.encodeWithSignature("transfer(address,uint256)", to, amount));
        return ok && (ret.length == 0 || (ret.length >= 32 && abi.decode(ret, (uint256)) == 1));
    }

    /// @inheritdoc DirectLaunchVaultBase
    function description() public view override returns (string memory) {
        return string.concat(
            "TreasureVault: all revenue goes to a chest won by backers of launcher ",
            LibString.toHexStringChecksummed(launcher),
            ", who dig cells on a hidden 8x8 map. No fee and no creator share. A hit pays 10% of the chest as it stood at the dig; a dig left unproven for 10 minutes is closed without a prize. The holder of the map secret can compute the map. Round ",
            LibString.toString(round),
            ", chest ",
            LibString.toString(chest()),
            " wei of the quote token."
        );
    }

    /// @inheritdoc DirectLaunchVaultBase
    function vaultUISchema() public pure override returns (VaultUISchema memory schema) {
        schema.vaultType = "TreasureVault";
        schema.description = "Trade tax fills a chest. Backers dig a hidden map; zero-knowledge proofs answer each dig.";
        schema.methods = new VaultMethodSchema[](4);

        schema.methods[0].name = "chest";
        schema.methods[0].description = "Tax collected and not yet won.";
        schema.methods[0].outputs = new FieldDescriptor[](1);
        schema.methods[0].outputs[0] = FieldDescriptor("amount", "uint256", "Quote token in the chest", 18);

        schema.methods[1].name = "digsAllowed";
        schema.methods[1].description = "Digs an account gets each round.";
        schema.methods[1].inputs = new FieldDescriptor[](1);
        schema.methods[1].inputs[0] = FieldDescriptor("account", "address", "Backer", 0);
        schema.methods[1].outputs = new FieldDescriptor[](1);
        schema.methods[1].outputs[0] = FieldDescriptor("digs", "uint256", "Digs per round", 0);

        schema.methods[2].name = "openIsland";
        schema.methods[2].description = "Fix the map for this round.";
        schema.methods[2].isWriteMethod = true;

        schema.methods[3].name = "dig";
        schema.methods[3].description = "Dig a cell, 0 to 63.";
        schema.methods[3].inputs = new FieldDescriptor[](1);
        schema.methods[3].inputs[0] = FieldDescriptor("cell", "uint256", "Row * 8 + column", 0);
        schema.methods[3].isWriteMethod = true;
    }
}
