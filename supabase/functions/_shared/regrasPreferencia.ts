import type { OpcaoPontuada, CandidatoDoFrete } from "./motorMulticanal.ts";

/** Etapa 157: preferencias por cliente e por produto. */
export interface RegrasDePreferencia {
  /** Nomes ou ids que nunca devem ser usados para este cliente/produto. */
  transportadorasProibidas?: string[];
  /** Nome ou id que deve aparecer primeiro quando estiver elegivel. */
  transportadoraPreferida?: string;
  /** Carga fragil: prazo passa na frente de preco. */
  cargaFragil?: boolean;
  /** Carga volumosa: preco passa na frente de prazo. */
  cargaVolumosa?: boolean;
}

export interface ResultadoComRegras {
  opcoes: OpcaoPontuada[];
  descartadas: Array<CandidatoDoFrete & { motivo: string }>;
  /** Regras que realmente mudaram o resultado, em texto legivel. */
  aplicadas: string[];
}

const normaliza = (valor: string) => valor.trim().toLowerCase();

function combina(regra: string, opcao: OpcaoPontuada): boolean {
  const alvo = normaliza(regra);
  if (!alvo) return false;
  return normaliza(opcao.nome ?? "") === alvo ||
    normaliza(opcao.carrierId) === alvo;
}

function primeiraCom(preferida: string, opcoes: OpcaoPontuada[]): number {
  return opcoes.findIndex((opcao) => combina(preferida, opcao));
}

function ordenarPor(
  opcoes: OpcaoPontuada[],
  chave: (opcao: OpcaoPontuada) => number,
): OpcaoPontuada[] {
  // Ordenacao estavel: a nota original desempata o que empatar na chave.
  return opcoes
    .map((opcao, indice) => ({ opcao, indice }))
    .sort((a, b) => {
      const diferenca = chave(a.opcao) - chave(b.opcao);
      if (diferenca !== 0 && Number.isFinite(diferenca)) return diferenca;
      return a.indice - b.indice;
    })
    .map((item) => item.opcao);
}

export function aplicarRegrasDePreferencia(
  opcoes: OpcaoPontuada[],
  descartadas: Array<CandidatoDoFrete & { motivo: string }>,
  regras?: RegrasDePreferencia,
): ResultadoComRegras {
  if (!regras) return { opcoes, descartadas, aplicadas: [] };

  const aplicadas: string[] = [];
  const proibidas = (regras.transportadorasProibidas ?? []).filter(Boolean);
  const sobreviventes: OpcaoPontuada[] = [];
  const barradas = [...descartadas];

  for (const proibida of proibidas) {
    const atingidas = opcoes.filter((opcao) => combina(proibida, opcao));
    if (atingidas.length === 0) continue;
    aplicadas.push(`transportadora proibida: ${proibida}`);
    for (const atingida of atingidas) {
      barradas.push({
        carrierId: atingida.carrierId,
        nome: atingida.nome,
        custo: atingida.custo,
        prazoDias: atingida.prazoDias,
        fonte: atingida.fonte,
        motivo: `transportadora proibida para este cliente/produto (${proibida})`,
      });
    }
  }
  for (const opcao of opcoes) {
    const barrada = proibidas.some((regra) => combina(regra, opcao));
    if (!barrada) sobreviventes.push(opcao);
  }

  let ordenadas = sobreviventes;
  if (regras.cargaFragil) {
    ordenadas = ordenarPor(ordenadas, (o) => o.prazoDias);
    if (sobreviventes.length > 1) aplicadas.push("carga fragil: prazo na frente");
  } else if (regras.cargaVolumosa) {
    ordenadas = ordenarPor(ordenadas, (o) => o.custo);
    if (sobreviventes.length > 1) {
      aplicadas.push("carga volumosa: preco na frente");
    }
  }

  const preferida = regras.transportadoraPreferida?.trim();
  if (preferida) {
    const indice = primeiraCom(preferida, ordenadas);
    if (indice > 0) {
      const [escolhida] = ordenadas.splice(indice, 1);
      escolhida.explicacao = [
        ...escolhida.explicacao,
        `preferida do cliente/produto (${preferida})`,
      ];
      ordenadas = [escolhida, ...ordenadas];
      aplicadas.push(`preferida do cliente: ${preferida}`);
    } else if (indice === 0) {
      aplicadas.push(`preferida do cliente ja era a melhor: ${preferida}`);
    }
  }

  return { opcoes: ordenadas, descartadas: barradas, aplicadas };
}
