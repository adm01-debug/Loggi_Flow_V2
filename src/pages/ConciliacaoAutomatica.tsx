/* eslint-disable max-lines */
import { useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageLoader } from "@/components/common/LoadingSpinner";
import {
  ArrowLeftRight,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Wand2,
  FileSpreadsheet,
  Loader2,
  DollarSign,
  Package,
  Eye,
} from "lucide-react";
import { m } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/formatters";
import {
  entregasJaUsadas,
  entregaJaConciliadaPor,
  itensPendentes,
} from "@/lib/conciliacaoSemDuplicar";

interface FaturaItem {
  id: string;
  transportadora_nome: string;
  numero_nf: string;
  valor_fatura: number;
  data_fatura: string;
}

interface MatchResult {
  fatura: FaturaItem;
  entrega_id: string | null;
  numero_entrega: string | null;
  valor_sistema: number | null;
  diferenca: number;
  status: "conciliado" | "divergencia" | "sem_match";
  /** E590: a entrega que casaria já pertence a outra fatura conciliada. */
  entrega_ja_conciliada?: string | null;
}

/**
 * Persiste o resultado na origem. A tela cruzava as faturas em memória e
 * jogava fora: a conciliação sumia ao fechar a aba e o item importado
 * continuava `pendente` para sempre. Aqui cada item recebe `status`,
 * `item_sistema_id` e `diferenca_valor`. `sem_match` volta como `pendente`
 * porque é o único valor que o CHECK aceita para "ainda sem registro".
 */
async function persistirResultado(
  results: MatchResult[],
  conciliadoPor: string | undefined,
) {
  const agora = new Date().toISOString();
  const updates = results.map((r) => ({
    id: r.fatura.id,
    status:
      r.status === "sem_match"
        ? "pendente"
        : (r.status as "conciliado" | "divergencia"),
    item_sistema_id: r.entrega_id,
    diferenca_valor:
      r.valor_sistema === null ? null : Number(r.diferenca.toFixed(2)),
    conciliado_em: r.status === "sem_match" ? null : agora,
    conciliado_por: r.status === "sem_match" ? null : (conciliadoPor ?? null),
  }));

  const { error } = await supabase
    .from("conciliacao_itens_importados")
    .upsert(updates as never[]);
  if (error) throw error;
  return updates.length;
}

export default function ConciliacaoAutomatica() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [showResults, setShowResults] = useState(false);
  const [matchResults, setMatchResults] = useState<MatchResult[]>([]);
  // Resultado da ultima rodada que NAO chegou a ser gravado; o que aparece na
  // tela e o estado do banco, nao a intencao do cruzamento.
  const [resultadoNaoGravado, setResultadoNaoGravado] = useState<
    MatchResult[] | null
  >(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const {
    data: entregas,
    isLoading: isLoadingEntregas,
    isError: isErrorEntregas,
    error: errorEntregas,
  } = useQuery({
    queryKey: ["conciliacao-entregas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entregas")
        .select(
          `
          id, numero_entrega, valor_frete, nf_remessa, status,
          transportadora:transportadoras (nome_fantasia)
        `,
        )
        .is("deleted_at", null)
        .not("valor_frete", "is", null)
        .order("created_at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  const {
    data: itensImportados,
    isLoading: isLoadingItens,
    isError: isErrorItens,
    error: errorItens,
  } = useQuery({
    queryKey: ["conciliacao-itens"],
    queryFn: async () => {
      // E590: so item pendente entra no cruzamento. Sem isto, rodar a
      // conciliacao de novo reprocessava itens ja conciliados e podia apontar
      // uma segunda fatura para a mesma entrega - pagamento duplicado. O
      // `autoMatch` de `useConciliacao` ja filtra por "pendente"; esta tela
      // era a unica que nao filtrava.
      const { data, error } = await supabase
        .from("conciliacao_itens_importados")
        .select("*")
        .eq("status", "pendente")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // Entregas que ja pertencem a um item conciliado/em divergencia de rodada
  // anterior: mesmo que o item nao esteja nesta leva, a entrega nao pode voltar
  // a casar. E isto que impede a mesma fatura de ser paga duas vezes.
  const entregasJaConciliadas = useQuery({
    queryKey: ["conciliacao-entregas-ja-usadas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conciliacao_itens_importados")
        .select("item_sistema_id, status")
        .not("item_sistema_id", "is", null)
        .in("status", ["conciliado", "divergencia"])
        .limit(5000);
      if (error) throw error;
      return entregasJaUsadas(
        (data ?? []) as { item_sistema_id: string | null; status: string }[],
      );
    },
    enabled: !!user?.id,
  });

  // E590: mapa "entrega -> numero da entrega" das que ja estao presas a uma
  // fatura conciliada. Serve so para o aviso; sem ele a tela dizia "Sem Match"
  // e escondia que o caso era fatura duplicada.
  const entregasOcupadas = useQuery({
    queryKey: ["conciliacao-entregas-ocupadas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conciliacao_itens_importados")
        .select("item_sistema_id, status")
        .not("item_sistema_id", "is", null)
        .in("status", ["conciliado", "divergencia"])
        .limit(5000);
      if (error) throw error;
      return entregaJaConciliadaPor(
        (data ?? []) as { item_sistema_id: string | null; status: string }[],
      );
    },
    enabled: !!user?.id,
  });

  const runAutoMatch = async () => {
    if (!entregas || !itensImportados) return;
    // Sem a lista de entregas ja usadas nao ha como garantir que a rodada nao
    // repita uma entrega: recusa em vez de arriscar pagar duas vezes.
    if (!entregasJaConciliadas.isSuccess) {
      toast.error(
        "Não foi possível conferir quais entregas já foram conciliadas. Tente de novo em instantes. Nada foi gravado.",
      );
      return;
    }
    setIsProcessing(true);

    // Declarado fora do try: se a gravacao falhar, o cruzamento ja feito ainda
    // vale para o operador ver — so nao foi para o banco.
    const results: MatchResult[] = [];
    // E590: sem o mapa de entregas ja presas nao ha como nomear a duplicada.
    // Nao recusa a rodada (a trava continua valendo), so perde o detalhe.
    const ocupadasVivas =
      entregasOcupadas.data ?? new Map<string, string | null>();
    try {
      // Uma entrega do sistema casa com um item só: reaproveitar a mesma
      // entrega em dois lançamentos concilia fatura errada (mesma regra do #1101).
      const entregasUsadas = new Set<string>(entregasJaConciliadas.data);

      for (const item of itensPendentes(itensImportados)) {
        const fatura: FaturaItem = {
          id: item.id,
          transportadora_nome: item.transportadora_nome || "",
          numero_nf: item.referencia_externa || "",
          valor_fatura: item.valor,
          data_fatura: item.data_documento || item.created_at,
        };

        // Try to match by NF number
        let matchedEntrega = entregas.find(
          (e) =>
            !entregasUsadas.has(e.id) &&
            e.nf_remessa &&
            item.referencia_externa &&
            e.nf_remessa.trim() === item.referencia_externa.trim(),
        );

        // Try to match by value + transportadora
        if (!matchedEntrega) {
          const transportadoraNome = (item.transportadora_nome || "")
            .toLowerCase()
            .substring(0, 5);
          matchedEntrega = entregas.find((e) => {
            if (entregasUsadas.has(e.id)) return false;
            const entregaTransp = e.transportadora as {
              nome_fantasia: string;
            } | null;
            return (
              e.valor_frete &&
              Math.abs(e.valor_frete - item.valor) < 0.01 &&
              entregaTransp?.nome_fantasia
                ?.toLowerCase()
                .includes(transportadoraNome)
            );
          });
        }

        if (matchedEntrega) {
          entregasUsadas.add(matchedEntrega.id);
          const diferenca = Math.abs(
            (matchedEntrega.valor_frete || 0) - item.valor,
          );
          const tolerancia = item.valor * 0.02; // 2% tolerance
          results.push({
            fatura,
            entrega_id: matchedEntrega.id,
            numero_entrega: matchedEntrega.numero_entrega,
            valor_sistema: matchedEntrega.valor_frete,
            diferenca,
            status: diferenca <= tolerancia ? "conciliado" : "divergencia",
          });
        } else {
          // E590: se existe entrega no sistema com a mesma NF ou o mesmo valor
          // + transportadora e ela ja esta presa a outra fatura, o motivo do
          // "sem match" e duplicidade, nao importacao errada.          const ocupadas = entregasOcupadas.data ?? new Map<string, string | null>();
          const similar = entregas.find((e) => {
            if (e.nf_remessa && item.referencia_externa) {
              if (e.nf_remessa.trim() === item.referencia_externa.trim()) {
                return ocupadasVivas.has(e.id);
              }
            }
            const nome = (item.transportadora_nome || "").toLowerCase().slice(0, 5);
            const entregaTransp = e.transportadora as {
              nome_fantasia: string;
            } | null;
            return (
              ocupadasVivas.has(e.id) &&
              e.valor_frete &&
              Math.abs(e.valor_frete - item.valor) < 0.01 &&
              !!entregaTransp?.nome_fantasia?.toLowerCase().includes(nome)
            );
          });
          results.push({
            fatura,
            entrega_id: null,
            numero_entrega: null,
            valor_sistema: null,
            diferenca: item.valor,
            status: "sem_match",
            entrega_ja_conciliada: similar
              ? (ocupadasVivas.get(similar.id) ?? similar.numero_entrega ?? "outra fatura")
              : null,
          });
        }
      }

      const persistidos = await persistirResultado(results, user?.id);
      queryClient.invalidateQueries({ queryKey: ["conciliacao-itens"] });
      queryClient.invalidateQueries({ queryKey: ["conciliacoes"] });

      setMatchResults(results);
      setResultadoNaoGravado(null);
      setShowResults(true);

      const conciliados = results.filter(
        (r) => r.status === "conciliado",
      ).length;
      const divergencias = results.filter(
        (r) => r.status === "divergencia",
      ).length;
      const semMatch = results.filter((r) => r.status === "sem_match").length;
      const jaConciliadas = results.filter(
        (r) => r.status === "sem_match" && r.entrega_ja_conciliada,
      ).length;

      const resumo = `Conciliação concluída: ${conciliados} OK, ${divergencias} divergências, ${semMatch} sem match`;
      toast.success(
        jaConciliadas > 0
          ? `${resumo} — ${jaConciliadas} ${
              jaConciliadas === 1
                ? "já estava conciliada em outra fatura"
                : "já estavam conciliadas em outra fatura"
            } · ${persistidos} itens gravados`
          : `${resumo} · ${persistidos} itens gravados`,
      );
    } catch (erro) {
      // O cruzamento ate pode ter rodado, mas se a gravacao falhou (RLS
      // esconde a linha, banco fora) o resultado nao existe para ninguem.
      // Antes a tela dizia so "Erro na conciliacao automatica" e deixava os
      // numeros da rodada anterior, como se tivessem sido salvos.
      setMatchResults([]);
      setResultadoNaoGravado(results);
      setShowResults(true);
      toast.error(
        "A conciliação NÃO foi salva: " +
          (erro instanceof Error ? erro.message : String(erro)) +
          ". Nenhum resultado anterior foi alterado.",
        { duration: 12000 },
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // O que esta na tela: a rodada gravada, ou a que falhou ao gravar (rotulada
  // como nao salva) quando nao existe nada gravado.
  const resultadosExibidos = resultadoNaoGravado ?? matchResults;
  const conciliados = resultadosExibidos.filter(
    (r) => r.status === "conciliado",
  );
  const divergencias = resultadosExibidos.filter(
    (r) => r.status === "divergencia",
  );
  const semMatch = resultadosExibidos.filter((r) => r.status === "sem_match");
  const valorDivergencia = divergencias.reduce((s, r) => s + r.diferenca, 0);
  const pctConciliados =
    matchResults.length > 0
      ? Math.round((conciliados.length / matchResults.length) * 100)
      : 0;

  if (isLoadingEntregas || isLoadingItens) {
    return <PageLoader text="Carregando conciliação..." />;
  }

  if (isErrorEntregas || isErrorItens) {
    return (
      <div className="px-2">
        <ErrorState
          title="Erro ao carregar conciliação"
          description={String(
            errorEntregas?.message ??
              errorItens?.message ??
              "Falha na consulta",
          )}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Conciliação Automática"
        description="Cruzamento automático de faturas com entregas do sistema"
        icon={ArrowLeftRight}
        actions={
          <Button
            onClick={runAutoMatch}
            disabled={isProcessing || !itensImportados?.length}
            className="gap-2"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processando...
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                Executar Conciliação
              </>
            )}
          </Button>
        }
      />

      {/* KPIs */}
      {showResults && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="overflow-hidden border-emerald-500/20 bg-emerald-500/5 backdrop-blur-xl">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="p-2 rounded-lg bg-emerald-500/10">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  </div>
                  <Badge
                    variant="outline"
                    className="text-xs font-bold uppercase tracking-widest text-emerald-500 border-emerald-500/20"
                  >
                    Audit OK
                  </Badge>
                </div>
                <p className="text-3xl font-black tracking-tighter italic text-emerald-500">
                  {conciliados.length}
                </p>
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Conciliados · {pctConciliados}%
                </p>
              </CardContent>
            </Card>
          </m.div>

          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="overflow-hidden border-amber-500/20 bg-amber-500/5 backdrop-blur-xl">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="p-2 rounded-lg bg-amber-500/10">
                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                  </div>
                  <Badge
                    variant="outline"
                    className="text-xs font-bold uppercase tracking-widest text-amber-500 border-amber-500/20"
                  >
                    Atenção
                  </Badge>
                </div>
                <p className="text-3xl font-black tracking-tighter italic text-amber-500">
                  {divergencias.length}
                </p>
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Divergências de Valor
                </p>
              </CardContent>
            </Card>
          </m.div>

          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="overflow-hidden border-rose-500/20 bg-rose-500/5 backdrop-blur-xl">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="p-2 rounded-lg bg-rose-500/10">
                    <XCircle className="w-5 h-5 text-rose-500" />
                  </div>
                  <Badge
                    variant="outline"
                    className="text-xs font-bold uppercase tracking-widest text-rose-500 border-rose-500/20"
                  >
                    Pendência
                  </Badge>
                </div>
                <p className="text-3xl font-black tracking-tighter italic text-rose-500">
                  {semMatch.length}
                </p>
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Sem Registro no Sistema
                </p>
              </CardContent>
            </Card>
          </m.div>

          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Card className="overflow-hidden border-primary/20 bg-primary/5 backdrop-blur-xl">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <DollarSign className="w-5 h-5 text-primary" />
                  </div>
                  <Badge
                    variant="outline"
                    className="text-xs font-bold uppercase tracking-widest text-primary border-primary/20"
                  >
                    Economia Potencial
                  </Badge>
                </div>
                <p className="text-3xl font-black tracking-tighter italic text-primary">
                  {formatCurrency(valorDivergencia)}
                </p>
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Valor a Reaver (Glosas)
                </p>
              </CardContent>
            </Card>
          </m.div>
        </div>
      )}

      {/* Info cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-6 flex items-center gap-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <Package className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{entregas?.length || 0}</p>
              <p className="text-sm text-muted-foreground">
                Entregas com frete cadastrado
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 flex items-center gap-4">
            <div className="p-3 rounded-lg bg-warning/10">
              <FileSpreadsheet className="w-6 h-6 text-warning" />
            </div>
            <div>
              <p className="text-2xl font-bold">
                {itensImportados?.length || 0}
              </p>
              <p className="text-sm text-muted-foreground">
                Itens importados para conciliar
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Results */}
      {showResults && resultadosExibidos.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Eye className="w-5 h-5" />
              {resultadoNaoGravado
                ? "Cruzamento NÃO salvo"
                : "Resultado da Conciliação"}{" "}
              ({resultadosExibidos.length} itens)
            </CardTitle>
            {resultadoNaoGravado && (
              <p className="text-sm text-destructive">
                Este cruzamento não foi gravado no banco — os números acima são
                o que a rodada encontrou, não o que o sistema tem. Rode de novo
                depois de resolver o erro para valer.
              </p>
            )}
          </CardHeader>
          <CardContent>
            <ResponsiveTable
              ariaLabel="Resultado da conciliação"
              data={resultadosExibidos}
              keyExtractor={(_, i) => String(i)}
              columns={[
                {
                  key: "status",
                  header: "Status",
                  mobileLabel: "Situação",
                  render: (r) => (
                    <>
                      {r.status === "conciliado" && (
                        <Badge className="bg-primary/10 text-primary border-primary/20 gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          OK
                        </Badge>
                      )}
                      {r.status === "divergencia" && (
                        <Badge className="bg-warning/10 text-warning border-warning/20 gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Diverg.
                        </Badge>
                      )}
                      {r.status === "sem_match" && (
                        <Badge variant="destructive" className="gap-1">
                          <XCircle className="w-3 h-3" />
                          Sem Match
                        </Badge>
                      )}
                      {r.status === "sem_match" && r.entrega_ja_conciliada && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Já conciliada em outra fatura (entrega{" "}
                          <span className="font-mono">
                            {r.entrega_ja_conciliada}
                          </span>
                          ). Não grave de novo.
                        </p>
                      )}
                    </>
                  ),
                },
                {
                  key: "transportadora",
                  header: "Transportadora",
                  className: "font-medium",
                  render: (r) => r.fatura.transportadora_nome || "—",
                },
                {
                  key: "nf",
                  header: "NF/Ref",
                  priority: 2,
                  className: "font-mono text-xs",
                  render: (r) => r.fatura.numero_nf || "—",
                },
                {
                  key: "fatura",
                  header: "Valor Fatura",
                  headClassName: "text-right",
                  className: "text-right",
                  render: (r) => formatCurrency(r.fatura.valor_fatura),
                },
                {
                  key: "entrega",
                  header: "Entrega",
                  priority: 2,
                  className: "font-mono text-xs",
                  mobileLabel: "Entrega vinculada",
                  render: (r) => r.numero_entrega || "—",
                },
                {
                  key: "sistema",
                  header: "Valor Sistema",
                  headClassName: "text-right",
                  className: "text-right",
                  render: (r) =>
                    r.valor_sistema ? formatCurrency(r.valor_sistema) : "—",
                },
                {
                  key: "diferenca",
                  header: "Diferença",
                  headClassName: "text-right",
                  className: "text-right font-medium",
                  render: (r) => (
                    <span
                      className={
                        r.diferenca > 0.01 ? "text-destructive" : "text-primary"
                      }
                    >
                      {formatCurrency(r.diferenca)}
                    </span>
                  ),
                },
              ]}
              emptyState={null}
            />
          </CardContent>
        </Card>
      )}

      {!showResults && (
        <Card>
          <CardContent className="pt-8 pb-8">
            <EmptyState
              icon={ArrowLeftRight}
              title="Pronto para conciliar"
              description="Importe itens na página Conciliação Financeira e clique em 'Executar Conciliação' para cruzar automaticamente com as entregas"
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
