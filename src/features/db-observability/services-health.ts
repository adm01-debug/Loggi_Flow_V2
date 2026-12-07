/**
 * Leitura da edge function `health`, que checava banco, auth e storage e nao
 * tinha nenhum chamador no front: ninguem via o resultado. A function responde
 * 200 quando esta saudavel e 503 quando nao, com o MESMO corpo — por isso a
 * interpretacao fica aqui, separada da chamada.
 */
export type EstadoServico = "healthy" | "unhealthy" | "desconhecido";

export interface ServicoSaude {
  nome: string;
  estado: EstadoServico;
  /** Latencia medida pela propria function, quando ela reporta. */
  latenciaMs: number | null;
  detalhe: string | null;
}

export interface SaudeServicos {
  geral: EstadoServico | "critical_failure";
  versao: string | null;
  medidoEm: string | null;
  latenciaTotalMs: number | null;
  servicos: ServicoSaude[];
}

const ROTULOS: Record<string, string> = {
  database: "Banco de dados",
  auth: "Login (Auth)",
  storage: "Arquivos (Storage)",
};

function lerEstado(valor: unknown): EstadoServico {
  if (valor === "healthy" || valor === "unhealthy") return valor;
  return "desconhecido";
}

function lerNumero(valor: unknown): number | null {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

function lerTexto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim().length > 0 ? valor : null;
}

function detalheDoServico(dados: Record<string, unknown>): string | null {
  const baldes = lerNumero(dados.buckets_count);
  if (baldes !== null) return `${baldes} bucket(s)`;
  return null;
}

/** Transforma o corpo cru da function no que a tela mostra. */
export function interpretarHealth(corpo: unknown): SaudeServicos {
  const raiz = (corpo ?? {}) as Record<string, unknown>;
  const estadoGeral =
    raiz.status === "critical_failure"
      ? ("critical_failure" as const)
      : lerEstado(raiz.status);

  const servicosCru = (raiz.services ?? {}) as Record<string, unknown>;
  const servicos: ServicoSaude[] = Object.keys(ROTULOS)
    .filter((chave) => chave in servicosCru)
    .map((chave) => {
      const dados = (servicosCru[chave] ?? {}) as Record<string, unknown>;
      return {
        nome: ROTULOS[chave],
        estado: lerEstado(dados.status),
        latenciaMs: lerNumero(dados.latency_ms),
        detalhe: detalheDoServico(dados),
      };
    });

  return {
    geral: estadoGeral,
    versao: lerTexto(raiz.version),
    medidoEm: lerTexto(raiz.timestamp),
    latenciaTotalMs: lerNumero(raiz.total_latency_ms),
    servicos,
  };
}
