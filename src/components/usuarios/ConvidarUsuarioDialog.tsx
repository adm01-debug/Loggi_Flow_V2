import { useState } from "react";
import { z } from "zod";
import { Loader2 } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/ui/use-toast";
import {
  useConvidarUsuario,
  type Convite,
} from "@/hooks/auth/useGestaoUsuarios";

const conviteSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome").max(120, "Nome muito longo"),
  email: z.string().trim().email("Informe um e-mail válido"),
  papel: z.enum(["admin", "user"]),
});

const VAZIO: Convite = { nome: "", email: "", papel: "user" };

export function ConvidarUsuarioDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [form, setForm] = useState<Convite>(VAZIO);
  const [erro, setErro] = useState("");
  const convidar = useConvidarUsuario();
  const { toast } = useToast();

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    const valido = conviteSchema.safeParse(form);
    if (!valido.success) {
      setErro(valido.error.issues[0].message);
      return;
    }
    try {
      await convidar.mutateAsync(valido.data as Convite);
      toast({
        title: "Convite enviado",
        description: `${valido.data.email} recebeu o link para definir a senha.`,
      });
      setForm(VAZIO);
      onOpenChange(false);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Tente novamente.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Convidar usuário</DialogTitle>
          <DialogDescription>
            A pessoa recebe um e-mail com o link para definir a senha.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} noValidate className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="convite-nome">Nome</Label>
            <Input
              id="convite-nome"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="convite-email">E-mail</Label>
            <Input
              id="convite-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="convite-papel">Role</Label>
            <Select
              value={form.papel}
              onValueChange={(papel) =>
                setForm({ ...form, papel: papel as Convite["papel"] })
              }
            >
              <SelectTrigger id="convite-papel">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user">Usuário</SelectItem>
                <SelectItem value="admin">Administrador</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {erro && (
            <p role="alert" className="text-sm text-destructive">
              {erro}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={convidar.isPending}>
              {convidar.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Enviar convite
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
