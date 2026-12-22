export async function fz<T = unknown>(a?: unknown): Promise<T> { return a as unknown as T; }
export async function g() {
  const c = await fz("y");
  return c.sent;
}
