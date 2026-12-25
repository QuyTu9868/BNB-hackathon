// The map server's signing key comes from MAP_SECRET, so there is one secret to keep.
import { encodeAbiParameters, keccak256, toBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";

/** @param {string} secret */
export const mapSigner = (secret) => privateKeyToAccount(keccak256(toBytes("map-signer:" + secret)));

/**
 * Same digest as TreasureLauncherFactory._newLauncher.
 * @param {string} secret
 * @param {{chainId: number, factory: `0x${string}`, creator: `0x${string}`, salt: `0x${string}`, commit: bigint}} m
 */
export function signMap(secret, m) {
  const digest = keccak256(encodeAbiParameters(
    [{ type: "uint256" }, { type: "address" }, { type: "address" }, { type: "bytes32" }, { type: "uint256" }],
    [BigInt(m.chainId), m.factory, m.creator, m.salt, m.commit],
  ));
  return mapSigner(secret).signMessage({ message: { raw: digest } });
}
