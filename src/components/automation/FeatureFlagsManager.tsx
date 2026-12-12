import { useState } from "react";
import { AlertTriangle, Flag, Loader2, RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  type FeatureFlag,
  FLAG_COLETA_POS_FATURAMENTO,
  useFeatureFlagsAdmin,
} from "@/hooks/security/useFeatureFlags";

/**
 * Modo de aprovação da coleta pós-faturamento (etapa 077): `confirmar` (padrão)
 * mostra o botão e espera o operador; `automatica` cria a coleta da cotação
 * vinculada sem clique.
 */
function AprovacaoColetaField({
  flag,
  onSave,
  isSaving,
}: {
  flag: FeatureFlag;
  onSave: (value: string) => void;
  isSaving: boolean;
}) {
  const stored = String(
    (flag.metadata as { modo_coleta?: string } | null)?.modo_coleta ?? "",
  );
  const atual = stored.trim().toLowerCase() === "automatica"
    ? "automatica"
    : "confirmar";
  const [value, setValue] = useState(atual);
  const isDirty = value !== atual;

  return (
    <div className="flex flex-wrap items-center gap-2 pt-3">
      <span className="text-xs text-muted-foreground">
        Aprovação da coleta pós-faturamento
      </span>
      <Select value={value} onValueChange={setValue}>
        <SelectTrigger className="h-8 w-44" aria-label="Modo de aprovação da coleta">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="confirmar">Confirmar com o operador</SelectItem>
          <SelectItem value="automatica">Agendar sem clique</SelectItem>
        </SelectContent>
      </Select>
      <Button
        size="sm"
        variant="outline"
        disabled={!isDirty || isSaving}
        onClick={() => onSave(value)}
      >
        {isSaving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Save className="h-3.5 w-3.5" />
        )}
        <span className="ml-1">Salvar</span>
      </Button>
      {stored === "" && (
        <span className="text-xs text-warning">
          Sem valor salvo — o padrão é confirmar com o operador.
        </span>
      )}
    </div>
  );
}

/** Flags que são parâmetro numérico, não interruptor: campo do metadata que vale. */
const NUMERIC_FIELD_BY_KEY: Record<
  string,
  { field: string; label: string; unit: string; fallbackHint: string }
> = {
  db_regression_threshold_pct: {
    field: "threshold_pct",
    label: "Alertar a partir de",
    unit: "% de regressão",
    fallbackHint: "Sem valor salvo — o padrão do código (100%) está em uso.",
  },
};

function NumericFlagField({
  flag,
  config,
  onSave,
  isSaving,
}: {
  flag: FeatureFlag;
  config: { field: string; label: string; unit: string; fallbackHint: string };
  onSave: (value: number) => void;
  isSaving: boolean;
}) {
  const stored = flag.metadata?.[config.field];
  const storedValue = typeof stored === "number" ? String(stored) : "";
  const [value, setValue] = useState(storedValue);

  const parsed = Number(value);
  const isValid = value !== "" && Number.isFinite(parsed) && parsed > 0;
  const isDirty = value !== storedValue;

  return (
    <div className="flex flex-wrap items-center gap-2 pt-3">
      <span className="text-xs text-muted-foreground">{config.label}</span>
      <Input
        type="number"
        min={1}
        step="any"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="h-8 w-24"
        aria-label={`${config.label} (${config.unit})`}
      />
      <span className="text-xs text-muted-foreground">{config.unit}</span>
      <Button
        size="sm"
        variant="outline"
        disabled={!isValid || !isDirty || isSaving}
        onClick={() => onSave(parsed)}
      >
        {isSaving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Save className="h-3.5 w-3.5" />
        )}
        <span className="ml-1">Salvar</span>
      </Button>
      {storedValue === "" && (
        <span className="text-xs text-warning">{config.fallbackHint}</span>
      )}
      {value !== "" && !isValid && (
        <span className="text-xs text-destructive">
          Informe um número maior que zero.
        </span>
      )}
    </div>
  );
}

/**
 * Administração das feature flags (`public.feature_flags`). Até aqui a tabela era
 * semeada por migration e lida só por edge function: nenhuma tela permitia ligar,
 * desligar ou parametrizar uma flag sem novo deploy, que é o que o ADR 0005 promete.
 * RLS da tabela: qualquer autenticado lê, só admin escreve — por isso a tela não
 * aparece para quem não é admin.
 */
export function FeatureFlagsManager() {
  const { isAdmin } = useAuth();
  const {
    flags,
    isLoading,
    error,
    refetch,
    toggleFlag,
    setMetadataNumber,
    setMetadataString,
  } = useFeatureFlagsAdmin();

  if (!isAdmin) return null;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Flag className="h-5 w-5 text-primary" />
          Feature flags
        </h2>
        <p className="text-sm text-muted-foreground">
          Liga, desliga e parametriza funcionalidades sem precisar de novo
          deploy.
        </p>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando flags...
        </div>
      )}

      {!isLoading && error && (
        <Card className="border-destructive/40">
          <CardContent className="py-6 space-y-3 text-center">
            <AlertTriangle className="h-5 w-5 text-destructive mx-auto" />
            <p className="text-sm text-muted-foreground">
              Não foi possível carregar as flags: {error.message}
            </p>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              <RotateCcw className="h-3.5 w-3.5 mr-1" />
              Tentar de novo
            </Button>
          </CardContent>
        </Card>
      )}

      {!isLoading && !error && flags.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Nenhuma feature flag cadastrada.
          </CardContent>
        </Card>
      )}

      {!isLoading && !error && flags.length > 0 && (
        <div className="space-y-3">
          {flags.map((flag) => {
            const numeric = NUMERIC_FIELD_BY_KEY[flag.key];
            const isTogglePending =
              toggleFlag.isPending && toggleFlag.variables?.id === flag.id;
            const isMetadataPending =
              setMetadataNumber.isPending &&
              setMetadataNumber.variables?.id === flag.id;

            return (
              <Card key={flag.id}>
                <CardContent className="py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <code className="text-sm font-semibold">
                          {flag.key}
                        </code>
                        <Badge
                          variant={flag.is_enabled ? "default" : "secondary"}
                        >
                          {flag.is_enabled ? "Ativa" : "Inativa"}
                        </Badge>
                        {numeric && <Badge variant="outline">parâmetro</Badge>}
                      </div>
                      {flag.description && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {flag.description}
                        </p>
                      )}
                    </div>
                    <Switch
                      checked={flag.is_enabled}
                      disabled={isTogglePending}
                      onCheckedChange={(checked) =>
                        toggleFlag.mutate({ id: flag.id, isEnabled: checked })
                      }
                      aria-label={`Ativar ${flag.key}`}
                    />
                  </div>

                  {flag.key === FLAG_COLETA_POS_FATURAMENTO && (
                    <AprovacaoColetaField
                      key={`${flag.id}:${String(
                        (flag.metadata as { modo_coleta?: string } | null)
                          ?.modo_coleta ?? "",
                      )}`}
                      flag={flag}
                      isSaving={
                        setMetadataString.isPending &&
                        setMetadataString.variables?.id === flag.id
                      }
                      onSave={(value) =>
                        setMetadataString.mutate({
                          id: flag.id,
                          metadata: flag.metadata,
                          field: "modo_coleta",
                          value,
                        })
                      }
                    />
                  )}

                  {numeric && (
                    <NumericFlagField
                      // Remonta (e reseta o input) quando o valor salvo muda:
                      // dispensa efeito de sincronizacao state<-props.
                      key={`${flag.id}:${String(flag.metadata?.[numeric.field] ?? "")}`}
                      flag={flag}
                      config={numeric}
                      isSaving={isMetadataPending}
                      onSave={(value) =>
                        setMetadataNumber.mutate({
                          id: flag.id,
                          metadata: flag.metadata,
                          field: numeric.field,
                          value,
                        })
                      }
                    />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
