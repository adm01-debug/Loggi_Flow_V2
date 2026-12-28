import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useConfirm } from "@/components/common/ConfirmProvider";
import {
  slugDoNome,
  useExcluirOrganizacao,
  useRenomearOrganizacao,
  type Organizacao,
} from "@/hooks/system/useOrganizacoes";

/** Editar e excluir de uma linha do cadastro de `/admin/organizacoes`. */
export function AcoesOrganizacao({
  organizacao,
}: {
  organizacao: Organizacao;
}) {
  const { confirmDelete } = useConfirm();
  const renomear = useRenomearOrganizacao();
  const excluir = useExcluirOrganizacao();
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState("");

  const slugPrevisto = slugDoNome(nome);
  const idCampo = `editar-organizacao-${organizacao.id}`;

  return (
    <div className="flex items-center justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Editar ${organizacao.nome}`}
        onClick={() => {
          setNome(organizacao.nome);
          setEditando(true);
        }}
      >
        <Pencil className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="text-destructive"
        aria-label={`Excluir ${organizacao.nome}`}
        disabled={excluir.isPending}
        onClick={() =>
          confirmDelete(organizacao.nome, () => excluir.mutate(organizacao.id))
        }
      >
        <Trash2 className="h-4 w-4" />
      </Button>

      <Dialog open={editando} onOpenChange={setEditando}>
        <DialogContent>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              renomear.mutate(
                { id: organizacao.id, nome },
                { onSuccess: () => setEditando(false) },
              );
            }}
          >
            <DialogHeader>
              <DialogTitle>Editar organização</DialogTitle>
              <DialogDescription>O slug acompanha o nome.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1 text-left">
              <Label htmlFor={idCampo}>Nome</Label>
              <Input
                id={idCampo}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
              />
              {slugPrevisto !== "" && (
                <p className="text-xs text-muted-foreground">
                  Slug: <span className="font-mono">{slugPrevisto}</span>
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditando(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={
                  slugPrevisto === "" ||
                  nome.trim() === organizacao.nome ||
                  renomear.isPending
                }
              >
                {renomear.isPending ? "Salvando…" : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
