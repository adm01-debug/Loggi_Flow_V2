/* eslint-disable max-lines */
import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { TablesUpdate } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/auth/useAuth";
import { useFeatureFlags } from "@/hooks/security/useFeatureFlags";
import { isFlagDisabled, type FeatureFlagRow } from "@/lib/featureFlagValue";
import { toast } from "sonner";
import { parseImportRows, readSheetRows } from "@/lib/conciliacaoImport";
import { assertGravou } from "@/lib/conflitoVersao";

export interface Conciliacao {
  id: string;
  tipo: "faturas_entregas" | "custos_previstos_realizados" | "pagamentos_notas";
  nome: string;
  descricao: string | null;
  periodo_inicio: string | null;
  periodo_fim: string | null;
  status: "rascunho" | "em_andamento" | "concluida" | "arquivada";
  total_itens_importados: number;
  total_itens_conciliados: number;
  total_divergencias: number;
  valor_total_importado: number;
  valor_total_sistema: number;
  diferenca_total: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ItemImportado {
  id: string;
  conciliacao_id: string;
  linha_arquivo: number | null;
  referencia_externa: string | null;
  descricao: string | null;
  data_documento: string | null;
  valor: number;
  transportadora_nome: string | null;
  dados_originais: Record<string, unknown> | null;
  status: "pendente" | "conciliado" | "divergencia" | "ignorado";
  item_sistema_id: string | null;
  diferenca_valor: number | null;
  observacoes: string | null;
  conciliado_em: string | null;
  conciliado_por: string | null;
  created_at: string;
}

export interface ItemSistema {
  id: string;
  numero: string;
  data: string;
  valor: number;
  transportadora: string;
  descricao: string;
}

interface MatchAutomatico {
  id: string;
  status: "conciliado" | "divergencia";
  item_sistema_id: string;
  diferenca_valor: number;
  conciliado_em: string;
  conciliado_por: string | undefined;
}

// Paginado: o PostgREST devolve no maximo 1000 linhas por chamada, e uma entrega
// presa que ficasse de fora voltaria a ser candidata.
async function buscarEntregasPresas(): Promise<Set<string>> {
  const PAGINA = 1000;
  const presas = new Set<string>();
  for (let inicio = 0; ; inicio += PAGINA) {
    const { data, error } = await supabase
      .from("conciliacao_itens_importados")
      .select("item_sistema_id")
      .in("status", ["conciliado", "divergencia"])
      .not("item_sistema_id", "is", null)
      .order("id", { ascending: true })
      .range(inicio, inicio + PAGINA - 1);
    if (error) throw error;
    const lote = data || [];
    for (const linha of lote) {
      if (linha.item_sistema_id) presas.add(linha.item_sistema_id);
    }
    if (lote.length < PAGINA) return presas;
  }
}

// Item a item: o índice único pode recusar uma entrega que outra pessoa
// conciliou enquanto esta rodada corria. Nesse caso o item fica pendente e
// a rodada segue; parar tudo por causa de um item perderia o resto.
async function gravarMatches(
  updates: MatchAutomatico[],
): Promise<MatchAutomatico[]> {
  const gravados: MatchAutomatico[] = [];
  for (const update of updates) {
    const { error } = await supabase
      .from("conciliacao_itens_importados")
      .upsert(update as never);
    if (!error) gravados.push(update);
    else if (error.code !== "23505") throw error;
  }
  return gravados;
}

export function useConciliacao() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [selectedConciliacao, setSelectedConciliacao] =
    useState<Conciliacao | null>(null);

  // `financial_reconciliation_enabled` esta no banco (hoje ligada) e nenhum
  // codigo a lia: com o modulo de conciliacao desligado nas configuracoes o
  // sistema seguia criando conciliacao, importando planilha, conciliando item e
  // excluindo. Desligado, so as gravacoes param — a leitura do que ja existe
  // continua, para nao esconder historico financeiro. Enquanto as flags carregam
  // tambem barra, para nao gravar antes de saber.
  const { flags, isLoading: carregandoFlags } = useFeatureFlags();
  const conciliacaoAtiva = !isFlagDisabled(
    flags as FeatureFlagRow[],
    "financial_reconciliation_enabled",
  );
  const exigirConciliacaoAtiva = useCallback(() => {
    if (carregandoFlags) {
      throw new Error("Verificando se a conciliação está ativa");
    }
    if (!conciliacaoAtiva) {
      throw new Error("Conciliação financeira desativada nas configurações");
    }
  }, [carregandoFlags, conciliacaoAtiva]);

  // Fetch all conciliacoes
  const {
    data: conciliacoes = [],
    isLoading: isLoadingConciliacoes,
    isError: isErrorConciliacoes,
    error: errorConciliacoes,
  } = useQuery({
    queryKey: ["conciliacoes", user?.id],
    queryFn: async (): Promise<Conciliacao[]> => {
      const { data, error } = await supabase
        .from("conciliacoes")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Conciliacao[];
    },
    enabled: !!user?.id,
  });

  // Fetch items for selected conciliacao
  const {
    data: itensImportados = [],
    isLoading: isLoadingItens,
    isError: isErrorItens,
    error: errorItens,
    refetch: refetchItens,
  } = useQuery({
    queryKey: ["conciliacao_itens", selectedConciliacao?.id],
    queryFn: async (): Promise<ItemImportado[]> => {
      if (!selectedConciliacao) return [];
      const { data, error } = await supabase
        .from("conciliacao_itens_importados")
        .select("*")
        .eq("conciliacao_id", selectedConciliacao.id)
        .order("linha_arquivo", { ascending: true });
      if (error) throw error;
      return data as ItemImportado[];
    },
    enabled: !!selectedConciliacao,
  });

  // Fetch entregas for matching (sistema)
  const { data: entregasSistema = [] } = useQuery({
    queryKey: [
      "entregas_para_conciliacao",
      selectedConciliacao?.periodo_inicio,
      selectedConciliacao?.periodo_fim,
    ],
    queryFn: async (): Promise<ItemSistema[]> => {
      if (!selectedConciliacao) return [];

      interface EntregaRaw {
        id: string;
        numero_entrega: string;
        created_at: string;
        valor_frete: number | null;
        transportadora: { nome_fantasia: string } | null;
      }

      // A consulta e montada a cada pagina: um construtor so acumula filtros e o
      // range anterior cortaria o resultado da pagina seguinte.
      const consulta = (inicio: number, fim: number) => {
        let q = supabase
          .from("entregas")
          .select(
            "id, numero_entrega, created_at, valor_frete, transportadora:transportadoras(nome_fantasia)",
          )
          .is("deleted_at", null)
          .not("valor_frete", "is", null);
        if (selectedConciliacao.periodo_inicio) {
          q = q.gte("created_at", selectedConciliacao.periodo_inicio);
        }
        if (selectedConciliacao.periodo_fim) {
          q = q.lte("created_at", selectedConciliacao.periodo_fim);
        }
        return q
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(inicio, fim);
      };

      // O PostgREST devolve no maximo 1000 linhas por chamada. Sem paginar, um
      // periodo com mais de 2000 entregas escondia as restantes e a conciliacao
      // ficava sem elas para casar.
      const PAGINA = 1000;
      const todas: EntregaRaw[] = [];
      for (let inicio = 0; ; inicio += PAGINA) {
        const { data, error } = await consulta(inicio, inicio + PAGINA - 1);
        if (error) throw error;
        const lote = (data || []) as unknown as EntregaRaw[];
        todas.push(...lote);
        if (lote.length < PAGINA) break;
      }

      return todas.map((e: EntregaRaw) => ({
        id: e.id,
        numero: e.numero_entrega,
        data: e.created_at,
        valor: e.valor_frete || 0,
        transportadora: e.transportadora?.nome_fantasia || "N/A",
        descricao: `Entrega ${e.numero_entrega}`,
      }));
    },
    enabled: !!selectedConciliacao,
  });

  // Create conciliacao
  const createConciliacao = useMutation({
    mutationFn: async (data: {
      tipo: Conciliacao["tipo"];
      nome: string;
      descricao?: string;
      periodo_inicio?: string;
      periodo_fim?: string;
    }) => {
      exigirConciliacaoAtiva();
      const { data: newConciliacao, error } = await supabase
        .from("conciliacoes")
        .insert({
          tipo: data.tipo,
          nome: data.nome,
          descricao: data.descricao || null,
          periodo_inicio: data.periodo_inicio || null,
          periodo_fim: data.periodo_fim || null,
          created_by: user?.id,
        })
        .select()
        .single();
      if (error) throw error;
      return newConciliacao;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["conciliacoes"] });
      setSelectedConciliacao(data as Conciliacao);
      toast.success("Conciliação criada!");
    },
    onError: (e: Error) => toast.error("Erro: " + e.message),
  });

  // Import file
  const importFile = useCallback(
    async (file: File, conciliacaoId: string) => {
      try {
        exigirConciliacaoAtiva();
        const rows = await readSheetRows(file);
        if (rows.length === 0) {
          toast.error("Arquivo vazio ou formato inválido");
          throw new Error("Arquivo vazio");
        }

        // Map rows to items (localized money/date parsing handled in the helper)
        const { itens: items, valoresIlegiveis } = parseImportRows(
          rows,
          conciliacaoId,
        );

        const { error: insertError } = await supabase
          .from("conciliacao_itens_importados")
          .insert(items as never[]);
        if (insertError) throw insertError;

        const totalImportado = items.reduce((sum, item) => sum + item.valor, 0);
        // UPDATE de conciliacoes é só admin: sem conferir, o cabeçalho ficava
        // sem os totais e a tela avisava "itens importados".
        const { error: cabecalhoError, count: cabecalhoCount } = await supabase
          .from("conciliacoes")
          .update(
            {
              total_itens_importados: items.length,
              valor_total_importado: totalImportado,
              status: "em_andamento",
            },
            { count: "exact" },
          )
          .eq("id", conciliacaoId);
        if (cabecalhoError) throw cabecalhoError;
        assertGravou(cabecalhoCount, "Atualizar os totais da conciliação");

        queryClient.invalidateQueries({ queryKey: ["conciliacoes"] });
        queryClient.invalidateQueries({
          queryKey: ["conciliacao_itens", conciliacaoId],
        });
        toast.success(`${items.length} itens importados!`);

        // Linha com valor ilegivel entra com 0 e viraria divergencia falsa sem
        // ninguem saber que o numero nem foi lido (item 67 da auditoria). O
        // aviso nomeia as linhas para o usuario corrigir a planilha.
        if (valoresIlegiveis.length > 0) {
          const amostra = valoresIlegiveis
            .slice(0, 5)
            .map((l) => `linha ${l.linha_arquivo} ("${l.valor_bruto}")`)
            .join(", ");
          const resto =
            valoresIlegiveis.length > 5
              ? ` e outras ${valoresIlegiveis.length - 5}`
              : "";
          toast.warning(
            `Valor nao reconhecido em ${valoresIlegiveis.length} linha(s), importadas com R$ 0,00: ${amostra}${resto}. Corrija a planilha e importe de novo.`,
            { duration: 12000 },
          );
        }
      } catch (error) {
        toast.error("Erro ao importar: " + (error as Error).message);
        throw error;
      }
    },
    [queryClient, exigirConciliacaoAtiva],
  );

  // Auto-match items
  const autoMatch = useMutation({
    mutationFn: async (conciliacaoId: string) => {
      exigirConciliacaoAtiva();
      const { data: items } = await supabase
        .from("conciliacao_itens_importados")
        .select("*")
        .eq("conciliacao_id", conciliacaoId)
        .eq("status", "pendente");

      if (!items || items.length === 0) {
        throw new Error("Nenhum item pendente para conciliar");
      }

      const now = new Date().toISOString();

      // Compute all matches in memory first; writes happen afterwards, one per item.
      const updates: MatchAutomatico[] = [];

      // Uma entrega do sistema casa com um item só: reaproveitar a mesma entrega
      // em dois lançamentos concilia fatura errada e fecha o mês com valor errado.
      // A rodada antes só olhava para si mesma: entrega já presa em outra
      // conciliação era escolhida de novo e o banco recusava no meio.
      const entregasUsadas = await buscarEntregasPresas();
      // Valor só decide quando aponta para uma entrega única: dois lançamentos de
      // mesmo valor não dizem qual entrega é qual, então o item fica pendente.
      const casarEntrega = (item: {
        valor: number;
        referencia_externa: string | null;
      }) => {
        const referencia = (item.referencia_externa || "").trim().toLowerCase();
        const livres = entregasSistema.filter((e) => !entregasUsadas.has(e.id));
        const porReferencia = referencia
          ? livres.filter((e) => e.numero.toLowerCase().includes(referencia))
          : [];
        const porValor = livres.filter(
          (e) => Math.abs(e.valor - item.valor) < 0.01,
        );
        const candidatos = porReferencia.length > 0 ? porReferencia : porValor;
        if (candidatos.length !== 1) return null;
        entregasUsadas.add(candidatos[0].id);
        return candidatos[0];
      };

      for (const item of items) {
        const matchingEntrega = casarEntrega(item);

        if (matchingEntrega) {
          const diferenca = item.valor - matchingEntrega.valor;
          const status =
            Math.abs(diferenca) < 0.01 ? "conciliado" : "divergencia";
          updates.push({
            id: item.id,
            status,
            item_sistema_id: matchingEntrega.id,
            diferenca_valor: diferenca,
            conciliado_em: now,
            conciliado_por: user?.id,
          });
        }
      }

      const gravados = await gravarMatches(updates);
      const matched = gravados.filter((g) => g.status === "conciliado").length;
      const divergencias = gravados.length - matched;
      const puladas = updates.length - gravados.length;

      // Update conciliacao totals
      const { data: updatedItems } = await supabase
        .from("conciliacao_itens_importados")
        .select("status, valor, diferenca_valor")
        .eq("conciliacao_id", conciliacaoId);

      const totalConciliados =
        updatedItems?.filter((i) => i.status === "conciliado").length || 0;
      const totalDivergencias =
        updatedItems?.filter((i) => i.status === "divergencia").length || 0;
      const diferencaTotal =
        updatedItems?.reduce((sum, i) => sum + (i.diferenca_valor || 0), 0) ||
        0;
      // valor do sistema = valor importado - diferenca, só dos itens casados
      // (pendente/ignorado não tem diferenca_valor e entraria como se o
      // sistema valesse o mesmo que o importado — por isso o filtro).
      const valorTotalSistema =
        updatedItems
          ?.filter(
            (i) => i.status === "conciliado" || i.status === "divergencia",
          )
          .reduce((sum, i) => sum + (i.valor - (i.diferenca_valor || 0)), 0) ||
        0;

      const { error: totaisError, count: totaisCount } = await supabase
        .from("conciliacoes")
        .update(
          {
            total_itens_conciliados: totalConciliados,
            total_divergencias: totalDivergencias,
            diferenca_total: diferencaTotal,
            valor_total_sistema: valorTotalSistema,
          },
          { count: "exact" },
        )
        .eq("id", conciliacaoId);
      if (totaisError) throw totaisError;
      assertGravou(totaisCount, "Atualizar os totais da conciliação");

      return { matched, divergencias, puladas };
    },
    onSuccess: ({ matched, divergencias, puladas }) => {
      queryClient.invalidateQueries({ queryKey: ["conciliacoes"] });
      queryClient.invalidateQueries({ queryKey: ["conciliacao_itens"] });
      toast.success(
        `Matching: ${matched} conciliados, ${divergencias} divergências` +
          (puladas > 0
            ? ` — ${puladas} pularam por já estar em outra conciliação`
            : ""),
      );
    },
    onError: (e: Error) => toast.error("Erro: " + e.message),
  });

  // Manual match
  const manualMatch = useMutation({
    mutationFn: async ({
      itemId,
      sistemaId,
      status,
      observacoes,
    }: {
      itemId: string;
      sistemaId?: string;
      status: "conciliado" | "divergencia" | "ignorado";
      observacoes?: string;
    }) => {
      exigirConciliacaoAtiva();
      const updates: TablesUpdate<"conciliacao_itens_importados"> = {
        status,
        conciliado_em: new Date().toISOString(),
        conciliado_por: user?.id,
        observacoes: observacoes || null,
      };

      if (sistemaId) {
        const entrega = entregasSistema.find((e) => e.id === sistemaId);
        if (entrega) {
          const item = itensImportados.find((i) => i.id === itemId);
          if (item) {
            updates.item_sistema_id = sistemaId;
            updates.diferenca_valor = item.valor - entrega.valor;
          }
        }
      }

      // Sem `{ count: "exact" }` o RLS que esconde a linha devolve 204 sem erro e a
      // tela conciliava no visual sem gravar nada (UPDATE da tabela é só para admin).
      const { error, count } = await supabase
        .from("conciliacao_itens_importados")
        .update(updates, { count: "exact" })
        .eq("id", itemId);

      if (error?.code === "23505") {
        // idx_conciliacao_itens_entrega_unica: a entrega ja pertence a um item
        // com resultado. Concluir aqui seria pagar a mesma entrega duas vezes.
        throw new Error(
          "Esta entrega ja foi conciliada em outro item. Recarregue a lista para ver qual.",
        );
      }
      if (error) throw error;
      assertGravou(count, "Conciliar o item");

      // Update conciliacao summary
      if (selectedConciliacao) {
        const { data: updatedItems } = await supabase
          .from("conciliacao_itens_importados")
          .select("status, valor, diferenca_valor")
          .eq("conciliacao_id", selectedConciliacao.id);

        const totalConciliados =
          updatedItems?.filter((i) => i.status === "conciliado").length || 0;
        const totalDivergencias =
          updatedItems?.filter((i) => i.status === "divergencia").length || 0;
        const diferencaTotal =
          updatedItems?.reduce((sum, i) => sum + (i.diferenca_valor || 0), 0) ||
          0;
        const valorTotalSistema =
          updatedItems
            ?.filter(
              (i) => i.status === "conciliado" || i.status === "divergencia",
            )
            .reduce(
              (sum, i) => sum + (i.valor - (i.diferenca_valor || 0)),
              0,
            ) || 0;

        const { error: totaisError, count: totaisCount } = await supabase
          .from("conciliacoes")
          .update(
            {
              total_itens_conciliados: totalConciliados,
              total_divergencias: totalDivergencias,
              diferenca_total: diferencaTotal,
              valor_total_sistema: valorTotalSistema,
            },
            { count: "exact" },
          )
          .eq("id", selectedConciliacao.id);
        if (totaisError) throw totaisError;
        assertGravou(totaisCount, "Atualizar os totais da conciliação");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conciliacao_itens"] });
      queryClient.invalidateQueries({ queryKey: ["conciliacoes"] });
      toast.success("Item atualizado!");
    },
    onError: (e: Error) => toast.error("Erro: " + e.message),
  });

  // Finalize conciliacao
  const finalizeConciliacao = useMutation({
    mutationFn: async (conciliacaoId: string) => {
      exigirConciliacaoAtiva();
      const { error, count } = await supabase
        .from("conciliacoes")
        .update({ status: "concluida" }, { count: "exact" })
        .eq("id", conciliacaoId);
      if (error) throw error;
      assertGravou(count, "Finalizar a conciliação");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conciliacoes"] });
      toast.success("Conciliação finalizada!");
    },
    onError: (e: Error) => toast.error("Erro: " + e.message),
  });

  // Delete conciliacao
  const deleteConciliacao = useMutation({
    mutationFn: async (conciliacaoId: string) => {
      exigirConciliacaoAtiva();
      const { error, count } = await supabase
        .from("conciliacoes")
        .delete({ count: "exact" })
        .eq("id", conciliacaoId);
      if (error) throw error;
      assertGravou(count, "Excluir a conciliação");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conciliacoes"] });
      setSelectedConciliacao(null);
      toast.success("Conciliação excluída!");
    },
    onError: (e: Error) => toast.error("Erro: " + e.message),
  });

  return {
    conciliacoes,
    isLoadingConciliacoes,
    isErrorConciliacoes,
    errorConciliacoes,
    selectedConciliacao,
    setSelectedConciliacao,
    itensImportados,
    isLoadingItens,
    isErrorItens,
    errorItens,
    refetchItens,
    entregasSistema,
    createConciliacao,
    importFile,
    autoMatch,
    manualMatch,
    finalizeConciliacao,
    deleteConciliacao,
    /** `false` quando `financial_reconciliation_enabled` esta desligada no banco. */
    conciliacaoAtiva,
  };
}

export default useConciliacao;
