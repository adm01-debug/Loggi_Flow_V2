import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { AlertaCusto } from "@/hooks/logistics/useCostAlerts";
import { useEditarAlertaCusto } from "@/hooks/logistics/useEditarAlertaCusto";
import {
  ESTADOS_ALERTA_CUSTO,
  alertaParaForm,
  validarAlertaCusto,
  type AlertaCustoFormValues,
  type ErrosAlertaCusto,
  type TipoAlertaCusto,
} from "@/lib/alertaCustoValidacao";

interface TransportadoraOpcao {
  id: string;
  nome_fantasia: string | null;
}

interface Props {
  alerta: AlertaCusto | null;
  transportadoras?: TransportadoraOpcao[];
  onOpenChange: (open: boolean) => void;
}

const ROTULO_TIPO: Record<TipoAlertaCusto, string> = {
  global: "Global (todas as entregas)",
  transportadora: "Por transportadora",
  rota: "Por estado de destino",
};

function MensagemErro({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {texto}
    </p>
  );
}

function FormularioEdicao({
  alerta,
  transportadoras,
  onFechar,
  onDirtyChange,
}: {
  alerta: AlertaCusto;
  transportadoras: TransportadoraOpcao[];
  onFechar: () => void;
  onDirtyChange: (sujo: boolean) => void;
}) {
  const editar = useEditarAlertaCusto();
  const inicial = useMemo<AlertaCustoFormValues>(
    () => alertaParaForm(alerta),
    [alerta],
  );
  const [form, setForm] = useState<AlertaCustoFormValues>(inicial);
  const sujo = JSON.stringify(form) !== JSON.stringify(inicial);
  useEffect(() => onDirtyChange(sujo), [sujo, onDirtyChange]);
  const [erros, setErros] = useState<ErrosAlertaCusto>({});

  const atualizar = <K extends keyof AlertaCustoFormValues>(
    campo: K,
    valor: AlertaCustoFormValues[K],
  ) => setForm((atual) => ({ ...atual, [campo]: valor }));

  // A transportadora atual pode ter deixado de ser homologada e sumido da lista.
  const opcoes =
    alerta.transportadora &&
    !transportadoras.some((t) => t.id === alerta.transportadora?.id)
      ? [...transportadoras, alerta.transportadora]
      : transportadoras;

  const salvar = (e: React.FormEvent) => {
    e.preventDefault();
    const resultado = validarAlertaCusto(form);
    if (!resultado.ok) {
      setErros(resultado.erros);
      return;
    }
    setErros({});
    editar.mutate(
      { id: alerta.id, ...resultado.payload },
      { onSuccess: onFechar },
    );
  };

  return (
    <form onSubmit={salvar} noValidate>
      <div className="grid gap-4 py-4">
        <div className="grid gap-2">
          <Label htmlFor="alerta-tipo">Tipo</Label>
          <Select
            value={form.tipo}
            onValueChange={(v) => atualizar("tipo", v as TipoAlertaCusto)}
          >
            <SelectTrigger id="alerta-tipo">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(ROTULO_TIPO) as TipoAlertaCusto[]).map((t) => (
                <SelectItem key={t} value={t}>
                  {ROTULO_TIPO[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {form.tipo === "transportadora" && (
          <div className="grid gap-2">
            <Label htmlFor="alerta-transportadora">Transportadora</Label>
            <Select
              value={form.transportadora_id}
              onValueChange={(v) => atualizar("transportadora_id", v)}
            >
              <SelectTrigger id="alerta-transportadora">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {opcoes.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.nome_fantasia ?? t.id}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <MensagemErro texto={erros.transportadora_id} />
          </div>
        )}

        {form.tipo === "rota" && (
          <div className="grid gap-2">
            <Label htmlFor="alerta-estado">Estado de destino</Label>
            <Select
              value={form.estado_destino}
              onValueChange={(v) => atualizar("estado_destino", v)}
            >
              <SelectTrigger id="alerta-estado">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {ESTADOS_ALERTA_CUSTO.map((uf) => (
                  <SelectItem key={uf} value={uf}>
                    {uf}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <MensagemErro texto={erros.estado_destino} />
          </div>
        )}

        <div className="grid gap-2">
          <Label htmlFor="alerta-limite-mensal">Limite mensal (R$)</Label>
          <Input
            id="alerta-limite-mensal"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={form.limite_mensal}
            onChange={(e) => atualizar("limite_mensal", e.target.value)}
          />
          <MensagemErro texto={erros.limite_mensal} />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="alerta-limite-entrega">
            Limite por entrega (R$, opcional)
          </Label>
          <Input
            id="alerta-limite-entrega"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={form.limite_por_entrega}
            onChange={(e) => atualizar("limite_por_entrega", e.target.value)}
          />
          <MensagemErro texto={erros.limite_por_entrega} />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="alerta-percentual">Avisar a partir de (%)</Label>
          <Input
            id="alerta-percentual"
            type="number"
            inputMode="numeric"
            step="1"
            min="1"
            max="100"
            value={form.notificar_percentual}
            onChange={(e) => atualizar("notificar_percentual", e.target.value)}
          />
          <MensagemErro texto={erros.notificar_percentual} />
        </div>

        <div className="flex items-center gap-2">
          <Switch
            id="alerta-ativo"
            checked={form.ativo}
            onCheckedChange={(v) => atualizar("ativo", v)}
          />
          <Label htmlFor="alerta-ativo">Alerta ativo</Label>
        </div>
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onFechar}
          disabled={editar.isPending}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={editar.isPending}>
          {editar.isPending && (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          )}
          Salvar
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EditarAlertaCustoDialog({
  alerta,
  transportadoras = [],
  onOpenChange,
}: Props) {
  const [sujo, setSujo] = useState(false);
  const { confirm } = useConfirm();
  const guard = useDirtyDialogGuard({
    isDirty: sujo,
    confirm,
    onConfirmClose: () => {
      setSujo(false);
      onOpenChange(false);
    },
  });
  return (
    <Dialog open={alerta !== null} onOpenChange={onOpenChange}>
      <DialogContent {...guard}>
        <DialogHeader>
          <DialogTitle>Editar alerta de custo</DialogTitle>
          <DialogDescription>
            Altere o limite, o escopo ou o percentual de aviso deste alerta.
          </DialogDescription>
        </DialogHeader>
        {alerta && (
          <FormularioEdicao
            key={alerta.id}
            alerta={alerta}
            transportadoras={transportadoras}
            onDirtyChange={setSujo}
            onFechar={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
