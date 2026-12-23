import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  montarOcorrenciaDeColeta,
  precisaReporColeta,
} from "@/lib/rodonaves/coletaFrustrada";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pickupIdInicial?: string | null;
  reporColetaFrustrada?: boolean;
  onRegistrar: (corpo: Record<string, unknown>) => void;
}

/** Etapa 082: coleta que não aconteceu — motivo de baixa e finalização. */
export function RTEPickupOcorrenciaDialog({
  open,
  onOpenChange,
  pickupIdInicial,
  reporColetaFrustrada = false,
  onRegistrar,
}: Props) {
  const [ocorrencia, setOcorrencia] = useState({
    pickupId: pickupIdInicial ?? "",
    writeoffId: "",
    writeoffObservation: "",
    finalizingOccurrence: true,
  });

  const handleRegistrar = () => {
    const corpo = montarOcorrenciaDeColeta(ocorrencia);
    if (!corpo) {
      toast.error(
        ocorrencia.writeoffId.trim() === ""
          ? "Escolha o motivo da baixa"
          : "Informe a coleta da RTE (id da coleta)",
      );
      return;
    }
    onRegistrar(corpo as unknown as Record<string, unknown>);
    if (precisaReporColeta(ocorrencia, { reporColetaFrustrada })) {
      toast.success(
        "Ocorrência registrada: a coleta será reposta na próxima data disponível",
      );
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Ocorrência da coleta</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1">
            <Label htmlFor="rte-coleta-ocorrencia-coleta-na-rte-id">Coleta na RTE (id)</Label>
            <Input id="rte-coleta-ocorrencia-coleta-na-rte-id"
              value={ocorrencia.pickupId}
              onChange={(e) =>
                setOcorrencia({ ...ocorrencia, pickupId: e.target.value })
              }
              placeholder="Id da coleta na RTE"
              type="number"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rte-coleta-ocorrencia-motivo-da-baixa-codigo-da-rte">Motivo da baixa (código da RTE) *</Label>
            <Input id="rte-coleta-ocorrencia-motivo-da-baixa-codigo-da-rte"
              value={ocorrencia.writeoffId}
              onChange={(e) =>
                setOcorrencia({ ...ocorrencia, writeoffId: e.target.value })
              }
              placeholder="Ex: 1"
              type="number"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rte-coleta-ocorrencia-observacao">Observação</Label>
            <Input id="rte-coleta-ocorrencia-observacao"
              value={ocorrencia.writeoffObservation}
              onChange={(e) =>
                setOcorrencia({
                  ...ocorrencia,
                  writeoffObservation: e.target.value,
                })
              }
              placeholder="O que aconteceu no portão"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={ocorrencia.finalizingOccurrence}
              onChange={(e) =>
                setOcorrencia({
                  ...ocorrencia,
                  finalizingOccurrence: e.target.checked,
                })
              }
            />
            Finalizar a coleta (desmarque para só reagendar)
          </label>
          {precisaReporColeta(ocorrencia, { reporColetaFrustrada }) && (
            <p className="text-xs text-muted-foreground">
              Ao finalizar, uma nova coleta será solicitada na próxima data
              disponível.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={handleRegistrar}>
            Registrar ocorrência
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
