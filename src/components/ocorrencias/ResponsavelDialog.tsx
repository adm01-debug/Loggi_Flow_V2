import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/components/common/ConfirmProvider";
import {
  useDefinirResponsavel,
  usePerfisResponsaveis,
} from "@/hooks/logistics/useResponsavelOcorrencia";

interface ResponsavelDialogProps {
  ocorrencia: { id: string; responsavel_id?: string | null };
  onClose: () => void;
  onDefinido: (id: string, responsavelId: string | null) => void;
}

/** Montar só quando aberto: a escolha inicial vem do responsável atual. */
export function ResponsavelDialog({
  ocorrencia,
  onClose,
  onDefinido,
}: ResponsavelDialogProps) {
  const atual = ocorrencia.responsavel_id ?? "";
  const [escolhido, setEscolhido] = useState(atual);
  const { confirm } = useConfirm();
  const { pessoas, isLoading, isError, refetch } = usePerfisResponsaveis(true);
  const definir = useDefinirResponsavel({
    onDefinido: (id, responsavelId) => {
      onDefinido(id, responsavelId);
      onClose();
    },
  });

  const salvar = (evento: FormEvent) => {
    evento.preventDefault();
    if (!escolhido || escolhido === atual) return;
    definir.mutate({ id: ocorrencia.id, responsavelId: escolhido });
  };

  const remover = () =>
    confirm({
      type: "danger",
      title: "Remover o responsável?",
      description:
        "A ocorrência fica sem responsável. Você pode atribuir outra pessoa depois.",
      verb: "Remover",
      onConfirm: async () => {
        await definir
          .mutateAsync({ id: ocorrencia.id, responsavelId: null })
          .catch(() => undefined);
      },
    });

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Responsável pela ocorrência</DialogTitle>
          <DialogDescription>
            Atribuir não muda as permissões: só administradores editam ou
            resolvem a ocorrência.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="space-y-4">
          {isLoading && (
            <p className="text-sm text-muted-foreground">
              Carregando pessoas...
            </p>
          )}
          {isError && (
            <div role="alert" className="space-y-2">
              <p className="text-sm text-destructive">
                Não foi possível carregar a lista de pessoas.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => refetch()}
              >
                Tentar de novo
              </Button>
            </div>
          )}
          {!isLoading && !isError && pessoas.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nenhuma pessoa encontrada.
            </p>
          )}
          {pessoas.length > 0 && (
            <div className="grid gap-2">
              <Label htmlFor="ocorrencia-responsavel">Responsável</Label>
              <Select value={escolhido} onValueChange={setEscolhido}>
                <SelectTrigger id="ocorrencia-responsavel">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {pessoas.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <DialogFooter>
            {atual && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive sm:mr-auto"
                disabled={definir.isPending}
                onClick={remover}
              >
                Remover responsável
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={!escolhido || escolhido === atual || definir.isPending}
            >
              {definir.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
