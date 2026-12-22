import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  ROTULO_TIPO_REGRA,
  validarRegraGeo,
  type GeoBlockingRule,
  type GeoBlockingRuleInput,
  type GeoRuleType,
} from "@/hooks/security/useGeoBlockingRules";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";

const VAZIO: GeoBlockingRuleInput = {
  country_code: "",
  country_name: "",
  rule_type: "block",
  description: "",
  is_active: true,
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Regra em edição; null = criação. */
  rule: GeoBlockingRule | null;
  saving: boolean;
  onSubmit: (input: GeoBlockingRuleInput) => void;
}

function formInicial(rule: GeoBlockingRule | null): GeoBlockingRuleInput {
  if (!rule) return VAZIO;
  return {
    country_code: rule.country_code,
    country_name: rule.country_name,
    rule_type: rule.rule_type === "allow" ? "allow" : "block",
    description: rule.description ?? "",
    is_active: rule.is_active,
  };
}

/** Montado só com o diálogo aberto (Radix desmonta o conteúdo): o estado nasce da regra. */
function RuleForm({ rule, saving, onCancel, onSubmit, onDirtyChange }: Omit<Props, "open" | "onOpenChange"> & { onCancel: () => void; onDirtyChange: (sujo: boolean) => void }) {
  const [form, setForm] = useState<GeoBlockingRuleInput>(() => formInicial(rule));
  const [erro, setErro] = useState<string | null>(null);
  const inicial = useMemo(() => formInicial(rule), [rule]);
  useEffect(() => {
    onDirtyChange(JSON.stringify(form) !== JSON.stringify(inicial));
  }, [form, inicial, onDirtyChange]);

  const handleSubmit = () => {
    const msg = validarRegraGeo(form);
    setErro(msg);
    if (!msg) onSubmit(form);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{rule ? "Editar regra avançada" : "Nova regra avançada"}</DialogTitle>
        <DialogDescription>Regra de permissão ou bloqueio por país, com descrição do motivo</DialogDescription>
      </DialogHeader>
      <div className="space-y-4 py-2">
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="geo-rule-code">Código ISO</Label>
            <Input id="geo-rule-code" placeholder="Ex: BR" maxLength={2} value={form.country_code}
              onChange={(e) => setForm({ ...form, country_code: e.target.value.toUpperCase().slice(0, 2) })} />
          </div>
          <div className="col-span-2 space-y-2">
            <Label htmlFor="geo-rule-name">Nome do país</Label>
            <Input id="geo-rule-name" placeholder="Ex: Brasil" maxLength={80} value={form.country_name}
              onChange={(e) => setForm({ ...form, country_name: e.target.value })} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="geo-blocking-rule-dialog-tipo-da-regra">Tipo da regra</Label>
          <Select value={form.rule_type} onValueChange={(v) => setForm({ ...form, rule_type: v as GeoRuleType })}>
            <SelectTrigger id="geo-blocking-rule-dialog-tipo-da-regra"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(ROTULO_TIPO_REGRA) as GeoRuleType[]).map((t) => (
                <SelectItem key={t} value={t}>{ROTULO_TIPO_REGRA[t]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="geo-rule-desc">Descrição (opcional)</Label>
          <Textarea id="geo-rule-desc" rows={3} maxLength={300} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="flex items-center gap-2">
          <Switch id="geo-rule-active" checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
          <Label htmlFor="geo-rule-active">Regra ativa</Label>
        </div>
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button onClick={handleSubmit} disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
      </DialogFooter>
    </>
  );
}

export function GeoBlockingRuleDialog({ open, onOpenChange, rule, saving, onSubmit }: Props) {
  const [sujo, setSujo] = useState(false);
  const { confirm } = useConfirm();
  // Etapa 076: Esc e clique fora so abandonam o formulario depois de confirmar.
  const guard = useDirtyDialogGuard({
    isDirty: sujo,
    confirm,
    onConfirmClose: () => {
      setSujo(false);
      onOpenChange(false);
    },
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(proximo) => {
        if (!proximo) setSujo(false);
        onOpenChange(proximo);
      }}
    >
      <DialogContent {...guard}>
        <RuleForm
          rule={rule}
          saving={saving}
          onSubmit={onSubmit}
          onCancel={() => onOpenChange(false)}
          onDirtyChange={setSujo}
        />
      </DialogContent>
    </Dialog>
  );
}
