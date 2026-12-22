import { invokeEdge } from "@/lib/edgeClient";
async function u(): Promise<unknown> { return 1; }
export async function p() {
  const c = await invokeEdge("y") as { sent?: number };
  const d = await u() as any;
  const e = (await invokeEdge("y")) as any;
  return [c.sent, d, e.sent];
}
