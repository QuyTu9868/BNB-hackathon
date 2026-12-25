import { isAddress } from "viem";
import { proofFor, Refused } from "@/lib/mapServer";

/** POST /api/proof {launcher, cell} returns the proof for a cell that has been dug on-chain. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!isAddress(body?.launcher ?? "")) return Response.json({ error: "bad_request" }, { status: 400 });
  try {
    return Response.json(await proofFor(body.launcher, body.cell));
  } catch (e) {
    if (e instanceof Refused) {
      const status = e.reason === "bad_request" ? 400 : e.reason === "unknown_launch" ? 404 : 409;
      return Response.json({ error: e.reason }, { status });
    }
    console.error("proof failed:", (e as Error).message);
    return Response.json({ error: "server" }, { status: 500 });
  }
}
