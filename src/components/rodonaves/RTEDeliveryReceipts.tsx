import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useRodonavesTracking } from "@/hooks/logistics/useRodonavesTracking";
import { FileText, Download, Loader2, Image, Eye, ListOrdered, RefreshCw, AlertTriangle, ShieldCheck } from 'lucide-react';
import {
  canDispatch,
  capabilityReason,
  dispatchBlockReason,
  MOTIVOS_COMPROVANTE,
  motivoDoBloqueioHq,
  permiteComprovanteHq,
  type MotivoComprovanteHq,
} from "@/lib/rodonaves";

interface ComprovantePendenteItem {
  entregaId: string;
  numeroEntrega: string | null;
  nfRemessa: string | null;
  recebedor: string | null;
  cliente: string | null;
  descricao: string;
}

interface ResumoComprovantesPendentes {
  tentar: ComprovantePendenteItem[];
  pendentes: ComprovantePendenteItem[];
}

/** A edge devolve o payload direto ou dentro de `data`. */
function extrairResumo(payload: unknown): ResumoComprovantesPendentes | null {
  if (!payload) return null;
  const envelope = payload as Record<string, unknown>;
  const interno = (envelope.data as Record<string, unknown>) ?? envelope;
  return Array.isArray(interno?.tentar) && Array.isArray(interno?.pendentes)
    ? (interno as unknown as ResumoComprovantesPendentes)
    : null;
}

/**
 * A RTE devolve o comprovante em `image`: um objeto, uma lista, ou a lista em
 * `data` (rota alternativa por protocolo). `null` quando a resposta e outra coisa.
 */
function comprovantesDe(payload: unknown): Array<Record<string, unknown>> | null {
  const aninhado = (payload as { data?: unknown } | null | undefined)?.data;
  const lista: unknown[] = [payload, aninhado].find(Array.isArray) ?? [payload];
  // Sem comprovante a RTE devolve 204 (`null`): o item fica na lista, senao some
  // calado e a numeracao deixa de seguir os protocolos digitados.
  const itens = lista.map(
    (item) => (item && typeof item === 'object' ? item : {}) as Record<string, unknown>,
  );
  return itens.some((item) => 'image' in item || '_error' in item) ? itens : null;
}

export function RTEDeliveryReceipts() {
  const rte = useRodonavesTracking();
  // Comprovante de ocorrencia pertence ao escopo interno da RTE (403): o botao
  // fica desabilitado com o motivo em vez de chamar a edge para falhar.
  const reasonOf = (action: string) => dispatchBlockReason(action) ?? undefined;
  const blocked = (action: string) => !canDispatch(action);
  const noteOf = (action: string) => capabilityReason(action) ?? undefined;
  const [tab, setTab] = useState('proof');
  // Etapa 069: a rota sem compressao existe para disputa e auditoria. A rotina
  // usa o comprovante normal.
  const [motivo, setMotivo] = useState<MotivoComprovanteHq>('rotina');
  const bloqueioHq = motivoDoBloqueioHq(motivo);
  const resumoPendentes = extrairResumo(rte.comprovantesPendentes);

  // Single proof
  const [nfNumero, setNfNumero] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [invoiceKey, setInvoiceKey] = useState('');
  const [protocolNumber, setProtocolNumber] = useState('');

  // Occurrence
  const [billOfLadingId, setBillOfLadingId] = useState('');
  const [occurrenceCode, setOccurrenceCode] = useState('');

  // Batch
  const [batchProtocols, setBatchProtocols] = useState('');

  // Etapa 067: auditoria do recebedor do comprovante.
  const [entregaAuditoria, setEntregaAuditoria] = useState('');

  const params = {
    nfNumero: nfNumero || undefined,
    cnpjRemetente: cnpj || undefined,
    invoiceKey: invoiceKey || undefined,
    protocolNumber: protocolNumber || undefined,
  };

  const renderResult = (data: unknown) => {
    if (!data) return null;
    const d = data as Record<string, unknown>;
    const inner = d?.data as Record<string, unknown>;
    const comprovantes = comprovantesDe(inner);
    if (comprovantes) {
      return (
        <div className="mt-4 p-3 border rounded-lg bg-card space-y-3">
          {comprovantes.map((item, i) => {
            const rotulo = comprovantes.length > 1 ? `Comprovante ${i + 1}` : 'Comprovante';
            const imagem = typeof item.image === 'string' ? item.image : '';
            if (!imagem) {
              return (
                <p key={i} className="text-sm text-muted-foreground">
                  {rotulo}{item.protocolNumber ? ` (protocolo ${String(item.protocolNumber)})` : ''}: {String(item.message || item._error || 'sem imagem na resposta')}
                </p>
              );
            }
            // URL externa a CSP nao deixa carregar em <img>: vira link.
            if (/^https?:\/\//i.test(imagem)) {
              return (
                <a key={i} href={imagem} target="_blank" rel="noopener noreferrer" className="block text-primary underline text-sm">📥 Baixar {rotulo}</a>
              );
            }
            return (
              <div key={i}>
                <p className="text-sm font-medium mb-2">{rotulo} obtido:</p>
                <img src={imagem.startsWith('data:') ? imagem : `data:image/jpeg;base64,${imagem}`} alt={rotulo} loading="lazy" className="max-w-full rounded border" />
              </div>
            );
          })}
        </div>
      );
    }
    if (inner?.Url || inner?.url) {
      return (
        <div className="mt-4 p-3 border rounded-lg bg-card">
          <a href={String(inner.Url || inner.url)} target="_blank" rel="noopener noreferrer" className="text-primary underline text-sm">📥 Baixar Comprovante</a>
        </div>
      );
    }
    return (
      <div className="mt-4 p-3 border rounded-lg bg-card">
        <pre className="text-xs whitespace-pre-wrap">{JSON.stringify(d?.data || d, null, 2)}</pre>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <FileText className="w-5 h-5 text-primary" />
        <h3 className="font-semibold">Comprovantes e Recibos RTE</h3>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid grid-cols-5 w-full">
          <TabsTrigger value="proof"><FileText className="w-3 h-3 mr-1" />Comprovante</TabsTrigger>
          <TabsTrigger value="info"><Eye className="w-3 h-3 mr-1" />Info Entrega</TabsTrigger>
          <TabsTrigger value="occurrence"><Image className="w-3 h-3 mr-1" />Ocorrência</TabsTrigger>
          <TabsTrigger value="batch"><ListOrdered className="w-3 h-3 mr-1" />Lote</TabsTrigger>
          <TabsTrigger value="pendentes"><AlertTriangle className="w-3 h-3 mr-1" />Pendências</TabsTrigger>
        </TabsList>

        <TabsContent value="proof" className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="rte-comprovantes-nf-numero">NF Número</Label><Input id="rte-comprovantes-nf-numero" value={nfNumero} onChange={e => setNfNumero(e.target.value)} /></div>
            <div><Label htmlFor="rte-comprovantes-cnpj-remetente">CNPJ Remetente</Label><Input id="rte-comprovantes-cnpj-remetente" inputMode="numeric" value={cnpj} onChange={e => setCnpj(e.target.value)} /></div>
            <div><Label htmlFor="rte-comprovantes-chave-nf-e">Chave NF-e</Label><Input id="rte-comprovantes-chave-nf-e" value={invoiceKey} onChange={e => setInvoiceKey(e.target.value)} /></div>
            <div><Label htmlFor="rte-comprovantes-protocolo">Protocolo</Label><Input id="rte-comprovantes-protocolo" value={protocolNumber} onChange={e => setProtocolNumber(e.target.value)} /></div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="motivo-comprovante">Motivo do pedido</Label>
            <Select value={motivo} onValueChange={(v) => setMotivo(v as MotivoComprovanteHq)}>
              <SelectTrigger id="motivo-comprovante" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MOTIVOS_COMPROVANTE.map((opcao) => (
                  <SelectItem key={opcao.valor} value={opcao.valor}>
                    {opcao.rotulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => rte.getDeliveryProof(params)} disabled={rte.isLoadingProof}>
              {rte.isLoadingProof ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}Comprovante Normal
            </Button>
            <Button
              variant="outline"
              disabled={!permiteComprovanteHq(motivo)}
              onClick={() => rte.getDeliveryProofHQ(params)}
              title={bloqueioHq ?? noteOf("delivery-proof-hq")}
            >
              <Download className="w-4 h-4 mr-2" />Comprovante HD
            </Button>
          </div>
          {renderResult(rte.deliveryProof)}
          {renderResult(rte.deliveryProofHQ)}
        </TabsContent>

        <TabsContent value="info" className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div><Label htmlFor="rte-comprovantes-nf-numero-2">NF Número</Label><Input id="rte-comprovantes-nf-numero-2" value={nfNumero} onChange={e => setNfNumero(e.target.value)} /></div>
            <div><Label htmlFor="rte-comprovantes-cnpj-remetente-2">CNPJ Remetente</Label><Input id="rte-comprovantes-cnpj-remetente-2" inputMode="numeric" value={cnpj} onChange={e => setCnpj(e.target.value)} /></div>
            <div><Label htmlFor="rte-comprovantes-protocolo-2">Protocolo</Label><Input id="rte-comprovantes-protocolo-2" value={protocolNumber} onChange={e => setProtocolNumber(e.target.value)} /></div>
          </div>
          <Button onClick={() => rte.getDeliveryInfo({ nfNumero: nfNumero || undefined, cnpjRemetente: cnpj || undefined, protocolNumber: protocolNumber || undefined })} disabled={rte.isLoadingDeliveryInfo} title={noteOf("delivery-info")}>
            {rte.isLoadingDeliveryInfo ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Eye className="w-4 h-4 mr-2" />}Consultar Info
          </Button>
          {renderResult(rte.deliveryInfo)}
        </TabsContent>

        <TabsContent value="occurrence" className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="rte-comprovantes-bill-of-lading-id">Bill of Lading ID *</Label><Input id="rte-comprovantes-bill-of-lading-id" type="number" value={billOfLadingId} onChange={e => setBillOfLadingId(e.target.value)} /></div>
            <div><Label htmlFor="rte-comprovantes-codigo-ocorrencia">Código Ocorrência *</Label><Input id="rte-comprovantes-codigo-ocorrencia" value={occurrenceCode} onChange={e => setOccurrenceCode(e.target.value)} /></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={blocked("occurrence-receipt")}
              title={reasonOf("occurrence-receipt")}
              onClick={() => rte.getOccurrenceReceipt({ billOfLadingId: billOfLadingId.trim(), occurrenceCode, loadImageContent: true })}
            >
              <FileText className="w-4 h-4 mr-2" />Comprovante
            </Button>
            <Button
              variant="outline"
              disabled={blocked("occurrence-receipt-list")}
              title={reasonOf("occurrence-receipt-list")}
              onClick={() => rte.getOccurrenceReceiptList({ billOfLadingId: billOfLadingId.trim(), occurrenceCode })}
            >
              <ListOrdered className="w-4 h-4 mr-2" />Lista
            </Button>
            <Button
              variant="outline"
              disabled={blocked("occurrence-receipt-image")}
              title={reasonOf("occurrence-receipt-image")}
              onClick={() => rte.getOccurrenceReceiptImage({ billOfLadingId: billOfLadingId.trim(), occurrenceCode })}
            >
              <Image className="w-4 h-4 mr-2" />Imagem
            </Button>
          </div>
          {renderResult(rte.occurrenceReceipt)}
          {renderResult(rte.occurrenceReceiptList)}
          {renderResult(rte.occurrenceReceiptImage)}
        </TabsContent>

        <TabsContent value="batch" className="space-y-4">
          <div>
            <Label htmlFor="rte-comprovantes-protocolos-separados-por-virgula">Protocolos (separados por vírgula)</Label>
            <Input id="rte-comprovantes-protocolos-separados-por-virgula" value={batchProtocols} onChange={e => setBatchProtocols(e.target.value)} placeholder="123456, 789012, ..." />
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => rte.getDeliveryReceiptByProtocols({ protocols: batchProtocols.split(',').map(p => p.trim()).filter(Boolean) })}
              title={noteOf("delivery-receipt-by-protocols")}
            >
              <Download className="w-4 h-4 mr-2" />Baixar por Protocolos
            </Button>
            <Button variant="outline" title={noteOf("delivery-receipt-batch")} onClick={() => {
              const protocols = batchProtocols.split(',').map(p => p.trim()).filter(Boolean);
              rte.getDeliveryReceiptBatch({ body: { protocolNumber: protocols }, protocols });
            }}>
              <ListOrdered className="w-4 h-4 mr-2" />Download em Lote
            </Button>
          </div>
          {renderResult(rte.deliveryReceiptByProtocolsResult)}
          {renderResult(rte.deliveryReceiptBatchResult)}
        </TabsContent>

        <TabsContent value="pendentes" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Comprovante que a RTE bloqueou na entrega. Até 7 dias o pedido é
            repetido automaticamente; depois disso vira pendência para o
            operador.
          </p>
          <div className="space-y-2 rounded-lg border p-3">
            <Label htmlFor="entrega-auditoria">Auditar recebedor do comprovante</Label>
            <div className="flex flex-wrap gap-2">
              <Input
                id="entrega-auditoria"
                placeholder="ID da entrega"
                value={entregaAuditoria}
                onChange={(e) => setEntregaAuditoria(e.target.value)}
              />
              <Button
                variant="outline"
                onClick={() => rte.validarComprovante({ entregaId: entregaAuditoria.trim() })}
                disabled={!entregaAuditoria.trim() || rte.isLoadingValidarComprovante}
                title="Compara o recebedor extraido do comprovante com o recebedor do evento"
              >
                {rte.isLoadingValidarComprovante ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4 mr-2" />
                )}
                Auditar
              </Button>
            </div>
            {renderResult(rte.validacaoComprovante)}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => rte.listarComprovantesPendentes({})}
              disabled={rte.isLoadingComprovantesPendentes}
            >
              {rte.isLoadingComprovantesPendentes ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              Verificar pendências
            </Button>
            <Button
              variant="outline"
              onClick={() => rte.repetirComprovantes({ limite: 10 })}
              disabled={rte.isLoadingRepetirComprovantes}
            >
              {rte.isLoadingRepetirComprovantes ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Download className="w-4 h-4 mr-2" />
              )}
              Tentar de novo (10)
            </Button>
          </div>
          {resumoPendentes && (
            <div className="space-y-3">
              <p className="text-sm font-medium" data-testid="resumo-comprovantes-pendentes">
                {resumoPendentes.tentar.length} na janela de retentativa ·{" "}
                {resumoPendentes.pendentes.length} pendência(s)
              </p>
              {[...resumoPendentes.pendentes, ...resumoPendentes.tentar].map((item) => (
                <div
                  key={item.entregaId}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3"
                >
                  <div>
                    <p className="text-sm font-medium">{item.descricao}</p>
                    <p className="text-xs text-muted-foreground">
                      {[item.cliente, item.recebedor].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => rte.repetirComprovantes({ entregaIds: [item.entregaId] })}
                    disabled={rte.isLoadingRepetirComprovantes}
                  >
                    Buscar agora
                  </Button>
                </div>
              ))}
            </div>
          )}
          {renderResult(rte.comprovantesRepetidos)}
        </TabsContent>
      </Tabs>
    </div>
  );
}
