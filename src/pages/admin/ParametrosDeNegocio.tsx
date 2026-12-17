import { useState } from "react";
import { RefreshCw, Save, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/common/EmptyState";
import { descreverFalha } from "@/lib/mensagensErro";
import { formatDateTime } from "@/lib/formatters";
import {
  escreverValorJson,
  lerValorJson,
  useParametrosDeNegocio,
  useSalvarParametroDeNegocio,
  type ParametroDeNegocio,
} from "@/hooks/system/useParametrosDeNegocio";

interface Rascunho {
  key: string;
  texto: string;
  descricao: string;
}

function LinhaDoParametro({
  parametro,
  rascunho,
  onEditar,
  onCancelar,
  onMudarTexto,
  onMudarDescricao,
  onSalvar,
  salvando,
}: {
  parametro: ParametroDeNegocio;
  rascunho: Rascunho | null;
  onEditar: () => void;
  onCancelar: () => void;
  onMudarTexto: (texto: string) => void;
  onMudarDescricao: (texto: string) => void;
  onSalvar: () => void;
  salvando: boolean;
}) {
  const emEdicao = rascunho !== null;
  const leitura = emEdicao ? lerValorJson(rascunho.texto) : null;
  const erro = leitura && !leitura.ok ? leitura.erro : null;

  return (
    <li className="space-y-3 rounded-xl border border-white/5 bg-sidebar-accent/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-sm font-semibold">{parametro.key}</p>
          <p className="text-xs text-muted-foreground">
            {parametro.descricao ?? "Sem descrição"}
          </p>
        </div>
        <p className="whitespace-nowrap text-[11px] text-muted-foreground">
          Alterado em {formatDateTime(parametro.atualizadoEm)}
        </p>
      </div>

      {!emEdicao && (
        <div className="flex items-center justify-between gap-3">
          <pre className="flex-1 overflow-x-auto rounded-lg bg-background/60 p-3 font-mono text-xs">
            {escreverValorJson(parametro.value)}
          </pre>
          <Button variant="outline" size="sm" onClick={onEditar}>
            Editar
          </Button>
        </div>
      )}

      {emEdicao && (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor={`valor-${parametro.key}`}>Valor (JSON)</Label>
            <Textarea
              id={`valor-${parametro.key}`}
              value={rascunho.texto}
              onChange={(e) => onMudarTexto(e.target.value)}
              rows={3}
              className="font-mono text-xs"
            />
            {erro && <p className="text-xs text-destructive">{erro}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor={`descricao-${parametro.key}`}>Descrição</Label>
            <Input
              id={`descricao-${parametro.key}`}
              value={rascunho.descricao}
              onChange={(e) => onMudarDescricao(e.target.value)}
              placeholder="Para que serve este parâmetro"
            />
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={onSalvar}
              disabled={Boolean(erro) || salvando}
            >
              <Save className="mr-2 h-4 w-4" />
              Salvar
            </Button>
            <Button variant="ghost" size="sm" onClick={onCancelar}>
              <X className="mr-2 h-4 w-4" />
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

/**
 * `/admin/parametros-negocio` — os valores de `business_rules_config`.
 *
 * Medido em 2026-12-17: a tabela ficou sem leitor quando `IntegracaoBitrix.tsx`
 * e a edge `bitrix24-integration` saíram do repo. Meta de OTIF, horas de SLA
 * pendente e tolerância de frete são decisão do dono e estavam só no banco.
 */
export default function ParametrosDeNegocio() {
  const { data, isLoading, isError, error, isFetching, refetch } =
    useParametrosDeNegocio();
  const salvar = useSalvarParametroDeNegocio();
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);

  const aoSalvar = () => {
    if (!rascunho) return;
    const leitura = lerValorJson(rascunho.texto);
    if (!leitura.ok) return;
    salvar.mutate(
      {
        key: rascunho.key,
        value: leitura.valor,
        descricao:
          rascunho.descricao.trim() === "" ? null : rascunho.descricao.trim(),
      },
      { onSuccess: () => setRascunho(null) },
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-12">
      <header className="space-y-2 px-2">
        <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <SlidersHorizontal className="h-6 w-6 text-primary" />
          </span>
          Parâmetros de negócio
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Valores que o negócio decide e o sistema obedece: meta de OTIF, prazo
          para sair de pendente, tolerância de divergência de frete. Toda
          alteração fica registrada na auditoria.
        </p>
      </header>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="text-lg">Valores em vigor</CardTitle>
            <CardDescription>
              Guardados em{" "}
              <code className="font-mono text-xs">business_rules_config</code>.
              Só administrador altera; qualquer usuário autenticado lê.
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Recarregar parâmetros de negócio"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading && (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          )}
          {isError && (
            <p className="text-sm text-destructive">
              Não foi possível ler os parâmetros.{" "}
              {descreverFalha(error, "ler os parâmetros de negócio")}
            </p>
          )}
          {!isLoading && !isError && (data?.length ?? 0) === 0 && (
            <EmptyState
              icon={SlidersHorizontal}
              title="Nenhum parâmetro cadastrado"
              description="Os parâmetros nascem por migration. Nenhuma linha existe em business_rules_config."
              size="sm"
            />
          )}
          {(data?.length ?? 0) > 0 && (
            <ul className="space-y-4">
              {(data ?? []).map((parametro) => (
                <LinhaDoParametro
                  key={parametro.key}
                  parametro={parametro}
                  rascunho={rascunho?.key === parametro.key ? rascunho : null}
                  onEditar={() =>
                    setRascunho({
                      key: parametro.key,
                      texto: escreverValorJson(parametro.value),
                      descricao: parametro.descricao ?? "",
                    })
                  }
                  onCancelar={() => setRascunho(null)}
                  onMudarTexto={(texto) =>
                    setRascunho((r) => (r ? { ...r, texto } : r))
                  }
                  onMudarDescricao={(descricao) =>
                    setRascunho((r) => (r ? { ...r, descricao } : r))
                  }
                  onSalvar={aoSalvar}
                  salvando={salvar.isPending}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
