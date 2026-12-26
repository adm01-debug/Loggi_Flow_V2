import type { Dispatch, FormEvent, SetStateAction } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ScheduledReportFormData } from "@/hooks/analytics/useScheduledReports";
import { DAYS_OF_WEEK, FREQUENCIES, REPORT_TYPES } from "./reportOptions";

interface ScheduledReportFormProps {
  formData: ScheduledReportFormData;
  setFormData: Dispatch<SetStateAction<ScheduledReportFormData>>;
  /** Muda só o rótulo do botão de envio; quem grava é o `onSubmit` do pai. */
  isEdit: boolean;
  salvando: boolean;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
}

/**
 * Corpo do diálogo de agendamento, extraído de `ScheduledReportsManager` para
 * manter o arquivo dentro do limite de 400 linhas do lint (orçamento de
 * avisos é zero). Só desenha e edita o `formData`: criar e atualizar seguem no
 * componente pai.
 */
export function ScheduledReportForm({
  formData,
  setFormData,
  isEdit,
  salvando,
  onSubmit,
  onCancel,
}: ScheduledReportFormProps) {
  const addRecipient = () => {
    setFormData((prev) => ({ ...prev, recipients: [...prev.recipients, ""] }));
  };

  const updateRecipient = (index: number, value: string) => {
    setFormData((prev) => ({
      ...prev,
      recipients: prev.recipients.map((r, i) => (i === index ? value : r)),
    }));
  };

  const removeRecipient = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      recipients: prev.recipients.filter((_, i) => i !== index),
    }));
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="scheduled-report-form-nome-do-relatorio">
          Nome do Relatório
        </Label>
        <Input
          id="scheduled-report-form-nome-do-relatorio"
          value={formData.name}
          onChange={(e) =>
            setFormData((prev) => ({ ...prev, name: e.target.value }))
          }
          placeholder="Ex: Resumo semanal de entregas"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="scheduled-report-form-tipo-de-relatorio">
            Tipo de Relatório
          </Label>
          <Select
            value={formData.report_type}
            onValueChange={(v) =>
              setFormData((prev) => ({ ...prev, report_type: v }))
            }
          >
            <SelectTrigger id="scheduled-report-form-tipo-de-relatorio">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REPORT_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="scheduled-report-form-frequencia">Frequência</Label>
          <Select
            value={formData.frequency}
            onValueChange={(v) =>
              setFormData((prev) => ({
                ...prev,
                frequency: v as "daily" | "weekly" | "monthly",
              }))
            }
          >
            <SelectTrigger id="scheduled-report-form-frequencia">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FREQUENCIES.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {formData.frequency === "weekly" && (
        <div className="space-y-2">
          <Label htmlFor="scheduled-report-form-dia-da-semana">
            Dia da Semana
          </Label>
          <Select
            value={String(formData.day_of_week)}
            onValueChange={(v) =>
              setFormData((prev) => ({
                ...prev,
                day_of_week: parseInt(v),
              }))
            }
          >
            <SelectTrigger id="scheduled-report-form-dia-da-semana">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DAYS_OF_WEEK.map((d) => (
                <SelectItem key={d.value} value={String(d.value)}>
                  {d.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {formData.frequency === "monthly" && (
        <div className="space-y-2">
          <Label htmlFor="scheduled-report-form-dia-do-mes">Dia do Mês</Label>
          <Input
            id="scheduled-report-form-dia-do-mes"
            type="number"
            min={1}
            max={28}
            value={formData.day_of_month || 1}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                day_of_month: parseInt(e.target.value),
              }))
            }
          />
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="scheduled-report-form-horario">Horário</Label>
        <Input
          id="scheduled-report-form-horario"
          type="time"
          value={formData.time_of_day}
          onChange={(e) =>
            setFormData((prev) => ({
              ...prev,
              time_of_day: e.target.value,
            }))
          }
        />
      </div>

      <div className="space-y-2">
        <span
          id="scheduled-report-form-destinatarios"
          className="text-sm font-medium leading-none"
        >
          Destinatários
        </span>
        {formData.recipients.map((email, i) => (
          <div
            key={i}
            className="flex gap-2"
            role="group"
            aria-labelledby="scheduled-report-form-destinatarios"
          >
            <Input
              type="email"
              aria-label={`Destinatário ${i + 1}`}
              value={email}
              onChange={(e) => updateRecipient(i, e.target.value)}
              placeholder="email@exemplo.com"
            />
            {formData.recipients.length > 1 && (
              <Button
                aria-label="Remover destinatario"
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => removeRecipient(i)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addRecipient}
          className="mt-2"
        >
          <Plus className="h-4 w-4 mr-1" /> Adicionar
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Switch
          id="scheduled-report-form-ativo"
          checked={formData.is_active}
          onCheckedChange={(checked) =>
            setFormData((prev) => ({ ...prev, is_active: checked }))
          }
        />
        <Label htmlFor="scheduled-report-form-ativo">Ativo</Label>
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={salvando}>
          {isEdit ? "Salvar Alterações" : "Criar Agendamento"}
        </Button>
      </div>
    </form>
  );
}
