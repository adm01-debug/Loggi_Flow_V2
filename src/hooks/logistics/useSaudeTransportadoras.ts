import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { lerOrigens, origemCompleta } from "@/lib/rodonaves/origens";
import {
  classificarTeste,
  cruzarIntegracoes,
  operacaoDeTeste,
  payloadDeTeste,
  type CadastroTransportadora,
  type CatalogoTransportadora,
  type EnvelopeDeTeste,
  type LinhaIntegracao,
  type OperacaoTransportadora,
  type ResultadoDoTeste,
} from "@/lib/saudeTransportadoras";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/** Colunas de `transportadoras` que a tela usa; credencial nunca vem junto. */
const CAMPOS_CADASTRO = [
  "id",
  "codigo_integracao",
  "nome_fantasia",
  "razao_social",
  "api_disponivel",
  "homologada",
  "data_homologacao",
  "prazo_medio_dias",
  "score_performance",
  "updated_at",
].join(", ");

/** Corpo de erro da edge, que o `FunctionsHttpError` guarda em `context`. */
async function mensagemDaEdge(erro: unknown): Promise<string> {
  const contexto = (erro as { context?: unknown } | null)?.context;
  if (contexto instanceof Response) {
    try {
      const corpo = (await contexto.clone().json()) as {
        message?: unknown;
        code?: unknown;
      };
      if (typeof corpo.message === "string" && corpo.message.trim()) {
        return corpo.message;
      }
      if (typeof corpo.code === "string") return corpo.code;
    } catch {
      // corpo não era JSON: cai na mensagem padrão
    }
  }
  const direta = (erro as { message?: unknown } | null)?.message;
  return typeof direta === "string" ? direta : "Falha ao falar com o gateway";
}

async function carregarCatalogo(): Promise<CatalogoTransportadora[]> {
  const { data, error } = await supabase.functions.invoke("carrier-gateway", {
    method: "GET",
  });
  if (error) throw new Error(await mensagemDaEdge(error));
  const corpo = data as {
    ok?: boolean;
    carriers?: CatalogoTransportadora[];
  } | null;
  if (!corpo?.ok || !Array.isArray(corpo.carriers)) {
    throw new Error("O gateway devolveu um catálogo inválido");
  }
  return corpo.carriers;
}

async function carregarCadastros(): Promise<CadastroTransportadora[]> {
  const { data, error } = await supabase
    .from("transportadoras")
    .select(CAMPOS_CADASTRO)
    .is("deleted_at", null)
    .order("nome_fantasia");
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as CadastroTransportadora[];
}

export function useSaudeTransportadoras() {
  const { session } = useAuth();
  const [testando, setTestando] = useState<string | null>(null);
  const [resultados, setResultados] = useState<
    Record<string, ResultadoDoTeste>
  >({});
  const [erroTeste, setErroTeste] = useState<string | null>(null);

  const consulta = useQuery({
    queryKey: ["saude-transportadoras"],
    queryFn: async () => {
      const [catalogo, cadastros] = await Promise.all([
        carregarCatalogo(),
        carregarCadastros(),
      ]);
      return {
        catalogo,
        cadastros,
        linhas: cruzarIntegracoes(catalogo, cadastros),
      };
    },
    staleTime: QUERY_STALE_TIME.LOGS,
    enabled: !!session?.access_token,
  });

  /**
   * Chama uma operação de leitura pelo gateway. 4xx não é erro aqui: prova que
   * a transportadora respondeu, então vira resultado classificado, não exceção.
   */
  const testarConexao = useCallback(
    async (linha: LinhaIntegracao, cep = "01001000") => {
      const operacao: OperacaoTransportadora | null = operacaoDeTeste(
        linha.operations,
      );
      if (!operacao) {
        setResultados((atual) => ({
          ...atual,
          [linha.slug]: {
            estado: "indisponivel",
            titulo: "Sem operação de leitura",
            detalhe:
              "Nenhum adaptador instalado para esta transportadora: não há o que testar ainda.",
          },
        }));
        return;
      }

      setTestando(linha.slug);
      setErroTeste(null);
      try {
        const { data, error } = await supabase.functions.invoke(
          "carrier-gateway",
          {
            body: {
              carrier: linha.slug,
              operation: operacao,
              payload: payloadDeTeste(
                linha.slug,
                cep,
                lerOrigens().find(origemCompleta) ?? null,
              ),
            },
            headers: {
              Authorization: `Bearer ${session?.access_token ?? ""}`,
            },
          },
        );

        if (error) {
          const detalhe = await mensagemDaEdge(error);
          setResultados((atual) => ({
            ...atual,
            [linha.slug]: {
              estado: "indisponivel",
              titulo: "Gateway recusou a chamada",
              detalhe,
            },
          }));
          return;
        }

        if (!data || typeof data !== "object" || !("ok" in data)) {
          setResultados((atual) => ({
            ...atual,
            [linha.slug]: {
              estado: "indisponivel",
              titulo: "Resposta inesperada",
              detalhe: "O gateway não devolveu o envelope da transportadora.",
            },
          }));
          return;
        }

        const envelope = data as EnvelopeDeTeste & { request_id?: string };
        const resultado = classificarTeste(envelope);
        setResultados((atual) => ({ ...atual, [linha.slug]: resultado }));
      } catch (erro) {
        setErroTeste(
          erro instanceof Error ? erro.message : "Falha ao testar conexão",
        );
      } finally {
        setTestando(null);
      }
    },
    [session],
  );

  return {
    linhas: consulta.data?.linhas ?? [],
    catalogo: consulta.data?.catalogo ?? [],
    isLoading: consulta.isLoading,
    isError: consulta.isError,
    erro: consulta.error instanceof Error ? consulta.error.message : null,
    refetch: consulta.refetch,
    testarConexao,
    testando,
    resultados,
    erroTeste,
  };
}
