export async function invokeEdge<TSaida = unknown, TEntrada = unknown>(
  nome: string,
  corpo?: TEntrada,
): Promise<TSaida> {
  return corpo as unknown as TSaida;
}
