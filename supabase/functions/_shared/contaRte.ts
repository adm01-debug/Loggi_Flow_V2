/**
 * Etapa 089 — situacao da conta Rodonaves.
 *
 * A RTE nao publica rota de conta/rank no contrato liberado (so `custo-cubagem`,
 * que responde 403). Entao a situacao e registrada pelo operador e comparada com
 * o esperado do contrato: qualquer divergencia de rank ou filial vira alerta.
 */

export interface SituacaoDaConta {
  rank: string | null;
  filial: string | null;
  statusComercial: string | null;
  atualizadoEm: string | null;
}

export const CONTA_RTE_ESPERADA = {
  cnpj: "44.914.992/0001-38",
  filial: "207 — Vila Guilherme",
  rank: "Diamond",
  companyIds: [1, 22],
} as const;

export const DIAS_PARA_REVISAO = 7;

function limpar(valor: unknown): string | null {
  const texto = String(valor ?? "").trim();
  return texto === "" ? null : texto;
}

/** Diferencas entre o que esta registrado e o esperado do contrato. */
export function divergenciasDaConta(
  situacao: Partial<SituacaoDaConta>,
): string[] {
  const avisos: string[] = [];
  const rank = limpar(situacao.rank);
  const filial = limpar(situacao.filial);

  if (rank !== null && rank.toLowerCase() !== CONTA_RTE_ESPERADA.rank.toLowerCase()) {
    avisos.push(
      `O rank mudou de ${CONTA_RTE_ESPERADA.rank} para ${rank} — revisar contrato e frete.`,
    );
  }
  if (filial !== null && filial !== CONTA_RTE_ESPERADA.filial) {
    avisos.push(
      `A filial vinculada mudou de ${CONTA_RTE_ESPERADA.filial} para ${filial} — conferir prazo e coleta.`,
    );
  }
  return avisos;
}

/** Dias inteiros desde o registro; `null` quando nunca foi registrado. */
export function diasDesde(
  atualizadoEm: string | null | undefined,
  agora: Date,
): number | null {
  if (!atualizadoEm) return null;
  const quando = new Date(atualizadoEm);
  if (Number.isNaN(quando.getTime())) return null;
  const diff = agora.getTime() - quando.getTime();
  return Math.floor(diff / 86_400_000);
}

export function precisaRevisao(
  atualizadoEm: string | null | undefined,
  agora: Date,
  dias: number = DIAS_PARA_REVISAO,
): boolean {
  const passados = diasDesde(atualizadoEm, agora);
  return passados === null || passados >= dias;
}

export function resumoDaConta(situacao: Partial<SituacaoDaConta>): string {
  const partes = [
    situacao.rank ? `Rank ${situacao.rank}` : "Rank não registrado",
    situacao.filial ? `Filial ${situacao.filial}` : "Filial não registrada",
    situacao.statusComercial
      ? `Status ${situacao.statusComercial}`
      : "Status comercial não registrado",
  ];
  return partes.join(" · ");
}
