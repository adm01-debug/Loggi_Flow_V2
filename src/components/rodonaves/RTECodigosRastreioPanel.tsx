import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Tags } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  EXCEPTION_LABELS,
  PHASE_LABELS,
  phaseFromEventCode,
  type RTEExceptionCategory,
} from "../../../supabase/functions/_shared/rodonaves-events.ts";
import { isCritico } from "../../../supabase/functions/_shared/rodonaves-tracking.ts";

const CHAVE = ["rte-codigos-rastreio"];

/** Opção do formulário para código de evento que não muda o status da entrega. */
const SEM_EFEITO = "nenhuma";

const CLASSE_SELECT =
  "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

interface CodigoRastreio {
  id: string;
  sistema: string;
  codigo: string;
  fase: string | null;
  categoria: string | null;
  rotulo: string | null;
  conhecido: boolean;
  observacoes: string | null;
}

/** `proceda` diz se houve ocorrência; `event`, `step` e `proprio` dizem a fase. */
const ehOcorrencia = (sistema: string) => sistema === "proceda";

/** O sync só consulta o dicionário para `event` e `proceda`; o resto é fixo no código. */
const ehEditavel = (sistema: string) =>
  sistema === "event" || sistema === "proceda";

function gravidadeDe(categoria: string): string {
  if (!categoria) return "info";
  return isCritico(categoria as RTEExceptionCategory) ? "critico" : "atencao";
}

function descricaoAtual(linha: CodigoRastreio): string {
  if (ehOcorrencia(linha.sistema)) {
    return (
      EXCEPTION_LABELS[linha.categoria as keyof typeof EXCEPTION_LABELS] ??
      "Sem ocorrência"
    );
  }
  return (
    PHASE_LABELS[linha.fase as keyof typeof PHASE_LABELS] ??
    "Não altera o status"
  );
}

function Formulario({
  linha,
  onFechar,
}: Readonly<{ linha: CodigoRastreio; onFechar: () => void }>) {
  const queryClient = useQueryClient();
  const ocorrencia = ehOcorrencia(linha.sistema);
  const opcoes = Object.entries(
    ocorrencia ? EXCEPTION_LABELS : PHASE_LABELS,
  ).filter(([valor]) => valor !== "desconhecido");
  // Fase vazia só é respeitada se o código não tiver fase fixa no sistema.
  const podeNaoAlterar =
    !ocorrencia && phaseFromEventCode(linha.codigo) === "desconhecido";
  const [classe, setClasse] = useState(() => {
    if (ocorrencia) return linha.categoria ?? "";
    if (linha.fase) return linha.fase;
    return linha.conhecido && podeNaoAlterar ? SEM_EFEITO : "";
  });
  const [rotulo, setRotulo] = useState(linha.rotulo ?? "");

  const salvar = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from("codigos_rastreio")
        .update(
          ocorrencia
            ? {
                categoria: classe || null,
                severidade: gravidadeDe(classe),
                rotulo: (classe && rotulo.trim()) || null,
                conhecido: true,
              }
            : { fase: classe === SEM_EFEITO ? null : classe, conhecido: true },
        )
        .eq("id", linha.id)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      // RLS recusa sem erro: nenhuma linha volta.
      if (!data)
        throw new Error("Só um administrador pode classificar códigos.");
    },
    onError: (falha) => {
      toast.error("Não foi possível classificar o código", {
        description: (falha as Error).message,
      });
    },
    onSuccess: () => {
      toast.success(`Código ${linha.codigo} classificado.`);
      void queryClient.invalidateQueries({ queryKey: CHAVE });
      onFechar();
    },
  });

  const id = `codigo-${linha.id}`;

  return (
    <form
      className="grid gap-3 md:grid-cols-4 md:items-end"
      onSubmit={(evento) => {
        evento.preventDefault();
        salvar.mutate();
      }}
    >
      <div className="space-y-1">
        <label
          htmlFor={`${id}-classe`}
          className="text-xs text-muted-foreground"
        >
          {ocorrencia ? "Ocorrência" : "Fase"}
        </label>
        <select
          id={`${id}-classe`}
          className={CLASSE_SELECT}
          value={classe}
          required={!ocorrencia}
          onChange={(evento) => setClasse(evento.target.value)}
        >
          <option value="">
            {ocorrencia ? "Sem ocorrência" : "Escolha a fase"}
          </option>
          {podeNaoAlterar && (
            <option value={SEM_EFEITO}>Não altera o status</option>
          )}
          {opcoes.map(([valor, texto]) => (
            <option key={valor} value={valor}>
              {texto}
            </option>
          ))}
        </select>
      </div>
      {ocorrencia && classe && (
        <div className="space-y-1">
          <label
            htmlFor={`${id}-rotulo`}
            className="text-xs text-muted-foreground"
          >
            Nome exibido
          </label>
          <Input
            id={`${id}-rotulo`}
            value={rotulo}
            maxLength={80}
            onChange={(evento) => setRotulo(evento.target.value)}
          />
        </div>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={salvar.isPending}>
          {salvar.isPending && (
            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
          )}
          Salvar
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onFechar}>
          Cancelar
        </Button>
      </div>
      <p className="text-xs text-muted-foreground md:col-span-4">
        Vale na consulta e na atualização automática do rastreio; o aviso
        instantâneo da Rodonaves ainda não usa esta lista.
      </p>
    </form>
  );
}

function Linha({
  linha,
  podeEditar,
}: Readonly<{ linha: CodigoRastreio; podeEditar: boolean }>) {
  const [editando, setEditando] = useState(false);

  return (
    <li className="space-y-3 rounded-lg border border-border/60 p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge variant="outline" className="text-xs uppercase">
          {linha.sistema}
        </Badge>
        <span className="font-mono font-semibold">{linha.codigo}</span>
        <span className="text-muted-foreground">
          {linha.conhecido
            ? (linha.rotulo ?? descricaoAtual(linha))
            : (linha.observacoes ?? "Aguardando classificação")}
        </span>
        {podeEditar && ehEditavel(linha.sistema) && !editando && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="ml-auto"
            aria-label={`${linha.conhecido ? "Editar" : "Classificar"} código ${linha.sistema} ${linha.codigo}`}
            onClick={() => setEditando(true)}
          >
            {linha.conhecido ? "Editar" : "Classificar"}
          </Button>
        )}
      </div>
      {editando && (
        <Formulario linha={linha} onFechar={() => setEditando(false)} />
      )}
    </li>
  );
}

/**
 * Etapas 016/027 — o sync de rastreio grava como pendente (`conhecido = false`)
 * o código que ninguém classificou. Aqui o administrador diz o que ele significa;
 * a próxima consulta ou sincronização já usa a classificação (o webhook não lê a
 * tabela).
 */
export function RTECodigosRastreioPanel() {
  const { isAdmin } = useAuth();
  const [verTodos, setVerTodos] = useState(false);
  const {
    data: codigos = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: CHAVE,
    queryFn: async (): Promise<CodigoRastreio[]> => {
      const { data, error: falha } = await supabase
        .from("codigos_rastreio")
        .select(
          "id, sistema, codigo, fase, categoria, rotulo, conhecido, observacoes",
        )
        .eq("transportadora", "rodonaves")
        .order("conhecido")
        .order("sistema")
        .order("codigo")
        .limit(1000);
      if (falha) throw falha;
      return data ?? [];
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando códigos de
          rastreio...
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-6 flex items-start gap-2 text-sm">
          <AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
          <span>
            Não foi possível carregar os códigos: {(error as Error).message}
          </span>
        </CardContent>
      </Card>
    );
  }

  const pendentes = codigos.filter((linha) => !linha.conhecido);
  const visiveis = verTodos ? codigos : pendentes;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex flex-wrap items-center gap-2">
          <Tags className="w-4 h-4 text-primary" />
          Códigos de rastreio
          <Badge variant="outline" className="text-xs">
            {pendentes.length} para classificar
          </Badge>
          {codigos.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="ml-auto"
              onClick={() => setVerTodos((atual) => !atual)}
            >
              {verTodos ? "Só pendentes" : `Ver todos (${codigos.length})`}
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {visiveis.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum código pendente. Quando a Rodonaves enviar um código novo,
            ele aparece aqui.
          </p>
        ) : (
          <ul className="space-y-2">
            {visiveis.map((linha) => (
              <Linha key={linha.id} linha={linha} podeEditar={isAdmin} />
            ))}
          </ul>
        )}
        {!isAdmin && pendentes.length > 0 && (
          <p className="text-xs text-muted-foreground">
            A classificação é feita por um administrador.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
