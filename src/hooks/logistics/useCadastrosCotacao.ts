import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { textoDeFalha } from "@/lib/mensagensErro";
import { assertGravou } from "@/lib/conflitoVersao";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { lerOrigens, type OrigemFrete } from "@/lib/rodonaves/origens";
import {
  cadastroAusente,
  type CaixaPadrao,
  type OrigemDespacho,
} from "@/lib/cadastrosCotacao";

/**
 * Etapas E137 e E138. As tabelas chegam pela migration
 * `20261227160100_cadastro_origens_e_caixas`; até ela ser aplicada a situação é
 * `ausente` e quem cota continua como antes. Os `as never` saem quando
 * `types.ts` for regenerado depois do apply.
 */
export type TabelaDeCadastro = "origens_despacho" | "caixas_padrao";

export type SituacaoCadastro = "carregando" | "pronto" | "ausente" | "erro";

const COLUNAS: Record<TabelaDeCadastro, string> = {
  origens_despacho: "id,nome,uf,cep,cnpj",
  caixas_padrao:
    "id,nome,comprimento_cm,largura_cm,altura_cm,peso_kg,itens_por_caixa",
};

const chave = (tabela: TabelaDeCadastro) => ["cadastro-cotacao", tabela];

async function listar<T>(tabela: TabelaDeCadastro): Promise<T[] | null> {
  const { data, error } = await supabase
    .from(tabela as never)
    .select(COLUNAS[tabela])
    .is("deleted_at", null)
    .order("created_at")
    .limit(200);
  if (error) {
    if (cadastroAusente(error)) return null;
    throw error;
  }
  return (data ?? []) as unknown as T[];
}

const VAZIO: never[] = [];

function useCadastro<T>(tabela: TabelaDeCadastro) {
  const consulta = useQuery({
    queryKey: chave(tabela),
    queryFn: () => listar<T>(tabela),
    staleTime: QUERY_STALE_TIME.SEMI_STATIC,
  });
  // Recarga que falha não descarta o que já veio do banco.
  let situacao: SituacaoCadastro = consulta.isError ? "erro" : "carregando";
  if (consulta.data !== undefined) {
    situacao = consulta.data === null ? "ausente" : "pronto";
  }
  return {
    itens: consulta.data ?? (VAZIO as T[]),
    situacao,
    erro: consulta.error,
    refetch: consulta.refetch,
  };
}

export function useCaixasPadrao() {
  return useCadastro<CaixaPadrao>("caixas_padrao");
}

export function useCadastroDeOrigens() {
  return useCadastro<OrigemDespacho>("origens_despacho");
}

/**
 * Origens para quem cota: as da empresa (banco) quando houver ao menos uma;
 * sem isso, o cadastro deste navegador, como era antes.
 */
export function useOrigensDespacho() {
  const { itens, situacao, refetch } = useCadastroDeOrigens();
  const doBanco = itens.length > 0;
  // Relido a cada render para enxergar o que foi salvo no navegador; o texto
  // como dependência mantém a mesma lista enquanto o conteúdo não muda.
  const locais = doBanco ? null : JSON.stringify(lerOrigens());
  const origens = useMemo<OrigemFrete[]>(
    () => (locais === null ? itens : (JSON.parse(locais) as OrigemFrete[])),
    [locais, itens],
  );
  return { origens, doBanco, situacao, refetch };
}

function textoDoErro(acao: string, erro: unknown): string {
  if ((erro as { code?: string } | null)?.code === "23505") {
    return "Já existe um cadastro com este nome.";
  }
  return textoDeFalha(acao, erro);
}

export function useSalvarCadastro(tabela: TabelaDeCadastro) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, dados }: { id?: string; dados: object }) => {
      if (!id) {
        const { error } = await supabase
          .from(tabela as never)
          .insert(dados as never);
        if (error) throw error;
        return;
      }
      const { error, count } = await supabase
        .from(tabela as never)
        .update(dados as never, { count: "exact" })
        .eq("id", id)
        .is("deleted_at", null);
      if (error) throw error;
      assertGravou(count, "Salvar o cadastro");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chave(tabela) });
      toast.success("Cadastro salvo.");
    },
    onError: (erro) => toast.error(textoDoErro("salvar o cadastro", erro)),
  });
}

/** Exclusão lógica: grava `deleted_at`; a linha fica no banco. */
export function useExcluirCadastro(tabela: TabelaDeCadastro) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from(tabela as never)
        .update({ deleted_at: new Date().toISOString() } as never, {
          count: "exact",
        })
        .eq("id", id)
        .is("deleted_at", null);
      if (error) throw error;
      assertGravou(count, "Excluir o cadastro");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chave(tabela) });
      toast.success("Cadastro excluído.");
    },
    onError: (erro) => toast.error(textoDoErro("excluir o cadastro", erro)),
  });
}
