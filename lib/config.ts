import { getAddress, zeroAddress, type Address } from "viem";
import { bscTestnet } from "viem/chains";

export const chain = bscTestnet;
export const RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "https://bsc-testnet-rpc.publicnode.com";
export const EXPLORER = "https://testnet.bscscan.com";
export const FAUCET = "https://www.bnbchain.org/en/testnet-faucet";

const env = (value: string | undefined): Address => (value ? getAddress(value) : zeroAddress);
export const LAUNCHER_FACTORY = env(process.env.NEXT_PUBLIC_LAUNCHER_FACTORY);
export const VAULT_FACTORY = env(process.env.NEXT_PUBLIC_VAULT_FACTORY);
export const DEMO_LAUNCHER = env(process.env.NEXT_PUBLIC_DEMO_LAUNCHER);

// Flap and test contracts on BNB testnet.
export const PORTAL: Address = "0x000042108465206185A077Edc3F3fd2b49060000";
export const TOKEN_IMPL: Address = "0x7777c57ff7dc441c1715b2e36fa581c48B782222";
export const USD: Address = "0x190C989D5665a0e404B444b53CAE9AbCfb600157";
export const ROUTER: Address = "0xc9D63ddCB9549578057EAB6A83a543DdFEE2b8c3";
export const MULTICALL: Address = "0xcA11bde05977b3631167028862bE2a173976CA11";

export const CELLS = 64;
export const PROOF_TIMEOUT = 600n;
export const ROUND_DURATION = 86_400n;
export const DIGS_PER_ROUND = 32n;
export const MIN_TARGET = 1500;
