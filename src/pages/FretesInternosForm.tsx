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
          <Label>Origem *</Label>
          <Input
            value={form.origem}
            onChange={(e) => setForm({ ...form, origem: e.target.value })}
            placeholder="Ex: Armazém A"
          />
        </div>
        <div className="grid gap-2">
          <Label>Destino *</Label>
          <Input
            value={form.destino}
            onChange={(e) => setForm({ ...form, destino: e.target.value })}
            placeholder="Ex: Loja Centro"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label>Motorista</Label>
          <Input
            value={form.motorista}
            onChange={(e) => setForm({ ...form, motorista: e.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label>Previsão</Label>
          <Input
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
          <Label>Qtd. Itens</Label>
          <Input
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
          <Label>XP Reward</Label>
          <Input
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
        <Label>Observações</Label>
        <Textarea
          value={form.observacoes}
          onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
        />
      </div>
    </div>
  );
}
