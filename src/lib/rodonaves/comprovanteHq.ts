/**
 * Etapa 069: comprovante em alta qualidade.
 *
 * A RTE responde 403 em `withoutImageCompression` e a rota cai para o
 * comprovante comprimido (fallback `delivery-proof`). Quando a rota for
 * liberada, ela nao e o caminho do dia a dia: a imagem sem compressao existe
 * para instruir disputa e auditoria, onde a legibilidade da assinatura muda o
 * resultado. Fora desses dois motivos o pedido sai pelo comprovante normal,
 * para nao gastar cota nem treinar o operador a usar a rota errada.
 */
export type MotivoComprovanteHq = "rotina" | "disputa" | "auditoria";

export interface OpcaoDeMotivo {
  readonly valor: MotivoComprovanteHq;
  readonly rotulo: string;
  readonly permiteHq: boolean;
}

export const MOTIVOS_COMPROVANTE: readonly OpcaoDeMotivo[] = [
  { valor: "rotina", rotulo: "Rotina (comprovante normal)", permiteHq: false },
  { valor: "disputa", rotulo: "Disputa com a transportadora", permiteHq: true },
  { valor: "auditoria", rotulo: "Auditoria interna", permiteHq: true },
];

/** So disputa e auditoria justificam a imagem sem compressao. */
export function permiteComprovanteHq(motivo: MotivoComprovanteHq): boolean {
  return MOTIVOS_COMPROVANTE.find((o) => o.valor === motivo)?.permiteHq ?? false;
}

/** Motivo legivel para registrar junto do pedido ou exibir no botao. */
export function rotuloDoMotivo(motivo: MotivoComprovanteHq): string {
  return (
    MOTIVOS_COMPROVANTE.find((o) => o.valor === motivo)?.rotulo ??
    "Rotina (comprovante normal)"
  );
}

/**
 * Por que o botao esta bloqueado, ou `null` quando pode ser usado. Frase curta
 * para `title`, no mesmo tom do resto do painel.
 */
export function motivoDoBloqueioHq(motivo: MotivoComprovanteHq): string | null {
  if (permiteComprovanteHq(motivo)) return null;
  return "Comprovante HD só para disputa ou auditoria: escolha o motivo acima.";
}
