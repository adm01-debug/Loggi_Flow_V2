import { useState } from "react";
import {
  ClipboardList,
  Plus,
  Trash2,
  Clock,
  Mail,
  Calendar,
  Play,
  Pencil,
  AlertTriangle,
} from "lucide-react";
import { useAuth } from "@/hooks/auth/useAuth";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  useScheduledReports,
  ScheduledReport,
  ScheduledReportFormData,
} from "@/hooks/analytics/useScheduledReports";
import { toast } from "sonner";
import { descreverExecucao } from "@/lib/execucaoRelatorioAgendado";
import { getFrequencyLabel, getReportIcon } from "./reportOptions";
import { ScheduledReportForm } from "./ScheduledReportForm";

const formVazio = (): ScheduledReportFormData => ({
  name: "",
  report_type: "entregas",
  frequency: "weekly",
  day_of_week: 1,
  time_of_day: "08:00",
  recipients: [""],
  is_active: true,
});

const formDeReport = (report: ScheduledReport): ScheduledReportFormData => ({
  name: report.name,
  report_type: report.report_type,
  frequency: report.frequency,
  day_of_week: report.day_of_week ?? 1,
  day_of_month: report.day_of_month,
  // `time` do banco vem como HH:MM:SS; <input type="time"> espera HH:MM.
  time_of_day: report.time_of_day.slice(0, 5),
  recipients: report.recipients.length > 0 ? report.recipients : [""],
  is_active: report.is_active,
});

export function ScheduledReportsManager() {
  const { confirm, confirmDelete } = useConfirm();
  const { user } = useAuth();
  const {
    reports,
    isLoading,
    createReport,
    updateReport,
    deleteReport,
    generateReport,
  } = useScheduledReports();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<ScheduledReportFormData>(formVazio());
  const [inicial, setInicial] = useState<ScheduledReportFormData>(formVazio());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validRecipients = formData.recipients.filter((r) => r.trim());
    if (validRecipients.length === 0) {
      toast.error("Adicione pelo menos um destinatário");
      return;
    }
    try {
      if (editingId) {
        await updateReport.mutateAsync({
          ...formData,
          recipients: validRecipients,
          id: editingId,
        });
      } else {
        await createReport.mutateAsync({
          ...formData,
          recipients: validRecipients,
        });
      }
    } catch {
      // O onError do hook ja mostra o toast; o dialogo fica aberto para corrigir.
      return;
    }
    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData(formVazio());
    setInicial(formVazio());
    setEditingId(null);
  };
  const sujo = JSON.stringify(formData) !== JSON.stringify(inicial);
  const guard = useDirtyDialogGuard({
    isDirty: isDialogOpen && sujo,
    confirm,
    onConfirmClose: () => {
      setIsDialogOpen(false);
      resetForm();
    },
  });

  const openCreate = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  /**
   * Etapa 172: o resumo da expedicao e o unico relatorio que a operacao quer
   * todos os dias na mesma hora. Sem o preset, alguem precisaria saber que
   * `expedicao_diaria` existe e digitar tipo, frequencia e horario na mao.
   */
  const openResumoExpedicao = () => {
    const preset: ScheduledReportFormData = {
      name: "Resumo diário da expedição",
      report_type: "expedicao_diaria",
      frequency: "daily",
      time_of_day: "08:00",
      recipients: [user?.email ?? ""],
      is_active: true,
    };
    setEditingId(null);
    setFormData(preset);
    setInicial(preset);
    setIsDialogOpen(true);
  };

  const openEdit = (report: ScheduledReport) => {
    setEditingId(report.id);
    const dados = formDeReport(report);
    setFormData(dados);
    setInicial(dados);
    setIsDialogOpen(true);
  };

  const toggleAtivo = (report: ScheduledReport) => {
    updateReport.mutate({
      id: report.id,
      name: report.name,
      report_type: report.report_type,
      frequency: report.frequency,
      day_of_week: report.day_of_week,
      day_of_month: report.day_of_month,
      time_of_day: report.time_of_day,
      recipients: report.recipients,
      is_active: !report.is_active,
    });
  };

  const handleGenerateNow = async (reportType: string) => {
    toast.loading("Gerando relatório...");
    try {
      await generateReport.mutateAsync({ report_type: reportType });
      toast.dismiss();
      toast.success("Relatório gerado com sucesso!");
    } catch {
      toast.dismiss();
      toast.error("Erro ao gerar relatório");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Relatórios Agendados</h2>
          <p className="text-sm text-muted-foreground">
            Configure relatórios automáticos por email
          </p>
        </div>
        <Dialog
          open={isDialogOpen}
          onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) resetForm();
          }}
        >
          <div className="flex gap-2">
            <Button variant="outline" className="gap-2" onClick={openResumoExpedicao}>
              <ClipboardList className="h-4 w-4" />
              Resumo da expedição
            </Button>
            <DialogTrigger asChild>
              <Button className="gap-2" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Novo Agendamento
              </Button>
            </DialogTrigger>
          </div>
          <DialogContent {...guard} className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingId ? "Editar Agendamento" : "Agendar Relatório"}
              </DialogTitle>
            </DialogHeader>
            <ScheduledReportForm
              formData={formData}
              setFormData={setFormData}
              isEdit={!!editingId}
              salvando={createReport.isPending || updateReport.isPending}
              onSubmit={handleSubmit}
              onCancel={() => setIsDialogOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>

      {(() => {
        if (isLoading)
          return (
            <div className="grid gap-4 md:grid-cols-2">
              {[1, 2].map((i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-6">
                    <div className="h-6 bg-muted rounded w-1/2 mb-4" />
                    <div className="h-4 bg-muted rounded w-3/4" />
                  </CardContent>
                </Card>
              ))}
            </div>
          );
        if (reports.length === 0)
          return (
            <Card>
              <CardContent className="p-8 text-center">
                <Mail className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                <h3 className="text-lg font-medium mb-1">
                  Nenhum relatório agendado
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Crie agendamentos para receber relatórios automáticos por
                  email
                </p>
                <Button onClick={openCreate} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Criar Primeiro Agendamento
                </Button>
              </CardContent>
            </Card>
          );
        return (
          <div className="grid gap-4 md:grid-cols-2">
            {reports.map((report) => {
              const Icon = getReportIcon(report.report_type);
              const execucao = descreverExecucao(report);
              return (
                <Card key={report.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className="h-5 w-5 text-primary" />
                        <CardTitle className="text-base">
                          {report.name}
                        </CardTitle>
                      </div>
                      <Badge
                        variant={report.is_active ? "default" : "secondary"}
                      >
                        {report.is_active ? "Ativo" : "Inativo"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        <span>{getFrequencyLabel(report.frequency)}</span>
                        <Clock className="h-4 w-4 ml-2" />
                        <span>{report.time_of_day}</span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Mail className="h-4 w-4" />
                        <span>{report.recipients.join(", ")}</span>
                      </div>
                      <div className="text-muted-foreground">
                        <span>Último envio: </span>
                        <span className="text-foreground">
                          {execucao.ultimoEnvio}
                        </span>
                      </div>
                      <div className="text-muted-foreground">
                        <span>Próximo envio: </span>
                        <span className="text-foreground">
                          {report.is_active ? execucao.proximoEnvio : "Pausado"}
                        </span>
                      </div>
                      {execucao.atrasado && (
                        <div
                          role="alert"
                          className="flex items-center gap-2 text-destructive"
                        >
                          <AlertTriangle className="h-4 w-4" />
                          <span>
                            Envio atrasado há {execucao.minutosAtraso} min
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2 mt-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleGenerateNow(report.report_type)}
                        disabled={generateReport.isPending}
                      >
                        <Play className="h-4 w-4 mr-1" />
                        Gerar Agora
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(report)}
                      >
                        <Pencil className="h-4 w-4 mr-1" />
                        Editar
                      </Button>
                      <Button disabled={deleteReport.isPending}
                        
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          confirmDelete(report.name ?? "este relatório", () =>
                            deleteReport.mutate(report.id),
                          )
                        }
                        aria-label="Excluir agendamento"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <div className="ml-auto flex items-center">
                        <Switch
                          checked={report.is_active}
                          disabled={updateReport.isPending}
                          onCheckedChange={() => toggleAtivo(report)}
                          aria-label={
                            report.is_active
                              ? "Pausar agendamento"
                              : "Ativar agendamento"
                          }
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        );
      })()}
    </div>
  );
}
