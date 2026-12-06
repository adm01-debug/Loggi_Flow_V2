import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Exclusão no sistema é lógica (`deleted_at`, docs/SOFT_DELETE_POLICY.md) e as
 * 76 consultas de tela filtram `deleted_at is null`. Sem esta listagem o
 * registro excluído ficava invisível para sempre, mesmo com a coluna e a
 * permissão de restaurar existindo no banco.
 *
 * As 6 tabelas abaixo são as únicas com `deleted_at` (medido no catálogo em
 * 2026-12-06). O UPDATE delas é só de admin (policy `has_role(..., 'admin')`),
 * por isso a tela é admin.
 */
export const TABELAS_LIXEIRA = [
  "clientes",
  "coletas",
  "entregas",
  "fornecedores",
  "fretes_internos",
  "transportadoras",
] as const;

export type TabelaLixeira = (typeof TABELAS_LIXEIRA)[number];

interface ConfigTabela {
  label: string;
  /** Colunas pedidas no select. Nunca `*`: `transportadoras.credentials`
   * guarda credencial de API e não pode ir para o navegador. */
  colunas: string;
  descrever: (linha: Record<string, unknown>) => string;
}

const texto = (valor: unknown): string =>
  typeof valor === "string" && valor.trim() ? valor.trim() : "";

export const CONFIG_LIXEIRA: Record<TabelaLixeira, ConfigTabela> = {
  clientes: {
    label: "Clientes",
    colunas: "id, deleted_at, razao_social, nome_fantasia, cnpj",
    descrever: (l) =>
      texto(l.razao_social) || texto(l.nome_fantasia) || texto(l.cnpj),
  },
  coletas: {
    label: "Coletas",
    colunas: "id, deleted_at, numero_coleta, status",
    descrever: (l) => texto(l.numero_coleta),
  },
  entregas: {
    label: "Entregas",
    colunas: "id, deleted_at, numero_entrega, status",
    descrever: (l) => texto(l.numero_entrega),
  },
  fornecedores: {
    label: "Fornecedores",
    colunas: "id, deleted_at, razao_social, nome_fantasia, cnpj",
    descrever: (l) =>
      texto(l.razao_social) || texto(l.nome_fantasia) || texto(l.cnpj),
  },
  fretes_internos: {
    label: "Fretes internos",
    colunas: "id, deleted_at, origem, destino, motorista",
    descrever: (l) => {
      const rota = [texto(l.origem), texto(l.destino)]
        .filter(Boolean)
        .join(" → ");
      return rota || texto(l.motorista);
    },
  },
  transportadoras: {
    label: "Transportadoras",
    colunas: "id, deleted_at, razao_social, nome_fantasia, cnpj",
    descrever: (l) =>
      texto(l.razao_social) || texto(l.nome_fantasia) || texto(l.cnpj),
  },
};

export interface RegistroExcluido {
  tabela: TabelaLixeira;
  label: string;
  id: string;
  descricao: string;
  status: string;
  deletedAt: string;
}

/** Teto por tabela: a lixeira é para desfazer exclusão recente, não arquivo. */
const LIMITE_POR_TABELA = 100;

type ClienteLixeira = {
  from: (tabela: string) => {
    select: (colunas: string) => {
      not: (
        coluna: string,
        operador: string,
        valor: null,
      ) => {
        order: (
          coluna: string,
          opcoes: { ascending: boolean },
        ) => {
          limit: (n: number) => Promise<{
            data: Record<string, unknown>[] | null;
            error: { message: string } | null;
          }>;
        };
      };
    };
  };
};

export async function buscarExcluidos(
  tabela: TabelaLixeira,
): Promise<RegistroExcluido[]> {
  const config = CONFIG_LIXEIRA[tabela];
  const { data, error } = await (supabase as unknown as ClienteLixeira)
    .from(tabela)
    .select(config.colunas)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false })
    .limit(LIMITE_POR_TABELA);

  if (error) throw new Error(error.message);

  return (data ?? []).map((linha) => ({
    tabela,
    label: config.label,
    id: String(linha.id),
    descricao: config.descrever(linha) || `#${String(linha.id).slice(0, 8)}`,
    status: texto(linha.status),
    deletedAt: texto(linha.deleted_at),
  }));
}

export function useDeletedRecords(habilitado = true) {
  return useQuery({
    queryKey: ["lixeira"],
    enabled: habilitado,
    queryFn: async () => {
      const porTabela = await Promise.all(TABELAS_LIXEIRA.map(buscarExcluidos));
      return porTabela
        .flat()
        .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
    },
  });
}
