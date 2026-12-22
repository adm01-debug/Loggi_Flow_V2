import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Badge } from "@/components/ui/badge";
import { Loader2, Check, AlertTriangle } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Conciliacao, ItemImportado } from "@/hooks";
import { TIPOS_CONCILIACAO } from "./ConciliacaoList";

interface NovaConciliacaoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: { tipo: Conciliacao["tipo"]; nome: string; descricao: string; periodo_inicio: string; periodo_fim: string };
  onFormChange: (form: NovaConciliacaoDialogProps["form"]) => void;
  onCreate: () => void;
  isPending: boolean;
}

export function NovaConciliacaoDialog({ open, onOpenChange, form, onFormChange, onCreate, isPending }: NovaConciliacaoDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Nova Conciliação</DialogTitle></DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="conciliacao-dialogs-tipo">Tipo *</Label>
            <Select value={form.tipo} onValueChange={(v) => onFormChange({ ...form, tipo: v as Conciliacao["tipo"] })}>
              <SelectTrigger id="conciliacao-dialogs-tipo"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TIPOS_CONCILIACAO.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    <div>
                      <div className="font-medium">{t.label}</div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="conciliacao-dialogs-nome">Nome *</Label>
            <Input id="conciliacao-dialogs-nome" value={form.nome} onChange={(e) => onFormChange({ ...form, nome: e.target.value })} placeholder="Ex: Conciliação Dezembro 2024" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="conciliacao-dialogs-descricao">Descrição</Label>
            <Textarea id="conciliacao-dialogs-descricao" value={form.descricao} onChange={(e) => onFormChange({ ...form, descricao: e.target.value })} placeholder="Detalhes opcionais..." rows={2} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="conciliacao-dialogs-periodo-inicio">Período Início</Label>
              <Input id="conciliacao-dialogs-periodo-inicio" type="date" value={form.periodo_inicio} onChange={(e) => onFormChange({ ...form, periodo_inicio: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="conciliacao-dialogs-periodo-fim">Período Fim</Label>
              <Input id="conciliacao-dialogs-periodo-fim" type="date" value={form.periodo_fim} onChange={(e) => onFormChange({ ...form, periodo_fim: e.target.value })} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={onCreate} disabled={isPending}>
            {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Criar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface MatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedItem: ItemImportado | null;
  entregasSistema: Array<{ id: string; numero: string; data: string; transportadora: string; valor: number }>;
  onMatch: (sistemaId: string, status: "conciliado" | "divergencia" | "ignorado", observacoes?: string) => void;
}

export function MatchDialog({ open, onOpenChange, selectedItem, entregasSistema, onMatch }: MatchDialogProps) {
  const [observacoes, setObservacoes] = useState("");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh]">
        <DialogHeader><DialogTitle>Conciliar Manualmente / Gestão de Divergência</DialogTitle></DialogHeader>
        {selectedItem && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-muted/50 rounded-lg border">
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Item Importado (Fatura)</p>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold">{selectedItem.referencia_externa || "Sem referência"}</p>
                    <p className="text-sm text-muted-foreground">{selectedItem.descricao}</p>
                    <p className="text-xs text-muted-foreground mt-1">{selectedItem.transportadora_nome}</p>
                  </div>
                  <p className="text-xl font-bold text-primary">{formatCurrency(selectedItem.valor)}</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="conciliacao-dialogs-observacoes-justificativa-de">Observações / Justificativa de Divergência</Label>
                <Textarea id="conciliacao-dialogs-observacoes-justificativa-de" 
                  placeholder="Ex: Cobrança indevida de reentrega, contestação aberta..." 
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  className="h-20"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Vincular a Entrega do Sistema:</p>
                <Badge variant="outline">{entregasSistema.length} resultados</Badge>
              </div>
              <ScrollArea className="h-[350px] border rounded-lg">
                <ResponsiveTable
                  ariaLabel="Entregas do sistema para vincular"
                  data={entregasSistema}
                  keyExtractor={(e) => e.id}
                  rowClassName={(e) =>
                    cn(
                      Math.abs(selectedItem.valor - e.valor) < 0.01
                        ? "bg-success/5"
                        : "hover:bg-muted/30 transition-colors",
                    )
                  }
                  emptyState={
                    <div className="text-center py-8 text-muted-foreground">
                      Nenhuma entrega encontrada para o período selecionado.
                    </div>
                  }
                  columns={[
                    {
                      key: "numero",
                      header: "Número",
                      className: "font-medium",
                      render: (e) => e.numero,
                    },
                    {
                      key: "valor",
                      header: "Valor Sistema",
                      headClassName: "text-right",
                      className: "text-right font-medium",
                      render: (e) => formatCurrency(e.valor),
                    },
                    {
                      key: "acao",
                      header: "Ação",
                      headClassName: "text-right",
                      className: "text-right",
                      render: (e) => {
                        const match = Math.abs(selectedItem.valor - e.valor) < 0.01;
                        return (
                          <Button
                            size="sm"
                            variant={match ? "default" : "outline"}
                            className={cn(
                              match
                                ? "bg-success hover:bg-success/90"
                                : "border-warning text-warning hover:bg-warning/10",
                            )}
                            onClick={() => {
                              onMatch(e.id, match ? "conciliado" : "divergencia", observacoes);
                              setObservacoes("");
                            }}
                          >
                            {match ? <Check className="w-4 h-4 mr-1" /> : <AlertTriangle className="w-4 h-4 mr-1" />}
                            {match ? "Aprovar" : "Contestar"}
                          </Button>
                        );
                      },
                    },
                    {
                      key: "data",
                      header: "Data",
                      priority: 2,
                      className: "text-xs",
                      render: (e) => formatDate(e.data),
                    },
                    {
                      key: "transportadora",
                      header: "Transp.",
                      priority: 2,
                      className: "text-xs max-w-[100px] truncate",
                      render: (e) => e.transportadora,
                    },
                    {
                      key: "diferenca",
                      header: "Diferença",
                      priority: 2,
                      headClassName: "text-right",
                      className: "text-right font-semibold",
                      render: (e) => {
                        const diferenca = selectedItem.valor - e.valor;
                        return (
                          <span className={diferenca === 0 ? "text-success" : "text-warning"}>
                            {formatCurrency(diferenca)}
                          </span>
                        );
                      },
                    },
                  ]}
                />
              </ScrollArea>
            </div>
            
            <div className="flex justify-between items-center pt-2">
              <p className="text-xs text-muted-foreground">
                Dica: O status "Divergência" será aplicado se o valor cotado for diferente do faturado.
              </p>
              <Button variant="ghost" size="sm" onClick={() => {
                onMatch(selectedItem.id, "ignorado", observacoes);
                setObservacoes("");
              }}>
                Ignorar este item
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
