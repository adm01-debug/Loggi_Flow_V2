import { invokeEdge } from "@/lib/__probe5";
const corpo = { to: "y" };
export async function p() {
  const a = await invokeEdge("x", corpo);
  return a.success;
}
