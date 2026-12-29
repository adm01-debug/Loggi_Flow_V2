import { useState, type FormEvent } from "react";
import { Loader2, Pencil, Plus, Trash2, type LucideIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from "@/components/common/ResponsiveTable";
import {
  useExcluirCadastro,
  useSalvarCadastro,
  type SituacaoCadastro,
  type TabelaDeCadastro,
} from "@/hooks/logistics/useCadastrosCotacao";
import type { Formulario, Validacao } from "@/lib/cadastrosCotacao";

export interface Campo {
  nome: string;
  rotulo: string;
  /** Com opções, o campo vira uma lista de escolha. */
  opcoes?: readonly string[];
  mascara?: (valor: string) => string;
  inputMode?: "numeric" | "decimal";
  placeholder?: string;
}

interface SecaoCadastroProps<T extends { id: string; nome: string }> {
  titulo: string;
  descricao: string;
  icone: LucideIcon;
  tabela: TabelaDeCadastro;
  cadastro: {
    itens: T[];
    situacao: SituacaoCadastro;
    erro: unknown;
    refetch: () => unknown;
  };
  campos: readonly Campo[];
  colunas: ResponsiveColumn<T>[];
  validar: (form: Formulario) => Validacao<object>;
  paraFormulario: (item: T) => Formulario;
  rotuloNovo: string;
  textoVazio: string;
}

/** Lista, formulário e exclusão lógica de um cadastro da cotação (admin). */
export function SecaoCadastro<T extends { id: string; nome: string }>({
  titulo,
  descricao,
  icone: Icone,
  tabela,
  cadastro,
  campos,
  colunas,
  validar,
  paraFormulario,
  rotuloNovo,
  textoVazio,
}: SecaoCadastroProps<T>) {
  const { itens, situacao, erro, refetch } = cadastro;
  const salvar = useSalvarCadastro(tabela);
  const excluir = useExcluirCadastro(tabela);
  const { confirm } = useConfirm();
  const [edicao, setEdicao] = useState<{ id?: string } | null>(null);
  const [form, setForm] = useState<Formulario>({});
  const [erros, setErros] = useState<Record<string, string>>({});

  const abrir = (item?: T) => {
    setForm(item ? paraFormulario(item) : {});
    setErros({});
    setEdicao({ id: item?.id });
  };

  const enviar = (evento: FormEvent) => {
    evento.preventDefault();
    const resultado = validar(form);
    if (resultado.ok === false) {
      setErros(resultado.erros);
      return;
    }
    setErros({});
    salvar.mutate(
      { id: edicao?.id, dados: resultado.dados },
      { onSuccess: () => setEdicao(null) },
    );
  };

  const pedirExclusao = (item: T) =>
    confirm({
      title: "Excluir do cadastro?",
      description: `"${item.nome}" deixa de aparecer na cotação.`,
      confirmText: "Excluir",
      cancelText: "Cancelar",
      type: "danger",
      verb: "Excluir",
      onConfirm: () => excluir.mutate(item.id),
    });

  const colunasComAcoes: ResponsiveColumn<T>[] = [
    ...colunas,
    {
      key: "acoes",
      header: "Ações",
      priority: 1,
      render: (item) => (
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Editar ${item.nome}`}
            onClick={() => abrir(item)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Excluir ${item.nome}`}
            onClick={() => pedirExclusao(item)}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Icone className="h-5 w-5 text-primary" />
            {titulo}
          </CardTitle>
          <CardDescription>{descricao}</CardDescription>
        </div>
        {situacao === "pronto" && (
          <Button size="sm" onClick={() => abrir()}>
            <Plus className="mr-2 h-4 w-4" />
            {rotuloNovo}
          </Button>
        )}
      </CardHeader>
      <CardContent className="p-0">
        {situacao === "carregando" && (
          <p className="p-6 text-sm text-muted-foreground">Carregando…</p>
        )}
        {situacao === "ausente" && (
          <div className="p-6">
            <Alert>
              <AlertTitle>Cadastro ainda não ativado no banco</AlertTitle>
              <AlertDescription>
                Falta aplicar a atualização do banco
                (20261227160100_cadastro_origens_e_caixas). Até lá a cotação
                continua como antes.
              </AlertDescription>
            </Alert>
          </div>
        )}
        {situacao === "erro" && (
          <ErrorState
            error={erro}
            title={`Não foi possível ler: ${titulo}`}
            size="sm"
            onRetry={() => void refetch()}
          />
        )}
        {situacao === "pronto" && itens.length === 0 && (
          <EmptyState
            icon={Icone}
            title="Nada cadastrado"
            description={textoVazio}
            size="sm"
          />
        )}
        {itens.length > 0 && (
          <ResponsiveTable
            data={itens}
            columns={colunasComAcoes}
            ariaLabel={titulo}
            keyExtractor={(item) => item.id}
          />
        )}
      </CardContent>

      <Dialog
        open={edicao !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setEdicao(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{edicao?.id ? "Editar" : rotuloNovo}</DialogTitle>
            <DialogDescription>{descricao}</DialogDescription>
          </DialogHeader>
          <form onSubmit={enviar} noValidate className="space-y-3">
            {campos.map((campo) => {
              const id = `${tabela}-${campo.nome}`;
              const falha = erros[campo.nome];
              const mudar = (valor: string) =>
                setForm((atual) => ({ ...atual, [campo.nome]: valor }));
              return (
                <div key={campo.nome}>
                  <Label htmlFor={id}>{campo.rotulo}</Label>
                  {campo.opcoes ? (
                    <Select
                      value={form[campo.nome] ?? ""}
                      onValueChange={mudar}
                    >
                      <SelectTrigger id={id}>
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {campo.opcoes.map((opcao) => (
                          <SelectItem key={opcao} value={opcao}>
                            {opcao}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      id={id}
                      inputMode={campo.inputMode}
                      placeholder={campo.placeholder}
                      value={form[campo.nome] ?? ""}
                      aria-invalid={falha ? true : undefined}
                      aria-describedby={falha ? `${id}-erro` : undefined}
                      onChange={(e) =>
                        mudar(
                          campo.mascara
                            ? campo.mascara(e.target.value)
                            : e.target.value,
                        )
                      }
                    />
                  )}
                  {falha && (
                    <p id={`${id}-erro`} className="text-xs text-destructive">
                      {falha}
                    </p>
                  )}
                </div>
              );
            })}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEdicao(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={salvar.isPending}>
                {salvar.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
