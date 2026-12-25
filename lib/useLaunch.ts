"use client";
import { isAddressEqual, zeroAddress, type Address } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import type { CellState } from "@/components/IslandMap";
import { launcherAbi, multicallAbi, portalAbi, tokenAbi, vaultAbi } from "./abi";
import { CELLS, chain, LAUNCHER_FACTORY, MULTICALL, PORTAL, ROUTER, USD } from "./config";

const REFRESH = 3000;
const chainId = chain.id;

/** Everything the launch page shows, read from the chain and refreshed every few seconds. */
export function useLaunch(launcher: Address) {
  const { address } = useAccount();
  const me = address ?? zeroAddress;
  const l = { address: launcher, abi: launcherAbi, chainId } as const;

  const base = useReadContracts({
    allowFailure: false,
    query: { refetchInterval: REFRESH },
    contracts: [
      { ...l, functionName: "name" },
      { ...l, functionName: "symbol" },
      { ...l, functionName: "targetRaise" },
      { ...l, functionName: "raised" },
      { ...l, functionName: "saleDeadline" },
      { ...l, functionName: "launched" },
      { ...l, functionName: "token" },
      { ...l, functionName: "contributions", args: [me] },
      { ...l, functionName: "claimed", args: [me] },
      { address: USD, abi: tokenAbi, chainId, functionName: "balanceOf", args: [me] },
      { address: MULTICALL, abi: multicallAbi, chainId, functionName: "getCurrentBlockTimestamp" },
    ],
  });
  const origin = useReadContracts({
    allowFailure: false,
    contracts: [{ address: PORTAL, abi: portalAbi, chainId, functionName: "getLauncher", args: [launcher] }],
  });
  const ours = origin.data && isAddressEqual(origin.data[0].launcherFactory, LAUNCHER_FACTORY);
  const token = base.data?.[6];
  const launched = !!base.data?.[5];

  const market = useReadContracts({
    allowFailure: false,
    query: { enabled: launched, refetchInterval: REFRESH },
    contracts: [
      { address: token!, abi: tokenAbi, chainId, functionName: "balanceOf", args: [me] },
      { address: token!, abi: tokenAbi, chainId, functionName: "taxProcessor" },
      { address: PORTAL, abi: portalAbi, chainId, functionName: "getLaunchVault", args: [token!] },
      { address: token!, abi: tokenAbi, chainId, functionName: "allowance", args: [me, ROUTER] },
    ],
  });
  const vault = market.data?.[2][0];
  const v = { address: vault!, abi: vaultAbi, chainId } as const;
  const game = useReadContracts({
    allowFailure: false,
    query: { enabled: !!vault, refetchInterval: REFRESH },
    contracts: [
      { ...v, functionName: "round" },
      { ...v, functionName: "seed" },
      { ...v, functionName: "roundStart" },
      { ...v, functionName: "roundDigs" },
      { ...v, functionName: "pendingDigs" },
      { ...v, functionName: "chest" },
      { ...v, functionName: "digsAllowed", args: [me] },
    ],
  });
  const round = game.data?.[0];
  const cells = useReadContracts({
    allowFailure: false,
    query: { enabled: round !== undefined, refetchInterval: REFRESH },
    contracts: Array.from({ length: CELLS }, (_, i) => ({ ...v, functionName: "digs", args: [round!, BigInt(i)] }) as const),
  });
  const used = useReadContracts({
    allowFailure: false,
    query: { enabled: round !== undefined, refetchInterval: REFRESH },
    contracts: [{ ...v, functionName: "digsUsed", args: [round!, me] }],
  });

  const b = base.data;
  const g = game.data;
  return {
    ours,
    failed: base.isError || origin.isError,
    launch: b && {
      name: b[0], symbol: b[1], target: b[2], raised: b[3], deadline: b[4], launched,
      token: b[6], share: b[7], claimed: b[8], usd: b[9], now: b[10],
    },
    market: launched && market.data ? { tokens: market.data[0], taxProcessor: market.data[1] } : undefined,
    game: launched && vault && g && cells.data ? {
      vault, round: g[0], seed: g[1], roundStart: g[2], roundDigs: g[3], pendingDigs: g[4], chest: g[5],
      digsLeft: g[6] - (used.data?.[0] ?? 0n),
      cells: cells.data.map(([digger, dugAt, settled, hit]) => ({
        state: (digger === zeroAddress ? "empty" : !settled ? "pending" : hit ? "hit" : "miss") as CellState,
        mine: !!address && isAddressEqual(digger, address),
        dugAt,
      })),
    } : undefined,
  };
}
export type LaunchData = ReturnType<typeof useLaunch>;
