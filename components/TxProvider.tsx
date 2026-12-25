"use client";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { BaseError, ContractFunctionRevertedError, type Abi, type Address, type Hash, type Hex, type TransactionReceipt } from "viem";
import { useAccount, useConfig, useSwitchChain } from "wagmi";
import { deployContract, simulateContract, waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { chain, EXPLORER, FAUCET } from "@/lib/config";
import type { Messages } from "@/lib/i18n";
import { useLang } from "./Providers";

type Call = { address: Address; abi: Abi | readonly unknown[]; functionName: string; args?: readonly unknown[]; value?: bigint };
type Creation = { abi: readonly unknown[]; bytecode: Hex; args?: readonly unknown[] };
type Phase = "working" | "signing" | "pending" | "success" | "error";
type Status = { phase: Phase; label: string; hash?: Hash; faucet?: boolean };

/** Tools handed to an action: send a transaction, show a note, or end with a message of its own. */
export type TxTools = {
  send: (label: string, call: Call) => Promise<TransactionReceipt>;
  deploy: (label: string, contract: Creation) => Promise<TransactionReceipt>;
  note: (label: string) => void;
  finish: (message: string) => void;
};
/** An error whose message is already written for the user. */
export class FriendlyError extends Error {}

const TxContext = createContext<{ busy: boolean; run: (action: (tools: TxTools) => Promise<void>) => Promise<void> }>(null!);
export const useTx = () => useContext(TxContext);

function explain(error: unknown, t: Messages): { label: string; faucet?: boolean } {
  if (error instanceof FriendlyError) return { label: error.message };
  if (error instanceof BaseError) {
    if (error.walk((e) => (e as Error).name === "UserRejectedRequestError" || (e as { code?: number }).code === 4001)) {
      return { label: t.err.rejected };
    }
    if (error.walk((e) => (e as Error).name === "InsufficientFundsError") || /insufficient funds/i.test(error.message)) {
      return { label: t.err.gas, faucet: true };
    }
    const revert = error.walk((e) => e instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
    const known = revert?.data && t.err.contract[revert.data.errorName];
    return { label: known || `${t.err.unknown} ${revert?.reason ?? error.shortMessage}` };
  }
  return { label: `${t.err.unknown} ${(error as Error)?.message ?? error}` };
}

export function TxProvider({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const config = useConfig();
  const { address: account } = useAccount();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const run = useCallback(
    async (action: (tools: TxTools) => Promise<void>) => {
      if (lock.current || !account) return;
      lock.current = true;
      setBusy(true);
      let hash: Hash | undefined;
      let last = "";
      let ending = "";
      const confirm = async (label: string, sent: Hash) => {
        setStatus({ phase: "pending", label, hash: sent });
        const receipt = await waitForTransactionReceipt(config, { hash: sent, chainId: chain.id });
        await queryClient.invalidateQueries();
        if (receipt.status !== "success") throw new FriendlyError(t.err.reverted);
        return receipt;
      };
      const send: TxTools["send"] = async (label, call) => {
        last = label;
        // Public RPC nodes can lag a block behind each other, so a follow-up call gets a few tries.
        const tries = hash ? 5 : 1;
        hash = undefined;
        setStatus({ phase: "working", label });
        let request;
        for (let i = 1; !request; i++) {
          try {
            ({ request } = await simulateContract(config, { ...call, account, chainId: chain.id } as never));
          } catch (e) {
            if (i >= tries) throw e;
            await new Promise((r) => setTimeout(r, 1000));
          }
        }
        setStatus({ phase: "signing", label });
        hash = await writeContract(config, request as never);
        return confirm(label, hash);
      };
      const deploy: TxTools["deploy"] = async (label, contract) => {
        last = label;
        hash = undefined;
        setStatus({ phase: "signing", label });
        hash = await deployContract(config, { ...contract, account, chainId: chain.id } as never);
        return confirm(label, hash);
      };
      try {
        await action({
          send,
          deploy,
          note: (label) => setStatus({ phase: "working", label }),
          finish: (message) => (ending = message),
        });
        setStatus({ phase: "success", label: ending || `${last}: ${t.done}`, hash });
      } catch (e) {
        setStatus({ phase: "error", ...explain(e, t), hash });
      } finally {
        lock.current = false;
        setBusy(false);
        queryClient.invalidateQueries();
      }
    },
    [account, config, queryClient, t],
  );

  return (
    <TxContext.Provider value={{ busy, run }}>
      {children}
      <div aria-live="polite" className="tx-region">
        {status && (
          <div className={`tx tx-${status.phase}`} data-testid="tx-status" data-phase={status.phase}>
            <div>
              <p>{status.label}</p>
              {status.phase === "signing" && <p className="tx-sub">{t.signing}</p>}
              {status.phase === "pending" && <p className="tx-sub">{t.confirming}</p>}
              {status.hash && (
                <a href={`${EXPLORER}/tx/${status.hash}`} target="_blank" rel="noreferrer">{t.viewTx}</a>
              )}
              {status.faucet && <a href={FAUCET} target="_blank" rel="noreferrer">{t.err.faucet}</a>}
            </div>
            {!busy && <button className="link" onClick={() => setStatus(null)}>{t.dismiss}</button>}
          </div>
        )}
      </div>
    </TxContext.Provider>
  );
}

/** A button for an on-chain action. It turns into "connect" or "switch network" when that has to come first. */
export function TxButton(props: { onClick: () => void; children: ReactNode; disabled?: boolean; quiet?: boolean; testId?: string }) {
  const { t } = useLang();
  const { busy } = useTx();
  const { isConnected, chainId } = useAccount();
  const { openConnectModal } = useConnectModal();
  const { switchChain, isPending } = useSwitchChain();
  const className = props.quiet ? "button quiet" : "button";
  if (!isConnected) {
    return <button type="button" className={className} onClick={openConnectModal}>{t.connect}</button>;
  }
  if (chainId !== chain.id) {
    return (
      <button type="button" className={className} disabled={isPending} onClick={() => switchChain({ chainId: chain.id })}>
        {t.wrongNetwork}
      </button>
    );
  }
  return (
    <button type="button" className={className} disabled={busy || props.disabled} onClick={props.onClick} data-testid={props.testId}>
      {props.children}
    </button>
  );
}
