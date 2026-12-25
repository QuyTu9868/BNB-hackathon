import { isAddress, isHex, size } from "viem";
import { commitFor } from "@/lib/mapServer";

/** GET /api/commit?creator=0x…&salt=0x… returns the commitment to a new launch's map and the server's signature on it. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const creator = q.get("creator") ?? "";
  const salt = q.get("salt") ?? "";
  if (!isAddress(creator) || !isHex(salt) || size(salt) !== 32) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  try {
    return Response.json(await commitFor(creator, salt));
  } catch (e) {
    console.error("commit failed:", (e as Error).message);
    return Response.json({ error: "server" }, { status: 500 });
  }
}
