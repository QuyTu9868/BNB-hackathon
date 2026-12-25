"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { isAddress, isAddressEqual, parseEventLogs, parseUnits, zeroAddress } from "viem";
import { useAccount, useConfig } from "wagmi";
import { readContract } from "wagmi/actions";
import { launcherFactoryAbi, portalAbi } from "@/lib/abi";
import { DEMO_LAUNCHER, LAUNCHER_FACTORY, MIN_TARGET, PORTAL } from "@/lib/config";
import { encodeLaunchConfig, mineSalt } from "@/lib/salt";
import Link from "next/link";
import { useLang } from "./Providers";
import { FriendlyError, TxButton, useTx } from "./TxProvider";

const bytes = (s: string) => new TextEncoder().encode(s).length;

export function CreateForm() {
  const { t } = useLang();
  const { run } = useTx();
  const { address } = useAccount();
  const config = useConfig();
  const router = useRouter();
  const [name, setName] = useState("Hidden Treasure");
  const [symbol, setSymbol] = useState("DIG");
  const [target, setTarget] = useState("3000");
  const [days, setDays] = useState(1);
  const valid =
    name.trim() && bytes(name.trim()) <= 64 && symbol.trim() && bytes(symbol.trim()) <= 16 &&
    /^\d{1,9}$/.test(target) && Number(target) >= MIN_TARGET;

  const create = () =>
    run(async ({ send, note }) => {
      note(t.tx.prepare);
      const salt = await mineSalt();
      const response = await fetch(`/api/commit?creator=${address}&salt=${salt}`);
      if (!response.ok) throw new FriendlyError(t.err.server);
      const { commit, sig } = await response.json();
      const fee = await readContract(config, { address: PORTAL, abi: portalAbi, functionName: "SALT_LOCK_FEE" });
      const data = encodeLaunchConfig({
        name: name.trim(),
        symbol: symbol.trim(),
        salt,
        targetRaise: parseUnits(target, 18),
        saleDuration: BigInt(days * 86_400),
        mapCommit: BigInt(commit),
        mapSig: sig,
      });
      const receipt = await send(t.tx.create, {
        address: PORTAL, abi: portalAbi, functionName: "newLauncher", args: [LAUNCHER_FACTORY, data], value: fee,
      });
      const [event] = parseEventLogs({ abi: launcherFactoryAbi, logs: receipt.logs });
      router.push(`/launch/${event.args.launcher}`);
    });

  if (isAddressEqual(LAUNCHER_FACTORY, zeroAddress)) {
    return <p className="notice">{t.notConfigured} <Link href="/deploy">{t.deployLink}</Link></p>;
  }
  return (
    <form className="panel" onSubmit={(e) => e.preventDefault()}>
      <h2>{t.createTitle}</h2>
      <label>{t.tokenName}<input value={name} onChange={(e) => setName(e.target.value)} maxLength={64} /></label>
      <div className="pair">
        <label>{t.tokenSymbol}<input value={symbol} onChange={(e) => setSymbol(e.target.value)} maxLength={16} /></label>
        <label>
          {t.duration}
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[1, 3, 7].map((d) => <option key={d} value={d}>{t.days(d)}</option>)}
          </select>
        </label>
      </div>
      <label>
        {t.target}
        <input inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} aria-describedby="target-hint" />
      </label>
      <p className="hint" id="target-hint">{t.targetHint}</p>
      <TxButton onClick={create} disabled={!valid} testId="create">{t.create}</TxButton>
      <p className="hint">{t.createCost}</p>
    </form>
  );
}

export function OpenForm() {
  const { t } = useLang();
  const router = useRouter();
  const [value, setValue] = useState("");
  const [bad, setBad] = useState(false);
  return (
    <form
      className="open-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (isAddress(value.trim())) router.push(`/launch/${value.trim()}`);
        else setBad(true);
      }}
    >
      <h2>{t.openTitle}</h2>
      <label>
        {t.openLabel}
        <input value={value} placeholder="0x…" onChange={(e) => (setValue(e.target.value), setBad(false))} />
      </label>
      {bad && <p className="error" role="alert">{t.badAddress}</p>}
      <button className="button quiet">{t.open}</button>
      {DEMO_LAUNCHER !== zeroAddress && <Link href={`/launch/${DEMO_LAUNCHER}`}>{t.tryDemo}</Link>}
    </form>
  );
}
