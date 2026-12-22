import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { FormState } from "./TransportadorasForm.schema";

type Props = {
  form: FormState;
  setForm: (valor: FormState) => void;
};

/**
 * RB-092: a homologacao da transportadora e feita no Singu V2 (checklist e
 * avaliador da Logistica) e chega ao Loggi pela sincronizacao. Aqui a chave so
 * desliga (suspende); ligar e recusado pelo banco
 * (`fn_guarda_homologacao_transportadora`).
 */
export function HomologacaoField({ form, setForm }: Props) {
  return (
    <>
      <div className="flex items-center gap-2">
        <Switch
          id="transportadora-homologacao"
          checked={form.homologada}
          disabled={!form.homologada}
          onCheckedChange={(v) => setForm({ ...form, homologada: v })}
        />
        <Label htmlFor="transportadora-homologacao">{form.homologada ? "Homologada" : "A validar"}</Label>
      </div>
      <p className="text-xs text-muted-foreground">
        A homologação é feita no Singu, com checklist e avaliador da Logística.
        Aqui só dá para suspender; não homologada não entra na cotação nem
        recebe coleta.
      </p>
    </>
  );
}
