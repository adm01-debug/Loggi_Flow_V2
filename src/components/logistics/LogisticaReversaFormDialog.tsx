import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useVinculosReversa,
  type LogisticaReversa,
  type OpcaoCliente,
  type OpcaoEntrega,
} from "@/hooks/logistics/useLogisticaReversaReal";
import {
  FORM_REVERSA_VAZIO,
  SEM_VINCULO,
  formDeReversa,
  montarPayload,
  type FormReversa,
  type PayloadReversa,
} from "@/hooks/logistics/logisticaReversaForm";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = nova solicitação; preenchido = edição. */
  item: LogisticaReversa | null;
  isSaving: boolean;
  /** Só quem tem alçada financeira grava estorno; o banco recusa os demais. */
  podeInformarEstorno?: boolean;
  onSubmit: (payload: PayloadReversa) => void;
}

const rotuloCliente = (c: OpcaoCliente) =>
  c.nome_fantasia && c.nome_fantasia !== c.razao_social
    ? `${c.razao_social} (${c.nome_fantasia})`
    : c.razao_social;

const rotuloEntrega = (e: OpcaoEntrega) =>
  e.codigo_rastreamento
    ? `${e.numero_entrega} · ${e.codigo_rastreamento}`
    : e.numero_entrega;

/** O conteúdo só monta com o diálogo aberto: o estado nasce já preenchido e as listas só carregam aí. */
export function LogisticaReversaFormDialog(props: Props) {
  const [sujo, setSujo] = useState(false);
  const { confirm } = useConfirm();
  const guard = useDirtyDialogGuard({
    isDirty: sujo,
    confirm,
    onConfirmClose: () => {
      setSujo(false);
      props.onOpenChange(false);
    },
  });
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent
        {...guard}
        className="max-w-md max-h-[90vh] overflow-y-auto"
      >
        <ConteudoFormulario
          key={props.item?.id ?? "nova"}
          item={props.item}
          isSaving={props.isSaving}
          podeInformarEstorno={props.podeInformarEstorno}
          onDirtyChange={setSujo}
          onCancel={() => props.onOpenChange(false)}
          onSubmit={props.onSubmit}
        />
      </DialogContent>
    </Dialog>
  );
}

function ConteudoFormulario({
  item,
  isSaving,
  podeInformarEstorno = true,
  onCancel,
  onSubmit,
  onDirtyChange,
}: Pick<Props, "item" | "isSaving" | "podeInformarEstorno" | "onSubmit"> & {
  onCancel: () => void;
  onDirtyChange: (sujo: boolean) => void;
}) {
  const inicial = useMemo<FormReversa>(
    () => (item ? formDeReversa(item) : FORM_REVERSA_VAZIO),
    [item],
  );
  const [form, setForm] = useState<FormReversa>(inicial);
  const sujo = JSON.stringify(form) !== JSON.stringify(inicial);
  useEffect(() => onDirtyChange(sujo), [sujo, onDirtyChange]);
  const { clientes, entregas } = useVinculosReversa(true);

  const opcoesClientes = useMemo(() => {
    const lista = clientes.data ?? [];
    if (item?.cliente_id && !lista.some((c) => c.id === item.cliente_id)) {
      return [
        ...lista,
        {
          id: item.cliente_id,
          razao_social: item.clientes?.razao_social ?? "Cliente vinculado",
          nome_fantasia: null,
        },
      ];
    }
    return lista;
  }, [clientes.data, item]);

  const opcoesEntregas = useMemo(() => {
    const lista = (entregas.data ?? []).filter(
      (e) =>
        form.cliente_id === SEM_VINCULO ||
        e.cliente_id === form.cliente_id ||
        e.id === form.entrega_id,
    );
    if (
      item?.entrega_id &&
      item.entrega_id === form.entrega_id &&
      !lista.some((e) => e.id === item.entrega_id)
    ) {
      return [
        ...lista,
        {
          id: item.entrega_id,
          numero_entrega:
            item.entregas?.codigo_rastreamento ?? "Entrega vinculada",
          codigo_rastreamento: null,
          cliente_id: item.cliente_id,
        },
      ];
    }
    return lista;
  }, [entregas.data, form.cliente_id, form.entrega_id, item]);

  const escolherCliente = (clienteId: string) =>
    setForm((prev) => {
      const entregaAtual = entregas.data?.find((e) => e.id === prev.entrega_id);
      const manterEntrega =
        clienteId === SEM_VINCULO ||
        !entregaAtual ||
        entregaAtual.cliente_id === clienteId;
      return {
        ...prev,
        cliente_id: clienteId,
        entrega_id: manterEntrega ? prev.entrega_id : SEM_VINCULO,
      };
    });

  const escolherEntrega = (entregaId: string) =>
    setForm((prev) => {
      const entrega = entregas.data?.find((e) => e.id === entregaId);
      const herdaCliente =
        prev.cliente_id === SEM_VINCULO && entrega?.cliente_id;
      return {
        ...prev,
        entrega_id: entregaId,
        cliente_id: herdaCliente ? entrega.cliente_id! : prev.cliente_id,
      };
    });

  const handleSubmit = () => {
    const resultado = montarPayload(form);
    if (!resultado.ok) {
      toast.error(resultado.erro);
      return;
    }
    onSubmit(resultado.payload);
  };

  const edicao = item !== null;
  const erroVinculos = clientes.isError || entregas.isError;

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {edicao
            ? "Editar Solicitação de Logística Reversa"
            : "Nova Solicitação de Logística Reversa"}
        </DialogTitle>
      </DialogHeader>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="lr-motivo">Motivo *</Label>
          <Input
            id="lr-motivo"
            placeholder="Ex.: Produto avariado no transporte"
            value={form.motivo}
            onChange={(e) => setForm((p) => ({ ...p, motivo: e.target.value }))}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="lr-cliente">Cliente</Label>
          <Select value={form.cliente_id} onValueChange={escolherCliente}>
            <SelectTrigger id="lr-cliente">
              <SelectValue
                placeholder={
                  clientes.isLoading
                    ? "Carregando clientes..."
                    : "Selecione o cliente"
                }
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SEM_VINCULO}>Sem cliente</SelectItem>
              {opcoesClientes.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {rotuloCliente(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="lr-entrega">Entrega</Label>
          <Select value={form.entrega_id} onValueChange={escolherEntrega}>
            <SelectTrigger id="lr-entrega">
              <SelectValue
                placeholder={
                  entregas.isLoading
                    ? "Carregando entregas..."
                    : "Selecione a entrega"
                }
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SEM_VINCULO}>Sem entrega</SelectItem>
              {opcoesEntregas.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {rotuloEntrega(e)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {erroVinculos && (
            <p className="text-xs text-destructive" role="alert">
              Não foi possível carregar clientes/entregas para vincular.
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="lr-estorno">Valor de estorno (R$)</Label>
          <Input
            id="lr-estorno"
            inputMode="decimal"
            placeholder="Opcional. Ex.: 150,00"
            value={form.valor_estorno}
            onChange={(e) =>
              setForm((p) => ({ ...p, valor_estorno: e.target.value }))
            }
            disabled={!podeInformarEstorno}
          />
          {!podeInformarEstorno && (
            <p className="text-xs text-muted-foreground">
              O valor é informado por um administrador na aprovação.
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="lr-descricao">Descrição detalhada</Label>
          <Textarea
            id="lr-descricao"
            placeholder="Detalhes da ocorrência..."
            value={form.descricao_detalhada}
            onChange={(e) =>
              setForm((p) => ({ ...p, descricao_detalhada: e.target.value }))
            }
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="lr-rastreio">Código de rastreio reverso</Label>
          <Input
            id="lr-rastreio"
            placeholder="Opcional"
            value={form.codigo_rastreio_reverso}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                codigo_rastreio_reverso: e.target.value,
              }))
            }
          />
        </div>
        <div className="space-y-2">
          <span id="logistica-reversa-prioridade" className="text-sm font-medium leading-none">Prioridade</span>
          <div className="flex gap-2" role="group" aria-labelledby="logistica-reversa-prioridade">
            {(["alta", "media", "baixa"] as const).map((p) => (
              <Button
                key={p}
                type="button"
                size="sm"
                variant={form.prioridade === p ? "default" : "outline"}
                onClick={() => setForm((prev) => ({ ...prev, prioridade: p }))}
              >
                {{ alta: "Alta", media: "Média", baixa: "Baixa" }[p]}
              </Button>
            ))}
          </div>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button onClick={handleSubmit} disabled={isSaving}>
          {edicao ? "Salvar alterações" : "Criar Solicitação"}
        </Button>
      </DialogFooter>
    </>
  );
}
