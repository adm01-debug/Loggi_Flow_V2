import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEncerrarOcorrencia } from "@/hooks/logistics/useTarefaOcorrencia";

interface EncerrarOcorrenciaDialogProps {
  ocorrencia: { id: string; tipo_ocorrencia?: string | null };
  onClose: () => void;
  onEncerrada: (id: string) => void;
}

/**
 * Encerrar exige a solucao: e o que se conta ao cliente depois. O banco tambem
 * recusa sem ela, entao o campo vazio nao chega a sair daqui.
 */
export function EncerrarOcorrenciaDialog({
  ocorrencia,
  onClose,
  onEncerrada,
}: EncerrarOcorrenciaDialogProps) {
  const [solucao, setSolucao] = useState("");
  const [erro, setErro] = useState("");
  const encerrar = useEncerrarOcorrencia({
    onEncerrou: (id) => {
      onEncerrada(id);
      onClose();
    },
  });

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const texto = solucao.trim();
    if (texto.length < 10) {
      setErro("Descreva a solução com pelo menos 10 letras.");
      return;
    }
    setErro("");
    encerrar.mutate({ id: ocorrencia.id, solucao: texto });
  };

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent className="sm:max-w-[520px]">
        <form onSubmit={enviar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Encerrar a ocorrência</DialogTitle>
            <DialogDescription>
              {ocorrencia.tipo_ocorrencia
                ? `Tipo: ${ocorrencia.tipo_ocorrencia}. `
                : ""}
              Escreva o que foi feito e o que foi respondido ao cliente. Fica no
              histórico.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="solucao-ocorrencia">Solução aplicada</Label>
            <Textarea
              id="solucao-ocorrencia"
              value={solucao}
              onChange={(e) => setSolucao(e.target.value)}
              placeholder="Ex.: reenvio feito no pedido 123, cliente avisado por telefone."
              rows={4}
              autoFocus
            />
            {erro && (
              <p role="alert" className="text-sm text-destructive">
                {erro}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={encerrar.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={encerrar.isPending}>
              {encerrar.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Encerrar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
