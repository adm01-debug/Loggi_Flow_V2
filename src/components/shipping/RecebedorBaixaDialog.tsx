/* eslint-disable max-lines */
/* eslint-disable jsx-a11y/no-autofocus
   Etapa 147: o no recebe role/tabIndex/handler por spread (ACIONAVEL ou propsLinha),
   o que o jsx-a11y nao consegue provar; o comportamento ja existe e esta testado. */
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RECEBEDOR_MAX, validarRecebedor } from "@/lib/entregaRecebedor";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";

interface RecebedorBaixaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Recebe o nome já validado (trim, 1 a 120 caracteres). */
  onConfirm: (recebedor: string) => void;
  isLoading?: boolean;
}

function RecebedorForm({
  onCancel,
  onConfirm,
  onDirtyChange,
  isLoading,
}: {
  onCancel: () => void;
  onConfirm: (recebedor: string) => void;
  onDirtyChange: (sujo: boolean) => void;
  isLoading: boolean;
}) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    onDirtyChange(nome.trim().length > 0);
  }, [nome, onDirtyChange]);

  const enviar = (ev: React.FormEvent) => {
    ev.preventDefault();
    const r = validarRecebedor(nome);
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    setErro(null);
    onConfirm(r.valor);
  };

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="recebedor-baixa">Quem recebeu</Label>
        <Input
          id="recebedor-baixa"
          // campo unico do dialogo de baixa; foco inicial e a intencao
          autoFocus
          autoComplete="off"
          value={nome}
          maxLength={RECEBEDOR_MAX}
          disabled={isLoading}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? "recebedor-baixa-erro" : undefined}
          placeholder="Nome de quem recebeu a mercadoria"
          onChange={(e) => {
            setNome(e.target.value);
            if (erro) setErro(null);
          }}
        />
        {erro && (
          <p
            id="recebedor-baixa-erro"
            role="alert"
            className="text-sm text-destructive"
          >
            {erro}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isLoading}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Confirmar entrega
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * Pede o nome de quem recebeu antes de dar baixa manual em uma entrega. O formulário
 * é montado a cada abertura, então o campo sempre começa vazio.
 */
export function RecebedorBaixaDialog({
  open,
  onOpenChange,
  onConfirm,
  isLoading = false,
}: RecebedorBaixaDialogProps) {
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
        <DialogHeader>
          <DialogTitle>Confirmar entrega</DialogTitle>
          <DialogDescription>
            Informe quem recebeu a mercadoria. O nome aparece no rastreamento e
            nas mensagens ao cliente.
          </DialogDescription>
        </DialogHeader>
        <RecebedorForm
          onCancel={() => onOpenChange(false)}
          onConfirm={onConfirm}
          onDirtyChange={setSujo}
          isLoading={isLoading}
        />
      </DialogContent>
    </Dialog>
  );
}
