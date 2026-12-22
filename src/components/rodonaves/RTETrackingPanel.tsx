/* eslint-disable max-lines */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  eventosDoRastreio,
  passosDetalhados,
  resumoAcoesDoRastreio,
  type AcaoSugerida,
  type EventoTimeline,
} from "@/lib/rodonaves";
import {
  useRodonavesTracking,
  RODONAVES_STATUS_MAP,
} from "@/hooks/logistics/useRodonavesTracking";
import { RTEHistoricoRastreio } from "./RTEHistoricoRastreio";
import {
  Search,
  Loader2,
  Package,
  ListOrdered,
  Filter,
  MapPin,
  Clock,
  FileText,
  History,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

export function RTETrackingPanel() {
  const rte = useRodonavesTracking();
  const [tab, setTab] = useState("single");

  // Single tracking
  const [nfNumero, setNfNumero] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [invoiceKey, setInvoiceKey] = useState("");
  const [protocolNumber, setProtocolNumber] = useState("");

  // Batch tracking
  const [batchCnpj, setBatchCnpj] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  // Etapa 056: a carga histórica começa em out/2022 e avança um mês por vez.
  const [histMes, setHistMes] = useState("2022-10");

  // Batch by params
  const [paramCnpj, setParamCnpj] = useState("");
  const [cteNumber, setCteNumber] = useState("");
  const [paramNf, setParamNf] = useState("");
  const [protocolParam, setProtocolParam] = useState("");

  const handleSingleTrack = () => {
    if (!nfNumero && !invoiceKey && !protocolNumber) return;
    rte.track({
      nfNumero: nfNumero || undefined,
      cnpjRemetente: cnpj || undefined,
      invoiceKey: invoiceKey || undefined,
      protocolNumber: protocolNumber || undefined,
    });
  };

  const handleSteps = () => {
    rte.getTrackingSteps({
      nfNumero: nfNumero || undefined,
      cnpjRemetente: cnpj || undefined,
      invoiceKey: invoiceKey || undefined,
      protocolNumber: protocolNumber || undefined,
    });
  };

  const handleBatch = () => {
    if (!batchCnpj || !startDate || !endDate) return;
    rte.trackBatch({ cnpjRemetente: batchCnpj, startDate, endDate, page });
  };

  const handleBatchPaginated = () => {
    if (!batchCnpj || !startDate || !endDate) return;
    rte.trackBatchPaginated({
      cnpjRemetente: batchCnpj,
      startDate,
      endDate,
      page,
    });
  };

  /** Etapa 052: varredura por janelas seguras, com resumo por janela. */
  const handleScanTracking = () => {
    if (!batchCnpj || !startDate || !endDate) return;
    rte.scanTracking({ cnpjRemetente: batchCnpj, startDate, endDate });
  };

  const handleBatchByOccurrence = () => {
    if (!batchCnpj || !startDate || !endDate) return;
    rte.trackBatchByOccurrence({
      cnpjRemetente: batchCnpj,
      startDate,
      endDate,
      page,
    });
  };

  const handleBatchByParams = () => {
    if (!paramCnpj) return;
    rte.trackBatchByParams({
      cnpjRemetente: paramCnpj,
      cTeNumber: cteNumber ? parseInt(cteNumber) : undefined,
      nfNumero: paramNf || undefined,
      protocolNumber: protocolParam || undefined,
      page,
    });
  };

  const renderScanSummary = () => {
    const resumo = rte.scanTrackingResult as
      | {
          janelas: number;
          fretes: number;
          cortadas: number;
          repetidas: number;
          porJanela: string[];
          semPedido?: number;
          comSugestao?: number;
        }
      | undefined;
    if (!resumo) return null;
    return (
      <div className="rounded-md border p-3 space-y-2">
        <p className="text-sm font-medium">Varredura do período</p>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{resumo.janelas} janela(s)</Badge>
          <Badge variant="secondary">{resumo.fretes} frete(s)</Badge>
          {resumo.cortadas > 0 && (
            <Badge variant="outline">{resumo.cortadas} janela(s) dividida(s)</Badge>
          )}
          {resumo.repetidas > 0 && (
            <Badge variant="destructive">
              {resumo.repetidas} página(s) repetida(s)
            </Badge>
          )}
          {(resumo.semPedido ?? 0) > 0 && (
            <Badge variant="destructive">
              {resumo.semPedido} frete(s) sem pedido
            </Badge>
          )}
          {(resumo.comSugestao ?? 0) > 0 && (
            <Badge variant="outline">
              {resumo.comSugestao} com vínculo sugerido
            </Badge>
          )}
        </div>
        <ul className="text-xs text-muted-foreground space-y-1 max-h-40 overflow-y-auto">
          {resumo.porJanela.map((linha) => (
            <li key={linha}>{linha}</li>
          ))}
        </ul>
      </div>
    );
  };

  // Etapa 054: frete que viajou sem pedido fica visível na aba Lote até alguém
  // vincular a uma entrega (o sistema já sugere pelo NF/destinatário) ou
  // assumir que é ignorado.
  const handleBackfill = (mes: string = histMes) => {
    setHistMes(mes);
    rte.backfillTracking({ mes, cnpjRemetente: batchCnpj });
  };

  const renderBackfill = () => {
    const resultado = rte.backfillTrackingResult as
      | {
        mes?: string;
        proximoMes?: string;
        ctesImportados?: number;
        fretesSemPedido?: number;
        fretes?: number;
        janelasVarridas?: number;
        restantes?: number;
      }
      | undefined;
    return (
      <div className="rounded-lg border p-3 space-y-2">
        <div className="flex items-center gap-2">
          <Label htmlFor="rte-rastreio-carga-historica-desde-out-2022">Carga histórica (desde out/2022)</Label>
          <Input id="rte-rastreio-carga-historica-desde-out-2022"
            type="month"
            value={histMes}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setHistMes(e.target.value)}
            className="w-40"
          />
          <Button
            variant="outline"
            onClick={() => handleBackfill()}
            disabled={rte.isBackfillingTracking || !histMes}
          >
            <ListOrdered className="w-4 h-4 mr-2" />
            {rte.isBackfillingTracking ? "Importando..." : "Importar mês"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Um mês por execução, para não estourar o limite de chamadas da RTE.
        </p>
        {resultado && (
          <div className="text-sm space-y-1">
            <p>
              Mês <strong>{resultado.mes}</strong>: {resultado.fretes ?? 0} frete(s)
              em {resultado.janelasVarridas ?? 0} janela(s),{" "}
              {resultado.ctesImportados ?? 0} CT-e(s) no total.
            </p>
            {(resultado.fretesSemPedido ?? 0) > 0 && (
              <p className="text-amber-600">
                {resultado.fretesSemPedido} frete(s) sem pedido entraram na fila
                de pendências abaixo.
              </p>
            )}
            {(resultado.restantes ?? 0) > 0 && (
              <p className="text-muted-foreground">
                Restam {resultado.restantes} janela(s) deste mês — importe de novo
                para concluir.
              </p>
            )}
            {resultado.proximoMes && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleBackfill(resultado.proximoMes!)}
                disabled={rte.isBackfillingTracking}
              >
                Importar {resultado.proximoMes}
              </Button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderFretesSemPedido = () => {
    const pendencias = rte.fretesSemPedido ?? [];
    if (rte.isLoadingFretesSemPedido) {
      return (
        <p className="text-xs text-muted-foreground">
          Carregando fretes sem pedido...
        </p>
      );
    }
    if (pendencias.length === 0) return null;
    return (
      <div className="rounded-md border p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-destructive" />
            Fretes sem pedido ({pendencias.length})
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => rte.refetchFretesSemPedido()}
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Atualizar
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          A transportadora movimentou estes fretes e não existe pedido
          correspondente no sistema.
        </p>
        <ul className="space-y-2 max-h-72 overflow-y-auto">
          {pendencias.map((pendencia) => (
            <li
              key={pendencia.id}
              className="rounded border p-2 space-y-1 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2">
                {pendencia.nf && (
                  <Badge variant="secondary">NF {pendencia.nf}</Badge>
                )}
                {pendencia.numero_cte && (
                  <Badge variant="outline">CT-e {pendencia.numero_cte}</Badge>
                )}
                {pendencia.protocolo && (
                  <Badge variant="outline">
                    Protocolo {pendencia.protocolo}
                  </Badge>
                )}
                {pendencia.cidade && (
                  <span className="text-muted-foreground">
                    {pendencia.cidade}
                    {pendencia.uf ? `/${pendencia.uf}` : ""}
                  </span>
                )}
              </div>
              {pendencia.destinatario_nome && (
                <p className="text-muted-foreground">
                  {pendencia.destinatario_nome}
                  {pendencia.destinatario_documento
                    ? ` · ${pendencia.destinatario_documento}`
                    : ""}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {pendencia.sugestao_entrega_id ? (
                  <Button
                    size="sm"
                    disabled={rte.isResolvingFreteSemPedido}
                    onClick={() =>
                      rte.resolverFreteSemPedido({
                        id: pendencia.id,
                        entregaId: pendencia.sugestao_entrega_id,
                      })
                    }
                  >
                    Vincular{" "}
                    {pendencia.sugestao?.numero_entrega ?? "entrega sugerida"}
                  </Button>
                ) : (
                  <span className="text-muted-foreground">
                    Sem sugestão automática
                  </span>
                )}
                {pendencia.sugestao_motivo && (
                  <Badge variant="secondary">{pendencia.sugestao_motivo}</Badge>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={rte.isResolvingFreteSemPedido}
                  onClick={() =>
                    rte.resolverFreteSemPedido({
                      id: pendencia.id,
                      ignorar: true,
                    })
                  }
                >
                  Ignorar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  const renderAcoes = (data: unknown) => {
    if (data === undefined) return null;
    const resumo = resumoAcoesDoRastreio(eventosDoRastreio(data));
    if (!resumo.extravio && resumo.acoes.length === 0) return null;
    return (
      <div className="rounded-lg border bg-card p-3 space-y-2">
        <p className="text-sm font-medium">Próximo passo</p>
        {resumo.extravio && (
          <div className="flex items-center gap-2 text-sm text-destructive">
            <AlertTriangle className="w-4 h-4" />
            Extravio ou roubo registrado — abrir indenização e avisar o cliente.
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {resumo.acoes.map((acao: AcaoSugerida) => (
            <Button
              key={acao.categoria}
              size="sm"
              variant={acao.critico ? "destructive" : "outline"}
              onClick={() =>
                rte.track({
                  nfNumero: nfNumero || undefined,
                  cnpjRemetente: cnpj || undefined,
                  invoiceKey: invoiceKey || undefined,
                  protocolNumber: protocolNumber || undefined,
                })
              }
              title={`${acao.rotulo} → ${acao.destino}`}
            >
              {acao.texto}
            </Button>
          ))}
        </div>
      </div>
    );
  };

  const renderEvents = (data: unknown) => {
    if (data === undefined) return null;
    // O spec v3 devolve `events[]`; a resposta antiga, `Events[]`/`Tracking[]`.
    // O helper resolve os tres nomes e devolve a linha do tempo normalizada.
    const timeline = eventosDoRastreio(data);
    if (timeline.vazio)
      return (
        <p className="text-sm text-muted-foreground">
          Nenhum evento para este rastreio
        </p>
      );

    return (
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {timeline.events.map((ev: EventoTimeline, i: number) => {
          const code = Number(ev.codigo ?? 0);
          const status = (RODONAVES_STATUS_MAP as Record<number, { label: string; severity: string } | undefined>)[code];
          const severityColors: Record<string, string> = {
            info: "bg-primary/10 text-primary",
            success: "bg-success/10 text-success",
            warning: "bg-warning/10 text-warning",
            error: "bg-destructive/10 text-destructive",
          };

          return (
            <div key={i} className="p-3 rounded-lg border bg-card space-y-1">
              <div className="flex items-center justify-between">
                <Badge className={severityColors[status?.severity || "info"]}>
                  {status?.label || ev.descricao}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {ev.data} {ev.hora}
                </span>
              </div>
              {ev.cidade && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {ev.cidade}/{ev.uf ?? ""}
                  {ev.filial ? ` - ${ev.filial}` : ""}
                </p>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  /** Etapa 057: rota entre unidades, com o StepCode tratado como sistema "step". */
  const renderSteps = (data: unknown) => {
    const passos = passosDetalhados(data);
    if (passos.length === 0) return renderBatchResults(data);
    return (
      <ol className="relative border-l border-border ml-2 space-y-3 max-h-96 overflow-y-auto">
        {passos.map((passo, i) => (
          <li key={`${passo.codigo}-${passo.data}-${i}`} className="ml-4">
            <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-info" />
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="text-[10px]">
                {passo.codigo} · {passo.fase}
              </Badge>
              {passo.tipoUnidade ? (
                <Badge
                  variant="outline"
                  className="text-[10px]"
                  title={passo.tipoUnidadeRotulo ?? undefined}
                >
                  {passo.tipoUnidade}
                </Badge>
              ) : null}
              <span className="text-sm font-medium">{passo.descricao}</span>
              <span className="text-xs text-muted-foreground">
                {passo.data} {passo.hora}
              </span>
            </div>
            {passo.unidade || passo.cidade ? (
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                <MapPin className="w-3 h-3" />
                {[passo.unidade, passo.cidade && `${passo.cidade}/${passo.uf ?? ""}`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    );
  };

  const renderBatchResults = (data: unknown) => {
    if (!data) return null;
    const d = data as { data?: unknown[] | unknown };
    const items: unknown[] = (() => {
      if (Array.isArray(d?.data)) return d.data;
      if (d?.data) return [d.data];
      return [];
    })();
    if (items.length === 0)
      return <p className="text-sm text-muted-foreground">Nenhum resultado</p>;
    return (
      <div className="space-y-2 max-h-96 overflow-y-auto">
        {items.map((item: unknown, i: number) => (
          <div key={i} className="p-3 rounded-lg border bg-card text-sm">
            <pre className="whitespace-pre-wrap text-xs overflow-x-auto">
              {JSON.stringify(item, null, 2)}
            </pre>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Package className="w-5 h-5 text-primary" />
        <h3 className="font-semibold">Rastreamento RTE Completo</h3>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid grid-cols-6 w-full">
          <TabsTrigger value="single">
            <Search className="w-3 h-3 mr-1" />
            Individual
          </TabsTrigger>
          <TabsTrigger value="steps">
            <Clock className="w-3 h-3 mr-1" />
            Passos
          </TabsTrigger>
          <TabsTrigger value="batch">
            <ListOrdered className="w-3 h-3 mr-1" />
            Lote
          </TabsTrigger>
          <TabsTrigger value="params">
            <Filter className="w-3 h-3 mr-1" />
            Por Parâmetros
          </TabsTrigger>
          <TabsTrigger value="occurrence">
            <FileText className="w-3 h-3 mr-1" />
            Ocorrências
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="w-3 h-3 mr-1" />
            Trilha
          </TabsTrigger>
        </TabsList>

        <TabsContent value="single" className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rte-rastreio-nf-numero">NF Número</Label>
              <Input id="rte-rastreio-nf-numero"
                value={nfNumero}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setNfNumero(e.target.value)
                }
                placeholder="Ex: 12345"
              />
            </div>
            <div>
              <Label htmlFor="rte-rastreio-cnpj-remetente">CNPJ Remetente</Label>
              <Input id="rte-rastreio-cnpj-remetente"
                inputMode="numeric"
                value={cnpj}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setCnpj(e.target.value)
                }
                placeholder="00.000.000/0000-00"
              />
            </div>
            <div>
              <Label htmlFor="rte-rastreio-chave-nf-e">Chave NF-e</Label>
              <Input id="rte-rastreio-chave-nf-e"
                value={invoiceKey}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setInvoiceKey(e.target.value)
                }
                placeholder="44 dígitos"
              />
            </div>
            <div>
              <Label htmlFor="rte-rastreio-protocolo">Protocolo</Label>
              <Input id="rte-rastreio-protocolo"
                value={protocolNumber}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setProtocolNumber(e.target.value)
                }
                placeholder="Ex: 987654"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleSingleTrack} disabled={rte.isTracking}>
              {rte.isTracking ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Search className="w-4 h-4 mr-2" />
              )}
              Rastrear
            </Button>
          </div>
          {renderAcoes(rte.trackingResult)}
          {renderEvents(rte.trackingResult)}
          {rte.trackingResult?.IdentificadorRastreio ? (
            <p className="text-xs text-muted-foreground">
              Identificado pela{" "}
              <span className="font-medium text-foreground">
                {rte.trackingResult.IdentificadorRastreio.rotulo}
              </span>
              {rte.trackingResult.IdentificadorRastreio.final
                ? ` terminada em ${rte.trackingResult.IdentificadorRastreio.final}`
                : ""}{" "}
              — a próxima consulta deste pedido começa por ela.
            </p>
          ) : null}
        </TabsContent>

        <TabsContent value="steps" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Os passos detalhados quebram a rota em trechos; use o mesmo
            protocolo preenchido na aba Individual.
          </p>
          <Button
            variant="outline"
            onClick={handleSteps}
            disabled={rte.isLoadingSteps}
          >
            {rte.isLoadingSteps ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Clock className="w-4 h-4 mr-2" />
            )}
            Passos Detalhados
          </Button>
          {rte.trackingSteps && renderSteps(rte.trackingSteps)}
        </TabsContent>

        <TabsContent value="batch" className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="rte-rastreio-cnpj-remetente-2">CNPJ Remetente *</Label>
              <Input id="rte-rastreio-cnpj-remetente-2"
                value={batchCnpj}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setBatchCnpj(e.target.value)
                }
                placeholder="00.000.000/0000-00"
              />
            </div>
            <div>
              <Label htmlFor="rte-rastreio-data-inicio">Data Início *</Label>
              <Input id="rte-rastreio-data-inicio"
                type="date"
                value={startDate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setStartDate(e.target.value)
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-rastreio-data-fim">Data Fim *</Label>
              <Input id="rte-rastreio-data-fim"
                type="date"
                value={endDate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setEndDate(e.target.value)
                }
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="rte-rastreio-pagina">Página:</Label>
            <Input id="rte-rastreio-pagina"
              type="number"
              value={page}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setPage(parseInt(e.target.value) || 1)
              }
              className="w-20"
              min={1}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleBatch} disabled={rte.isTrackingBatch}>
              {rte.isTrackingBatch ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <ListOrdered className="w-4 h-4 mr-2" />
              )}
              Lote Simples
            </Button>
            <Button variant="outline" onClick={handleBatchPaginated}>
              <ListOrdered className="w-4 h-4 mr-2" />
              Lote Paginado
            </Button>
            <Button
              variant="outline"
              onClick={handleScanTracking}
              disabled={rte.isScanningTracking}
            >
              <ListOrdered className="w-4 h-4 mr-2" />
              {rte.isScanningTracking ? "Varrendo..." : "Varrer Período"}
            </Button>
          </div>
          {renderScanSummary()}
          {renderBackfill()}
          {renderFretesSemPedido()}
          {renderBatchResults(rte.batchResult || rte.trackBatchPaginatedResult)}
        </TabsContent>

        <TabsContent value="params" className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rte-rastreio-cnpj-remetente-3">CNPJ Remetente *</Label>
              <Input id="rte-rastreio-cnpj-remetente-3"
                value={paramCnpj}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setParamCnpj(e.target.value)
                }
                placeholder="00.000.000/0000-00"
              />
            </div>
            <div>
              <Label htmlFor="rte-rastreio-ct-e-numero">CT-e Número</Label>
              <Input id="rte-rastreio-ct-e-numero"
                value={cteNumber}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setCteNumber(e.target.value)
                }
                type="number"
              />
            </div>
            <div>
              <Label htmlFor="rte-rastreio-nf-numero-2">NF Número</Label>
              <Input id="rte-rastreio-nf-numero-2"
                value={paramNf}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setParamNf(e.target.value)
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-rastreio-protocolo-2">Protocolo</Label>
              <Input id="rte-rastreio-protocolo-2"
                value={protocolParam}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setProtocolParam(e.target.value)
                }
              />
            </div>
          </div>
          <Button onClick={handleBatchByParams}>
            <Search className="w-4 h-4 mr-2" />
            Buscar por Parâmetros
          </Button>
          {renderBatchResults(rte.trackBatchByParamsResult)}
        </TabsContent>

        <TabsContent value="occurrence" className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="rte-rastreio-cnpj-remetente-4">CNPJ Remetente *</Label>
              <Input id="rte-rastreio-cnpj-remetente-4"
                value={batchCnpj}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setBatchCnpj(e.target.value)
                }
                placeholder="00.000.000/0000-00"
              />
            </div>
            <div>
              <Label htmlFor="rte-rastreio-data-inicio-2">Data Início *</Label>
              <Input id="rte-rastreio-data-inicio-2"
                type="date"
                value={startDate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setStartDate(e.target.value)
                }
              />
            </div>
            <div>
              <Label htmlFor="rte-rastreio-data-fim-2">Data Fim *</Label>
              <Input id="rte-rastreio-data-fim-2"
                type="date"
                value={endDate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setEndDate(e.target.value)
                }
              />
            </div>
          </div>
          <Button onClick={handleBatchByOccurrence}>
            <Filter className="w-4 h-4 mr-2" />
            Buscar por Ocorrências
          </Button>
          {renderBatchResults(rte.batchByOccurrenceResult)}
        </TabsContent>
        <TabsContent value="history" className="space-y-4">
          <RTEHistoricoRastreio />
        </TabsContent>
      </Tabs>
    </div>
  );
}
