import { concat, encodeAbiParameters, getCreate2Address, hexToBytes, keccak256, toHex, type Address, type Hex } from "viem";
import { PORTAL, TOKEN_IMPL, USD } from "./config";

/** Finds a salt whose token address ends in 7777, which Flap requires. About 65,000 tries. */
export async function mineSalt(): Promise<Hex> {
  const codeHash = keccak256(
    concat(["0x3d602d80600a3d3981f3363d3d373d3d3d363d73", TOKEN_IMPL, "0x5af43d82803e903d91602b57fd5bf3"]),
  );
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const packed = hexToBytes(concat(["0xff", PORTAL, toHex(salt), codeHash]));
  const counter = new DataView(packed.buffer, packed.byteOffset + 21 + 28, 4); // last 4 bytes of the salt
  for (let i = 0; ; i++) {
    counter.setUint32(0, i);
    const h = keccak256(packed, "bytes");
    if (h[30] === 0x77 && h[31] === 0x77) {
      const found = toHex(packed.slice(21, 53));
      const token = getCreate2Address({ from: PORTAL, salt: found, bytecodeHash: codeHash });
      if (!token.endsWith("7777")) throw new Error("salt check failed");
      return found;
    }
    if (i % 2000 === 1999) await new Promise((r) => setTimeout(r)); // keep the page responsive
  }
}

/** ABI encoding of the Solidity struct TreasureConfig. */
export function encodeLaunchConfig(c: {
  name: string;
  symbol: string;
  salt: Hex;
  targetRaise: bigint;
  saleDuration: bigint;
  mapCommit: bigint;
  mapSig: Hex;
}): Hex {
  return encodeAbiParameters(
    [
      {
        type: "tuple",
        components: [
          { name: "name", type: "string" },
          { name: "symbol", type: "string" },
          { name: "meta", type: "string" },
          { name: "salt", type: "bytes32" },
          { name: "quoteToken", type: "address" },
          { name: "targetRaise", type: "uint256" },
          { name: "saleDuration", type: "uint256" },
          { name: "mapCommit", type: "uint256" },
          { name: "mapSig", type: "bytes" },
        ],
      },
    ],
    [{ ...c, meta: "", quoteToken: USD as Address }],
  );
}
