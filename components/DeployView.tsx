"use client";
import { useEffect, useState } from "react";
import { getContractAddress, isAddressEqual, toHex, type Address, type Hex } from "viem";
import { useAccount, useConfig } from "wagmi";
import { getTransactionCount } from "wagmi/actions";
import { chain } from "@/lib/config";
import artifacts from "@/lib/deploy-artifacts.json";
import { mapSigner } from "@/lib/signer.mjs";
import { useLang } from "./Providers";
import { FriendlyError, TxButton, useTx } from "./TxProvider";

type Progress = { verifier?: Address; vaultFactory?: Address; launcherFactory?: Address; launcherNonce?: number };
const contract = (name: keyof typeof artifacts, args: unknown[] = []) => ({
  abi: artifacts[name].abi, bytecode: artifacts[name].bytecode as Hex, args,
});

export function DeployView() {
  const { t } = useLang();
  const { run } = useTx();
  const { address } = useAccount();
  const config = useConfig();
  const [progress, setProgress] = useState<Progress>({});
  const [secret, setSecret] = useState("");
  const [copied, setCopied] = useState(false);
  const key = `deploy-${chain.id}-${address}`;
  useEffect(() => {
    setProgress(JSON.parse(localStorage.getItem(key) ?? "{}"));
    setSecret(""); // never regenerated for factories that already exist
  }, [key]);

  const deploy = () =>
    run(async (tools) => {
      let p: Progress = progress.launcherFactory ? {} : progress;
      const save = (next: Progress) => {
        p = { ...p, ...next };
        localStorage.setItem(key, JSON.stringify(p));
        setProgress(p);
      };
      setCopied(false);
      if (!p.verifier) {
        const r = await tools.deploy(t.deployStep(1), contract("DigVerifier"));
        save({ verifier: r.contractAddress! });
      }
      // The two factories store each other's address. The launcher factory comes second, at the wallet's next nonce,
      // so its address is known in advance. If that nonce was used for something else, redo the vault factory.
      const nonceNow = () => getTransactionCount(config, { address: address!, chainId: chain.id, blockTag: "pending" });
      if (!p.vaultFactory || p.launcherNonce !== (await nonceNow())) {
        const launcherNonce = (await nonceNow()) + 1;
        const predicted = getContractAddress({ from: address!, nonce: BigInt(launcherNonce) });
        const r = await tools.deploy(t.deployStep(2), contract("TreasureVaultFactory", [predicted, p.verifier]));
        const matched = isAddressEqual(r.contractAddress!, getContractAddress({ from: address!, nonce: BigInt(launcherNonce - 1) }));
        if (!matched) throw new FriendlyError(t.deployMoved);
        save({ vaultFactory: r.contractAddress!, launcherNonce });
      }
      // The factory only accepts maps signed with a key derived from this secret, so the two belong together.
      const fresh = toHex(crypto.getRandomValues(new Uint8Array(32))).slice(2);
      const r = await tools.deploy(t.deployStep(3), contract("TreasureLauncherFactory", [p.vaultFactory, mapSigner(fresh).address]));
      const expected = getContractAddress({ from: address!, nonce: BigInt(p.launcherNonce!) });
      if (!isAddressEqual(r.contractAddress!, expected)) throw new FriendlyError(t.deployMoved);
      setSecret(fresh);
      save({ launcherFactory: r.contractAddress! });
      tools.finish(t.deployDone);
    });

  const settings = `NEXT_PUBLIC_LAUNCHER_FACTORY=${progress.launcherFactory}\nNEXT_PUBLIC_VAULT_FACTORY=${progress.vaultFactory}`
    + (secret ? `\nMAP_SECRET=${secret}` : "");
  return (
    <main className="page deploy">
      <h1>{t.deployTitle}</h1>
      <p className="lead">{t.deployLead}</p>
      {progress.launcherFactory && (
        <section className="panel">
          <h2>{t.deployDone}</h2>
          <p>{secret ? t.deployNext : t.secretGone}</p>
          <pre data-testid="settings">{settings}</pre>
          <button
            type="button" className="button"
            onClick={() => navigator.clipboard.writeText(settings).then(() => setCopied(true), () => {})}
          >
            {copied ? t.copied : t.copy}
          </button>
        </section>
      )}
      <div>
        <TxButton onClick={deploy} quiet={!!progress.launcherFactory} testId="deploy">
          {progress.launcherFactory ? t.deployAgain : t.deployButton}
        </TxButton>
      </div>
    </main>
  );
}
