import { useMemo, useState } from "react";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FormularioAlertaCusto,
  type TransportadoraOpcao,
} from "@/components/alertas/FormularioAlertaCusto";
import type { AlertaCusto } from "@/hooks/logistics/useCostAlerts";
import { useEditarAlertaCusto } from "@/hooks/logistics/useEditarAlertaCusto";
import { alertaParaForm } from "@/lib/alertaCustoValidacao";

interface Props {
  alerta: AlertaCusto | null;
  transportadoras?: TransportadoraOpcao[];
  onOpenChange: (open: boolean) => void;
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
  const inicial = useMemo(() => alertaParaForm(alerta), [alerta]);

  // A transportadora atual pode ter deixado de ser homologada e sumido da lista.
  const opcoes =
    alerta.transportadora &&
    !transportadoras.some((t) => t.id === alerta.transportadora?.id)
      ? [...transportadoras, alerta.transportadora]
      : transportadoras;

  return (
    <FormularioAlertaCusto
      inicial={inicial}
      transportadoras={opcoes}
      salvando={editar.isPending}
      rotuloSalvar="Salvar"
      comLimitePorEntrega
      onSalvar={(dados) =>
        editar.mutate({ id: alerta.id, ...dados }, { onSuccess: onFechar })
      }
      onFechar={onFechar}
      onDirtyChange={onDirtyChange}
    />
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
