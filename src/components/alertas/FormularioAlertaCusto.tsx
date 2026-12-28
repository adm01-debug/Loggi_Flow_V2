import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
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
import {
  ESTADOS_ALERTA_CUSTO,
  ROTULO_TIPO_ALERTA,
  validarAlertaCusto,
  type AlertaCustoEdicao,
  type AlertaCustoFormValues,
  type ErrosAlertaCusto,
  type TipoAlertaCusto,
} from "@/lib/alertaCustoValidacao";

export interface TransportadoraOpcao {
  id: string;
  nome_fantasia: string | null;
}

function MensagemErro({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {texto}
    </p>
  );
}

/** Campos de `alertas_custo`, usados na criação e na edição. */
export function FormularioAlertaCusto({
  inicial,
  transportadoras,
  salvando,
  rotuloSalvar,
  comLimitePorEntrega = false,
  onSalvar,
  onFechar,
  onDirtyChange,
}: {
  inicial: AlertaCustoFormValues;
  transportadoras: TransportadoraOpcao[];
  salvando: boolean;
  rotuloSalvar: string;
  comLimitePorEntrega?: boolean;
  onSalvar: (dados: AlertaCustoEdicao) => void;
  onFechar: () => void;
  onDirtyChange?: (sujo: boolean) => void;
}) {
  const [form, setForm] = useState<AlertaCustoFormValues>(inicial);
  const sujo = JSON.stringify(form) !== JSON.stringify(inicial);
  useEffect(() => onDirtyChange?.(sujo), [sujo, onDirtyChange]);
  const [erros, setErros] = useState<ErrosAlertaCusto>({});

  const atualizar = <K extends keyof AlertaCustoFormValues>(
    campo: K,
    valor: AlertaCustoFormValues[K],
  ) => setForm((atual) => ({ ...atual, [campo]: valor }));

  const salvar = (e: React.FormEvent) => {
    e.preventDefault();
    const resultado = validarAlertaCusto(form);
    if (!resultado.ok) {
      setErros(resultado.erros);
      return;
    }
    setErros({});
    onSalvar(resultado.payload);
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
              {(Object.keys(ROTULO_TIPO_ALERTA) as TipoAlertaCusto[]).map(
                (t) => (
                  <SelectItem key={t} value={t}>
                    {ROTULO_TIPO_ALERTA[t]}
                  </SelectItem>
                ),
              )}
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
                {transportadoras.map((t) => (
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

        {comLimitePorEntrega && (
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
        )}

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
          disabled={salvando}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={salvando}>
          {salvando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {rotuloSalvar}
        </Button>
      </DialogFooter>
    </form>
  );
}
