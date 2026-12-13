import { useCallback, useMemo, useState, type ReactNode } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Calculator,
  TrendingUp,
  MapPin,
  Truck,
  Clock,
  Bookmark,
  SplitSquareVertical,
  FileCheck,
  TrendingDown,
} from "lucide-react";
import { DataExporter } from "@/components/common/DataExporter";
import { StepProgress } from "@/components/common/StepProgress";
import { PASSOS_COTACAO } from "@/components/freight/passosCotacao";
import { ErrorState } from "@/components/common/ErrorState";
import { useQuotationFlow, type FlowStep } from "@/hooks/logistics/useQuotationFlow";
import { type TabelaFrete } from "@/hooks";
import {
  QuotationForm,
  QuotationResults,
  FreightTableManager,
  RodonavesQuotation,
  SmartCarrierSelector,
  QuotationHistory,
  CargoTemplates,
  ScenarioSimulator,
  SimuladorReajuste,
  DespacharCotacao,
  DespachoConcluido,
} from "@/components/freight";
import type { DespachoConcluidoDados } from "@/components/freight/DespacharCotacao";
import { TransportadoraRanking } from "@/components/dashboard/TransportadoraRanking";
import { formatCurrency } from "@/lib/formatters";
import { CotacoesFreteManager } from "@/components/freight/CotacoesFreteManager";
import type { QuotationFormData } from "@/components/freight/QuotationForm";

export default function CotacaoFrete() {
  const flow = useQuotationFlow();
  const [tab, setTab] = useState("cotacao");
  // Etapa 086: escolher um resultado leva o fluxo ao passo "despachar"; a aba
  // de cotacao e onde esse passo e desenhado, inclusive quando a escolha veio
  // da aba de recomendacao (IA).
  const abaAtiva = flow.step === "despachar" ? "cotacao" : tab;
  // Etapa 087: o fluxo é um caminho só (dados, resultados, comparar, despachar),
  // mas o operador só via a aba atual; o indicador diz onde ele está e o que falta.
  const indiceDoPasso = PASSOS_COTACAO.findIndex((p) => p.id === flow.step);
  const voltarParaPasso = (indice: number) => {
    const passo = PASSOS_COTACAO[indice];
    if (!passo) return;
    flow.setStep(passo.id as FlowStep);
    setTab("cotacao");
  };
  // Etapa 098: a cotacao registrada no passo de despacho ganha uma tela de
  // conclusao com o que foi criado, o registro e a proxima acao.
  const [concluido, setConcluido] = useState<DespachoConcluidoDados | null>(
    null,
  );
  const handleDespachoConcluido = useCallback(
    (dados: DespachoConcluidoDados) => setConcluido(dados),
    [],
  );
  const handleVerCotacoes = useCallback(() => {
    setConcluido(null);
    flow.resetFlow();
    setTab("cotacoes-salvas");
  }, [flow]);
  const handleNovaCotacao = useCallback(() => {
    setConcluido(null);
    flow.resetFlow();
  }, [flow]);
  const handleCalculate = useCallback(
    (data: QuotationFormData) => {
      flow.calculate(data);
    },
    [flow],
  );

  const handleAddTable = useCallback(
    (
      data: Omit<
        TabelaFrete,
        "id" | "created_at" | "updated_at" | "transportadora"
      >,
    ) => {
      flow.addTabelaFrete?.mutate(data);
    },
    [flow.addTabelaFrete],
  );

  const handleEditTable = useCallback(
    (data: {
      id: string;
      transportadora_id: string;
      estado_destino: string;
      regiao_destino: string;
      peso_min_kg: number;
      peso_max_kg: number;
      preco_por_kg: number;
      prazo_dias: number;
    }) => {
      flow.updateTabelaFrete?.mutate(data);
    },
    [flow.updateTabelaFrete],
  );

  const handleDeleteTable = useCallback(
    (id: string) => {
      flow.deleteTabelaFrete?.mutate(id);
    },
    [flow.deleteTabelaFrete],
  );

  const quotationStats = useMemo(() => {
    const results = flow.quotationResults;
    if (!results || results.length === 0) return null;
    const values = results.map((r) => r.valor_total);
    const melhor = Math.min(...values);
    const media = values.reduce((s, v) => s + v, 0) / values.length;
    return { melhor, media, economia: media - melhor, total: results.length };
  }, [flow.quotationResults]);

  // Export data for results
  const exportData = flow.quotationResults.map((r) => ({
    transportadora: r.transportadora_nome,
    valor_total: `R$ ${r.valor_total?.toFixed(2)}`,
    preco_kg: `R$ ${r.preco_por_kg?.toFixed(2)}`,
    taxa_fixa: `R$ ${r.taxa_fixa?.toFixed(2)}`,
    prazo_dias: r.prazo_dias,
    melhor_preco: r.melhor_preco ? "Sim" : "",
    melhor_prazo: r.melhor_prazo ? "Sim" : "",
  }));

  let conteudoCotacao: ReactNode;
  if (concluido) {
    conteudoCotacao = (
      <DespachoConcluido
        dados={concluido}
        onVerCotacoes={handleVerCotacoes}
        onNovaCotacao={handleNovaCotacao}
      />
    );
  } else if (flow.step === "despachar" && flow.selectedResult) {
    conteudoCotacao = (
      <DespacharCotacao
        result={flow.selectedResult}
        destino={flow.cargoData?.estado_destino}
        pesoKg={flow.cargoData?.peso_kg}
        volumes={flow.cargoData?.volumes}
        onVoltar={() => flow.setStep("resultados")}
        onConcluir={handleDespachoConcluido}
      />
    );
  } else {
    conteudoCotacao = (
      <>
        <QuotationForm onSubmit={handleCalculate} />
        <QuotationResults
          results={flow.quotationResults}
          hasSearched={flow.hasSearched}
          onSelect={(r) => flow.selectAndAdvance(r)}
        />
      </>
    );
  }

  if (flow.isErrorTabelas) {
    return (
      <MainLayout>
        <div className="px-2">
          <ErrorState
            title="Erro ao carregar tabelas de frete"
            description="Não foi possível carregar as tabelas de frete e transportadoras. Tente novamente."
            onRetry={() => window.location.reload()}
          />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="space-y-8 max-w-[1600px] mx-auto pb-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between px-2">
          <div className="space-y-2">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white flex items-center gap-4 tracking-tighter uppercase italic">
              <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-primary to-primary/50 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
                <div className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border border-white/10 shadow-2xl transition-transform hover:scale-110">
                  <Calculator className="w-8 h-8 sm:w-10 sm:h-10 text-primary animate-pulse" />
                </div>
              </div>
              <div className="flex flex-col">
                <span className="drop-shadow-2xl">Cotação Nexus</span>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                    <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                    <span className="text-[10px] font-black text-primary uppercase tracking-[0.3em]">
                      Quotation_Engine_Elite
                    </span>
                  </div>
                  <span className="text-[10px] font-black text-white/20 uppercase tracking-[0.5em]">
                    MULTICARRIER • SMART COMPARISON
                  </span>
                </div>
              </div>
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {flow.quotationResults.length > 0 && (
              <DataExporter data={exportData} filename="cotacao-frete" />
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="stat-card text-center">
            <Calculator className="w-5 h-5 text-primary mx-auto mb-2" />
            <p className="text-2xl font-bold">{flow.stats.tabelas}</p>
            <p className="text-xs text-muted-foreground">Tabelas</p>
          </div>
          <div className="stat-card text-center">
            <TrendingUp className="w-5 h-5 text-success mx-auto mb-2" />
            <p className="text-2xl font-bold">{flow.stats.transportadoras}</p>
            <p className="text-xs text-muted-foreground">Transportadoras</p>
          </div>
          <div className="stat-card text-center">
            <MapPin className="w-5 h-5 text-primary mx-auto mb-2" />
            <p className="text-2xl font-bold">{flow.stats.estados}</p>
            <p className="text-xs text-muted-foreground">Estados</p>
          </div>
        </div>

        <StepProgress
          steps={PASSOS_COTACAO}
          currentStep={indiceDoPasso < 0 ? 0 : indiceDoPasso}
          size="sm"
          onStepClick={voltarParaPasso}
        />

        <Tabs value={abaAtiva} onValueChange={setTab}>
          <TabsList className="flex-wrap">
            <TabsTrigger value="cotacao">
              <Calculator className="w-4 h-4 mr-1" />
              Cotação
            </TabsTrigger>
            <TabsTrigger value="rodonaves">
              <Truck className="w-4 h-4 mr-1" />
              Rodonaves RTE
            </TabsTrigger>
            <TabsTrigger value="tabelas">
              <MapPin className="w-4 h-4 mr-1" />
              Tabelas de Frete
            </TabsTrigger>
            <TabsTrigger value="historico">
              <Clock className="w-4 h-4 mr-1" />
              Histórico
            </TabsTrigger>
            <TabsTrigger value="templates">
              <Bookmark className="w-4 h-4 mr-1" />
              Templates
            </TabsTrigger>
            <TabsTrigger value="cenarios">
              <SplitSquareVertical className="w-4 h-4 mr-1" />
              Cenários
            </TabsTrigger>
            <TabsTrigger value="cotacoes-salvas">
              <FileCheck className="w-4 h-4 mr-1" />
              Cotações Salvas
            </TabsTrigger>
            <TabsTrigger value="ia">🤖 IA Recomendação</TabsTrigger>
          </TabsList>

          <TabsContent value="cotacao" className="space-y-4">
            {conteudoCotacao}
          </TabsContent>

          <TabsContent value="rodonaves" className="space-y-4">
            <RodonavesQuotation />
          </TabsContent>

          <TabsContent value="tabelas" className="space-y-4">
            <FreightTableManager
              tabelasList={flow.tabelasList}
              transportadoras={flow.transportadoras || []}
              isLoading={flow.isLoadingTabelas}
              onAdd={handleAddTable}
              onEdit={handleEditTable}
              onDelete={handleDeleteTable}
            />
          </TabsContent>

          <TabsContent value="historico" className="space-y-4">
            <QuotationHistory
              history={flow.history}
              onReuse={async (data) => await flow.calculate(data)}
            />
          </TabsContent>

          <TabsContent value="templates" className="space-y-4">
            <CargoTemplates
              templates={flow.templates}
              currentData={flow.cargoData}
              onSave={flow.saveTemplate}
              onDelete={flow.deleteTemplate}
              onLoad={flow.loadTemplate}
            />
          </TabsContent>

          <TabsContent value="cenarios" className="space-y-4">
            <ScenarioSimulator
              cargoData={flow.cargoData}
              simulateScenario={flow.simulateScenario}
            />

            <SimuladorReajuste cotacoes={flow.quotationResults} />
          </TabsContent>

          <TabsContent value="cotacoes-salvas" className="space-y-4">
            <CotacoesFreteManager />
          </TabsContent>

          <TabsContent value="ia" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <SmartCarrierSelector
                  onSelect={(r) =>
                    flow.selectAndAdvance({
                      transportadora_id: r.id,
                      transportadora_nome: r.nome,
                      valor_total: r.valorTotal,
                      prazo_dias: r.prazoDias,
                      score_performance: r.scorePerformance,
                      preco_por_kg: r.precoPorKg,
                      taxa_fixa: r.taxaFixa,
                      regiao_destino: r.regiao,
                      melhor_preco: false,
                      melhor_prazo: false,
                      melhor_custo_beneficio: true,
                    })
                  }
                />
              </div>
              <div className="space-y-6">
                <div className="card-base p-6 border-primary/20 bg-primary/5">
                  <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
                    <TrendingDown className="w-5 h-5 text-primary" />
                    Economia Garantida
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Comparamos o preço de todas as transportadoras cotadas para
                    este envio e mostramos o menor valor encontrado.
                  </p>
                  {quotationStats ? (
                    <div className="space-y-3">
                      <div className="flex justify-between items-center p-3 bg-white/10 rounded-lg">
                        <span className="text-xs uppercase font-bold">
                          Média da cotação ({quotationStats.total}{" "}
                          transportadoras)
                        </span>
                        <span className="font-bold">
                          {formatCurrency(quotationStats.media)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-success/20 rounded-lg border border-success/30">
                        <span className="text-xs uppercase font-bold text-success">
                          Menor preço encontrado
                        </span>
                        <span className="font-bold text-success">
                          {formatCurrency(quotationStats.melhor)}
                        </span>
                      </div>
                      {quotationStats.economia > 0 && (
                        <p className="text-[10px] text-muted-foreground">
                          Economia de {formatCurrency(quotationStats.economia)}{" "}
                          comparado à média das transportadoras consultadas.
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Faça uma cotação para comparar transportadoras com dados
                      reais.
                    </p>
                  )}
                </div>
                <TransportadoraRanking
                  transportadoras={flow.transportadoras || []}
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
