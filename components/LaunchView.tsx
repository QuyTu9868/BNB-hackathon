"use client";
import { useEffect, useState } from "react";
import { simulateCalls } from "viem/actions";
import { isAddressEqual, parseEventLogs, parseUnits, type Address } from "viem";
import { useAccount, useConfig, useReadContract } from "wagmi";
import { getBlockNumber, getPublicClient, readContract } from "wagmi/actions";
import { launcherAbi, routerAbi, taxProcessorAbi, tokenAbi, vaultAbi } from "@/lib/abi";
import { CELLS, chain, DIGS_PER_ROUND, PROOF_TIMEOUT, ROUND_DURATION, ROUTER, USD } from "@/lib/config";
import { cellName, parseAmount, show } from "@/lib/format";
import { useLaunch, type LaunchData } from "@/lib/useLaunch";
import { IslandMap } from "./IslandMap";
import { useLang } from "./Providers";
import { FriendlyError, TxButton, useTx, type TxTools } from "./TxProvider";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Launch = NonNullable<LaunchData["launch"]>;
type Market = NonNullable<LaunchData["market"]>;
type Game = NonNullable<LaunchData["game"]>;

export function LaunchView({ launcher }: { launcher: Address }) {
  const { t } = useLang();
  const { ours, failed, launch, market, game } = useLaunch(launcher);
  if (ours === false) return <main className="page"><p className="notice">{t.notOurs}</p></main>;
  if (!launch || !ours) return <main className="page"><p className="notice">{failed ? t.loadFailed : t.loading}</p></main>;

  return (
    <main className="page launch">
      <div className="title">
        <h1>{launch.name}</h1>
        <p>{launch.symbol}</p>
      </div>
      {game ? <Island launch={launch} game={game} launcher={launcher} /> : (
        <section className="map-area">
          <IslandMap cells={Array(CELLS).fill("empty")} veil={launch.launched ? t.loading : t.afterLaunch} />
        </section>
      )}
      <aside className="side">
        {game && <Chest game={game} />}
        {!launch.launched && <Raise launch={launch} launcher={launcher} />}
        {launch.launched && !launch.claimed && launch.share > 0n && <Claim launch={launch} launcher={launcher} />}
        {market && <Trade launch={launch} market={market} />}
        <details>
          <summary>{t.legend}</summary>
          <p>{t.legendBody}</p>
        </details>
      </aside>
    </main>
  );
}

/** Asks for an exact token allowance only when the current one is too small. */
function useApproval() {
  const { t } = useLang();
  const { address } = useAccount();
  const config = useConfig();
  return async (send: TxTools["send"], token: Address, spender: Address, amount: bigint) => {
    const allowed = await readContract(config, {
      address: token, abi: tokenAbi, functionName: "allowance", args: [address!, spender], chainId: chain.id,
    });
    if (allowed < amount) {
      await send(t.tx.approve, { address: token, abi: tokenAbi, functionName: "approve", args: [spender, amount] });
    }
  };
}

function GetUsd({ launch }: { launch: Launch }) {
  const { t, lang } = useLang();
  const { run } = useTx();
  const { address } = useAccount();
  if (!address) return null;
  const mint = () =>
    run(async ({ send }) => {
      await send(t.tx.mint, { address: USD, abi: tokenAbi, functionName: "mint", args: [address, parseUnits("10000", 18)] });
    });
  return (
    <div className="row">
      <span>{t.usdBalance}: <b data-testid="usd">{show(launch.usd, lang)}</b></span>
      <TxButton quiet onClick={mint} testId="mint">{t.getUsd}</TxButton>
    </div>
  );
}

function Raise({ launch, launcher }: { launch: Launch; launcher: Address }) {
  const { t, lang } = useLang();
  const { run } = useTx();
  const { address } = useAccount();
  const approve = useApproval();
  const [text, setText] = useState("");
  const left = launch.target - launch.raised;
  const amount = parseAmount(text);

  if (launch.now >= launch.deadline) {
    const refund = () =>
      run(async ({ send }) => {
        await send(t.tx.refund, { address: launcher, abi: launcherAbi, functionName: "refund" });
      });
    const empty = !!address && launch.share === 0n;
    return (
      <section className="panel">
        <h2>{t.step.back}</h2>
        <p>{empty ? t.closedNoShare : t.missed}</p>
        {!empty && <TxButton onClick={refund} testId="refund">{t.refund}</TxButton>}
      </section>
    );
  }

  const back = () =>
    run(async ({ send }) => {
      await approve(send, USD, launcher, amount!);
      await send(t.tx.back, { address: launcher, abi: launcherAbi, functionName: "contribute", args: [amount!] });
      setText("");
    });
  const short = !!address && !!amount && amount > launch.usd;
  // Digs this wallet would hold after backing, so a small amount is not a surprise.
  const total = launch.share + (amount && amount < left ? amount : amount ? left : 0n);
  const digs = (total * DIGS_PER_ROUND) / launch.target;
  return (
    <section className="panel">
      <h2>{t.step.back}</h2>
      <p>{t.raised(show(launch.raised, lang), show(launch.target, lang))}</p>
      <progress value={Number(launch.raised / 10n ** 12n)} max={Number(launch.target / 10n ** 12n)} />
      <p className="hint">
        {t.closes} {new Date(Number(launch.deadline) * 1000).toLocaleString(lang === "vi" ? "vi-VN" : "en-US")}
        {launch.share > 0n && <> · {t.yourShare} {show(launch.share, lang)}</>}
      </p>
      <GetUsd launch={launch} />
      <label>
        {t.amount}
        <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} data-testid="back-amount" />
      </label>
      <button type="button" className="link" onClick={() => setText(String(left / 10n ** 18n) + fraction(left))}>{t.fillRest}</button>
      {amount ? <p className="hint">{digs > 0n ? t.digsFor(String(digs)) : t.noDigsFor(show((launch.target + DIGS_PER_ROUND - 1n) / DIGS_PER_ROUND, lang))}</p> : null}
      {short && <p className="error">{t.notEnough}</p>}
      <TxButton onClick={back} disabled={!amount || amount > left || short} testId="back">{t.back}</TxButton>
    </section>
  );
}
const fraction = (v: bigint) => {
  const f = (v % 10n ** 18n).toString().padStart(18, "0").replace(/0+$/, "");
  return f && "." + f;
};

function Claim({ launch, launcher }: { launch: Launch; launcher: Address }) {
  const { t } = useLang();
  const { run } = useTx();
  const claim = () =>
    run(async ({ send }) => {
      await send(t.tx.claim, { address: launcher, abi: launcherAbi, functionName: "claim" });
    });
  return (
    <section className="panel">
      <h2>{t.step.claim}</h2>
      <TxButton onClick={claim} testId="claim">{t.claim(launch.symbol)}</TxButton>
    </section>
  );
}

function Trade({ launch, market }: { launch: Launch; market: Market }) {
  const { t, lang } = useLang();
  const { run } = useTx();
  const { address } = useAccount();
  const approve = useApproval();
  const config = useConfig();
  const [selling, setSelling] = useState(false);
  const [text, setText] = useState("");
  const amount = parseAmount(text);
  const [from, to] = selling ? [launch.token, USD] : [USD, launch.token];
  const balance = selling ? market.tokens : launch.usd;
  const quote = useReadContract({
    address: ROUTER, abi: routerAbi, functionName: "getAmountsOut", args: [amount ?? 0n, [from, to]], chainId: chain.id,
    query: { enabled: !!amount, refetchInterval: 3000 },
  });
  const out = amount && quote.data ? (quote.data[1] * (selling ? 95n : 97n)) / 100n : undefined;
  const short = !!address && !!amount && amount > balance;

  const swap = () =>
    run(async ({ send }) => {
      await approve(send, from, ROUTER, amount!);
      const call = (min: bigint) => ({
        address: ROUTER, abi: routerAbi, functionName: "swapExactTokensForTokensSupportingFeeOnTransferTokens",
        args: [amount!, min, [from, to], address!, launch.now + 1200n],
      }) as const;
      // A Flap token may sell its collected tax inside this same trade, so only a dry run tells what arrives.
      const balanceOf = { to, abi: tokenAbi, functionName: "balanceOf", args: [address!] } as const;
      const { address: router, ...dry } = call(0n);
      const { results } = await simulateCalls(getPublicClient(config, { chainId: chain.id })!, {
        account: address!, calls: [balanceOf, { to: router, ...dry }, balanceOf],
      });
      if (results[1].error) throw results[1].error;
      const got = (results[2].result as bigint) - (results[0].result as bigint);
      await send(t.tx.swap, call((got * 95n) / 100n)); // accepts a 5% price move
      setText("");
    });
  const sweep = () =>
    run(async ({ send }) => {
      await send(t.tx.sweep, { address: market.taxProcessor, abi: taxProcessorAbi, functionName: "dispatch" });
    });
  return (
    <section className="panel">
      <h2>{t.step.trade}</h2>
      <GetUsd launch={launch} />
      <div className="tabs">
        <button type="button" aria-pressed={!selling} onClick={() => (setSelling(false), setText(""))}>{t.buy}</button>
        <button type="button" aria-pressed={selling} onClick={() => (setSelling(true), setText(""))} data-testid="sell-tab">{t.sell}</button>
        <span>{show(market.tokens, lang)} {launch.symbol}</span>
      </div>
      <label>
        {t.amount} ({selling ? launch.symbol : "USD"})
        <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} data-testid="trade-amount" />
      </label>
      {out !== undefined && <p className="hint">{t.receive} {show(out, lang)} {selling ? "USD" : launch.symbol}</p>}
      {short && <p className="error">{t.notEnough}</p>}
      <TxButton onClick={swap} disabled={!amount || !out || short} testId="swap">
        {selling ? t.sell : t.buy} {launch.symbol}
      </TxButton>
      <p className="hint">{t.tradeHint}</p>
      <TxButton quiet onClick={sweep} testId="sweep">{t.sweep}</TxButton>
      <p className="hint">{t.sweepHint}</p>
    </section>
  );
}

function Chest({ game }: { game: Game }) {
  const { t, lang } = useLang();
  const { address } = useAccount();
  return (
    <section className="chest">
      <p>{t.chest}</p>
      <p className="big" data-testid="chest">{show(game.chest, lang)} <small>USD</small></p>
      <p>{t.perHit}</p>
      <dl>
        <div><dt>{t.round}</dt><dd>{String(game.round)}</dd></div>
        {address && <div><dt>{t.digsLeft}</dt><dd data-testid="digs-left">{String(game.digsLeft)}</dd></div>}
      </dl>
    </section>
  );
}

function Island({ launch, game, launcher }: { launch: Launch; game: Game; launcher: Address }) {
  const { t, lang } = useLang();
  const { run, busy } = useTx();
  const { address, chainId } = useAccount();
  const config = useConfig();
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => setPicked(null), [game.round]);
  const vault = { address: game.vault, abi: vaultAbi } as const;
  const isOpen = game.seed !== 0n;
  const ready = !!address && chainId === chain.id && !busy;

  const open = () =>
    run(async ({ send, note }) => {
      // The seed block's hash is readable for 256 blocks. After that the first call only picks a new block.
      const read = (functionName: "seed" | "seedBlock") => readContract(config, { ...vault, functionName, chainId: chain.id });
      const waitForBlock = async () => {
        const seedBlock = await read("seedBlock");
        while ((await getBlockNumber(config, { chainId: chain.id, cacheTime: 0 })) <= seedBlock + 1n) await wait(500);
        return seedBlock;
      };
      const seedBlock = await waitForBlock();
      const head = await getBlockNumber(config, { chainId: chain.id, cacheTime: 0 });
      if (head > seedBlock + 250n) {
        await send(t.tx.block, { ...vault, functionName: "openIsland" });
        note(t.tx.waitBlock);
        await wait(1000);
        if ((await read("seed")) !== 0n) return;
        await waitForBlock();
      }
      await send(t.tx.open, { ...vault, functionName: "openIsland" });
      // A signature that came too late only picks a new block and still succeeds.
      if ((await read("seed")) === 0n) throw new FriendlyError(t.err.openAgain);
    });

  const answer = async ({ send, note, finish }: TxTools, cell: number) => {
    const name = cellName(cell);
    note(t.tx.proving(name));
    let proof;
    for (let i = 0; !proof; i++) {
      const response = await fetch("/api/proof", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ launcher, cell }),
      }).catch(() => null);
      if (response?.ok) proof = await response.json();
      else if (i >= 30) throw new FriendlyError(t.err.noAnswer);
      else await wait(1000); // the dig is still too fresh for the server
    }
    const receipt = await send(t.tx.settle(name), {
      ...vault, functionName: "settle", args: [BigInt(cell), proof.hit, proof.a, proof.b, proof.c],
    });
    finish(result(cell, receipt.logs));
  };
  const result = (cell: number, logs: Parameters<typeof parseEventLogs>[0]["logs"]) => {
    const [event] = parseEventLogs({ abi: vaultAbi, eventName: "Settled", logs });
    const { hit, paid, timedOut, digger } = event.args;
    const name = cellName(cell);
    if (timedOut) return t.expiredMsg(name);
    if (!hit) return t.missMsg(name);
    if (paid === 0n) return t.hitUnpaid(name);
    return address && isAddressEqual(digger, address) ? t.hitMsg(name, show(paid, lang)) : t.hitOther(name, show(paid, lang));
  };
  const dig = (cell: number) =>
    run(async (tools) => {
      await tools.send(t.tx.dig(cellName(cell)), { ...vault, functionName: "dig", args: [BigInt(cell)] });
      await answer(tools, cell);
    });
  const claimTimeout = (cell: number) =>
    run(async ({ send, finish }) => {
      const receipt = await send(t.tx.settle(cellName(cell)), { ...vault, functionName: "settleTimeout", args: [BigInt(cell)] });
      finish(result(cell, receipt.logs));
    });
  const next = () =>
    run(async ({ send }) => {
      await send(t.tx.next, { ...vault, functionName: "nextRound" });
    });

  const canDig = ready && isOpen && game.digsLeft > 0n && game.chest >= 10n; // the vault refuses a zero prize
  // One unanswered dig is offered at a time: the one the user picked, else the first of their own.
  const mine = game.cells.findIndex((c) => c.mine && c.state === "pending");
  const waiting = picked !== null && game.cells[picked].state === "pending" ? picked : mine;
  const late = waiting >= 0 && launch.now > game.cells[waiting].dugAt + PROOF_TIMEOUT;
  const roundOver =
    isOpen && game.pendingDigs === 0n && (game.roundDigs >= DIGS_PER_ROUND || launch.now >= game.roundStart + ROUND_DURATION);
  const pick = (cell: number) => (game.cells[cell].state === "pending" ? setPicked(cell) : canDig && dig(cell));

  return (
    <section className="map-area">
      <IslandMap
        cells={game.cells.map((c) => c.state)}
        mine={game.cells.map((c) => c.mine)}
        veil={isOpen ? undefined : t.sealed}
        onPick={isOpen && ready ? pick : undefined}
      />
      <div className="under-map">
        {game.chest === 0n && <p className="warn">{t.emptyChest}</p>}
        {!isOpen && (
          <>
            <p>{t.openHint}</p>
            <TxButton onClick={open} testId="open-island">{t.open_island}</TxButton>
          </>
        )}
        {isOpen && waiting >= 0 && !busy && (
          <>
            <p>{t.waitingCell(cellName(waiting))}</p>
            <div className="row">
              <TxButton onClick={() => run((tools) => answer(tools, waiting))} testId="answer">{t.answer}</TxButton>
              {late && <TxButton quiet onClick={() => claimTimeout(waiting)} testId="timeout">{t.timeout}</TxButton>}
            </div>
          </>
        )}
        {isOpen && waiting < 0 && !roundOver && (
          <p>{!address ? t.connectToDig : game.digsLeft > 0n ? t.digHint : t.noDigs}</p>
        )}
        {isOpen && address && chainId !== chain.id && <TxButton onClick={() => {}}>{null}</TxButton>}
        {roundOver && <TxButton onClick={next} testId="next-round">{t.nextRound}</TxButton>}
      </div>
    </section>
  );
}
