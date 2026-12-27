import { useState, type FormEvent } from "react";
import { Target, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { FormErrorAlert } from "@/components/common/FormErrorAlert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  INDICADORES_META,
  type IndicadorMeta,
  type Metas,
  type useMetasEmpresa,
} from "@/hooks/analytics/useMetasEmpresa";
import { descreverFalha } from "@/lib/mensagensErro";

type MetasEmpresa = ReturnType<typeof useMetasEmpresa>;
type Rascunho = Partial<Record<IndicadorMeta, string>>;

/** Diz de onde vem a meta comparada quando nao e a cadastrada pela empresa. */
export function MetasEmpresaAviso({ dados }: { dados: MetasEmpresa }) {
  if (dados.isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-destructive">
          Não foi possível carregar as metas da empresa. O painel compara com os
          valores padrão.
        </span>
        <Button size="sm" variant="outline" onClick={() => dados.recarregar()}>
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (dados.indisponivel) {
    return (
      <p role="status" className="text-sm text-warning">
        Metas da empresa ainda não disponíveis: falta a atualização do banco de
        dados. O painel compara com os valores padrão.
      </p>
    );
  }
  if (dados.vazio) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Nenhuma meta da empresa cadastrada: o painel compara com os valores
        padrão.
      </p>
    );
  }
  return null;
}

/** Cadastro das metas da empresa. Só aparece para admin (o banco também barra). */
export function MetasEmpresaDialog({ dados }: { dados: MetasEmpresa }) {
  const { confirm } = useConfirm();
  const [aberto, setAberto] = useState(false);
  const [rascunho, setRascunho] = useState<Rascunho>({});
  const [invalido, setInvalido] = useState<string | null>(null);
  const { cadastradas, salvar, remover } = dados;

  if (!dados.podeEditar) return null;

  const abrirOuFechar = (abrir: boolean) => {
    if (abrir) {
      setRascunho(
        Object.fromEntries(
          Object.entries(cadastradas).map(([id, v]) => [id, String(v)]),
        ),
      );
      setInvalido(null);
      salvar.reset();
      remover.reset();
    }
    setAberto(abrir);
  };

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const formulario = evento.currentTarget as HTMLFormElement;
    const novas: Partial<Metas> = {};
    for (const { id, rotulo, maximo } of INDICADORES_META) {
      const texto = (rascunho[id] ?? "").trim();
      const campo = formulario.querySelector<HTMLInputElement>(
        `#meta-empresa-${id}`,
      );
      // Texto que nao e numero chega como "": nao pode passar por campo vazio.
      if (campo?.validity.badInput) {
        setInvalido(`${rotulo}: informe um valor entre 0 e ${maximo}.`);
        return;
      }
      if (!texto) {
        if (cadastradas[id] === undefined) continue;
        setInvalido(`${rotulo}: para voltar ao padrão, use o botão Remover.`);
        return;
      }
      const valor = Number(texto);
      if (!Number.isFinite(valor) || valor < 0 || valor > maximo) {
        setInvalido(`${rotulo}: informe um valor entre 0 e ${maximo}.`);
        return;
      }
      if (valor !== cadastradas[id]) novas[id] = valor;
    }
    if (Object.keys(novas).length === 0) {
      setInvalido("Nenhuma meta foi alterada.");
      return;
    }
    setInvalido(null);
    remover.reset();
    salvar.mutate(novas, {
      onSuccess: () => {
        setAberto(false);
        toast.success("Metas da empresa salvas");
      },
    });
  };

  const pedirRemocao = (id: IndicadorMeta, rotulo: string, padrao: number) =>
    confirm({
      title: "Remover meta da empresa",
      description: `A meta "${rotulo}" deixa de valer para todos e volta ao padrão (${padrao}).`,
      confirmText: "Remover",
      verb: "Remover",
      type: "danger",
      onConfirm: () => {
        setInvalido(null);
        salvar.reset();
        remover.mutate(id, {
          onSuccess: () => {
            setRascunho((atual) => ({ ...atual, [id]: "" }));
            toast.success("Meta removida");
          },
        });
      },
    });

  const falha = salvar.error ?? remover.error;
  const erro = invalido
    ? { message: invalido }
    : falha && {
        message: descreverFalha(falha, "gravar as metas da empresa"),
      };

  return (
    <Dialog open={aberto} onOpenChange={abrirOuFechar}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="gap-2"
          disabled={dados.indisponivel || dados.isError}
        >
          <Target className="h-4 w-4" /> Metas da empresa
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Metas da empresa</DialogTitle>
          <DialogDescription>
            Valem para todos os usuários. Campo vazio usa o padrão do sistema.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} noValidate className="space-y-4">
          {INDICADORES_META.map(({ id, rotulo, padrao, maximo }) => (
            <div key={id} className="space-y-2">
              <Label htmlFor={`meta-empresa-${id}`}>{rotulo}</Label>
              <div className="flex gap-2">
                <Input
                  id={`meta-empresa-${id}`}
                  type="number"
                  step="any"
                  min={0}
                  max={maximo}
                  placeholder={`Padrão: ${padrao}`}
                  value={rascunho[id] ?? ""}
                  onChange={(e) =>
                    setRascunho({ ...rascunho, [id]: e.target.value })
                  }
                />
                {cadastradas[id] !== undefined && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remover meta: ${rotulo}`}
                    disabled={remover.isPending}
                    onClick={() => pedirRemocao(id, rotulo, padrao)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
          <FormErrorAlert error={erro} />
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setAberto(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={salvar.isPending}>
              {salvar.isPending ? "Salvando…" : "Salvar metas"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
