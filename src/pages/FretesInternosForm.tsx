import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "./FretesInternosForm.schema";

type FormFieldsProps = {
  form: FormState;
  setForm: (valor: FormState | ((anterior: FormState) => FormState)) => void;
};

export function FormFields({ form, setForm }: FormFieldsProps) {
  return (
    <div className="grid gap-4 py-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="fretes-internos-form-origem">Origem *</Label>
          <Input id="fretes-internos-form-origem"
            value={form.origem}
            onChange={(e) => setForm({ ...form, origem: e.target.value })}
            placeholder="Ex: Armazém A"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="fretes-internos-form-destino">Destino *</Label>
          <Input id="fretes-internos-form-destino"
            value={form.destino}
            onChange={(e) => setForm({ ...form, destino: e.target.value })}
            placeholder="Ex: Loja Centro"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="fretes-internos-form-motorista">Motorista</Label>
          <Input id="fretes-internos-form-motorista"
            value={form.motorista}
            onChange={(e) => setForm({ ...form, motorista: e.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="fretes-internos-form-previsao">Previsão</Label>
          <Input id="fretes-internos-form-previsao"
            type="datetime-local"
            value={form.previsao_entrega}
            onChange={(e) =>
              setForm({ ...form, previsao_entrega: e.target.value })
            }
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="fretes-internos-form-qtd-itens">Qtd. Itens</Label>
          <Input id="fretes-internos-form-qtd-itens"
            type="number"
            min="1"
            value={form.quantidade_itens}
            onChange={(e) =>
              setForm({
                ...form,
                quantidade_itens: parseInt(e.target.value) || 1,
              })
            }
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="fretes-internos-form-xp-reward">XP Reward</Label>
          <Input id="fretes-internos-form-xp-reward"
            type="number"
            min="0"
            value={form.xp_reward}
            onChange={(e) =>
              setForm({ ...form, xp_reward: parseInt(e.target.value) || 0 })
            }
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="fretes-internos-form-observacoes">Observações</Label>
        <Textarea id="fretes-internos-form-observacoes"
          value={form.observacoes}
          onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
        />
      </div>
    </div>
  );
}
