import { parseAbi } from "viem";

export const portalAbi = parseAbi([
  "struct LauncherRecord { address launcherFactory; }",
  "function SALT_LOCK_FEE() view returns (uint256)",
  "function newLauncher(address launcherFactory, bytes data) payable returns (address)",
  "function getLauncher(address launcher) view returns (LauncherRecord)",
  "function getLaunchVault(address token) view returns (address vault, address vaultFactory)",
  "error BadMapSignature()",
]);

export const launcherFactoryAbi = parseAbi([
  "event TreasureLauncherCreated(address indexed launcher, address indexed creator, uint256 mapCommit)",
]);

export const launcherAbi = parseAbi([
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function creator() view returns (address)",
  "function launchSalt() view returns (bytes32)",
  "function mapCommit() view returns (uint256)",
  "function targetRaise() view returns (uint256)",
  "function raised() view returns (uint256)",
  "function saleDeadline() view returns (uint256)",
  "function launched() view returns (bool)",
  "function token() view returns (address)",
  "function contributions(address) view returns (uint256)",
  "function claimed(address) view returns (bool)",
  "function contribute(uint256 amount)",
  "function refund()",
  "function claim()",
  "error SaleClosed()",
  "error ZeroAmount()",
  "error RefundUnavailable()",
  "error NothingToRefund()",
  "error NothingToClaim()",
]);

export const vaultAbi = parseAbi([
  "function round() view returns (uint256)",
  "function seed() view returns (uint256)",
  "function seedBlock() view returns (uint256)",
  "function roundStart() view returns (uint256)",
  "function roundDigs() view returns (uint256)",
  "function pendingDigs() view returns (uint256)",
  "function chest() view returns (uint256)",
  "function digsAllowed(address) view returns (uint256)",
  "function digsUsed(uint256 round, address account) view returns (uint256)",
  "function digs(uint256 round, uint256 cell) view returns (address digger, uint64 dugAt, bool settled, bool hit, uint256 prize)",
  "function openIsland()",
  "function dig(uint256 cell)",
  "function settle(uint256 cell, bool hit, uint256[2] a, uint256[2][2] b, uint256[2] c)",
  "function settleTimeout(uint256 cell)",
  "function nextRound()",
  "event Settled(uint256 indexed round, uint256 indexed cell, address indexed digger, bool hit, bool timedOut, uint256 paid)",
  "error IslandClosed()",
  "error IslandAlreadyOpen()",
  "error SeedNotReady()",
  "error BadCell()",
  "error CellTaken()",
  "error NoDigsLeft()",
  "error NothingToSettle()",
  "error BadProof()",
  "error ProofStillPossible()",
  "error RoundNotOver()",
  "error EmptyChest()",
]);

export const tokenAbi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function mint(address to, uint256 amount)",
  "function taxProcessor() view returns (address)",
]);

export const taxProcessorAbi = parseAbi(["function dispatch()"]);

export const routerAbi = parseAbi([
  "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[])",
  "function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline)",
]);

export const multicallAbi = parseAbi(["function getCurrentBlockTimestamp() view returns (uint256)"]);
