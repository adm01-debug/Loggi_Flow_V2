import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Cable,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Plug,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useSaudeTransportadoras } from "@/hooks/logistics/useSaudeTransportadoras";
import {
  useCarrierApiCalls,
  type ResumoDeChamadas,
} from "@/hooks/logistics/useCarrierApiCalls";
import { CarrierCallSummary } from "@/components/logistics/CarrierCallSummary";
import {
  operacaoDeTeste,
  textoCredenciais,
  type EstadoDoTeste,
  type LinhaIntegracao,
  type SituacaoIntegracao,
} from "@/lib/saudeTransportadoras";
import { cn } from "@/lib/utils";

/** Telas que já existem por transportadora (etapa 035, item "unificar"). */
const TELA_DA_TRANSPORTADORA: Record<string, { url: string; label: string }> = {
  rodonaves: { url: "/gestao-rodonaves", label: "Abrir Rodonaves RTE" },
  "melhor-envio": { url: "/melhor-envio", label: "Abrir Melhor Envio" },
};

const CLASSE_DA_SITUACAO: Record<SituacaoIntegracao, string> = {
  integrada: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
  nao_homologada: "border-amber-500/40 bg-amber-500/10 text-amber-400",
  api_indisponivel: "border-destructive/40 bg-destructive/10 text-destructive",
  cadastro_ausente: "border-white/15 bg-white/5 text-white/60",
  sem_integracao: "border-white/15 bg-white/5 text-white/50",
};

const CLASSE_DO_TESTE: Record<EstadoDoTeste, string> = {
  conectado: "text-emerald-400",
  respondeu_com_erro: "text-sky-400",
  credencial_recusada: "text-destructive",
  tempo_esgotado: "text-amber-400",
  instavel: "text-amber-400",
  indisponivel: "text-destructive",
};

const ICONE_DO_TESTE: Record<EstadoDoTeste, typeof CheckCircle2> = {
  conectado: CheckCircle2,
  respondeu_com_erro: CheckCircle2,
  credencial_recusada: XCircle,
  tempo_esgotado: Clock,
  instavel: AlertTriangle,
  indisponivel: XCircle,
};

const formatarData = (iso: string | null | undefined): string => {
  if (!iso) return "?";
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? "?" : data.toLocaleString("pt-BR");
};

function CartaoIntegracao({
  linha,
  testando,
  resultado,
  cep,
  onCep,
  onTestar,
  resumoChamadas,
}: {
  linha: LinhaIntegracao;
  testando: boolean;
  resultado: ReturnType<typeof useSaudeTransportadoras>["resultados"][string] | undefined;
  cep: string;
  onCep: (valor: string) => void;
  onTestar: () => void;
  resumoChamadas: ResumoDeChamadas | undefined;
}) {
  const operacao = operacaoDeTeste(linha.operations);
  const tela = TELA_DA_TRANSPORTADORA[linha.slug];
  const Icone = resultado ? ICONE_DO_TESTE[resultado.estado] : null;
  const nomeDoCadastro = linha.cadastro
    ? linha.cadastro.nome_fantasia || linha.cadastro.razao_social
    : "Nenhum cadastro aponta para esta integração";

  return (
    <Card className="bg-black/40 border-white/10">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="text-base flex items-center gap-2">
              {linha.label}
              <span className="text-[10px] font-mono uppercase tracking-wider text-white/30">
                {linha.slug}
              </span>
            </CardTitle>
            <CardDescription className="mt-1">{nomeDoCadastro}</CardDescription>
          </div>
          <Badge
            variant="outline"
            className={cn("shrink-0 text-[10px]", CLASSE_DA_SITUACAO[linha.situacao])}
          >
            {linha.situacaoLabel}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {linha.operations.length === 0 ? (
            <span className="text-xs text-white/40">
              Nenhuma operação instalada
            </span>
          ) : (
            linha.operations.map((op) => (
              <Badge
                key={op}
                variant="outline"
                className="text-[10px] border-white/10 text-white/60"
              >
                {op}
              </Badge>
            ))
          )}
        </div>

        {linha.cadastro && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
            <div className="flex justify-between gap-2">
              <dt className="text-white/40">API disponível</dt>
              <dd className="text-white/70">
                {linha.cadastro.api_disponivel ? "sim" : "não"}
              </dd>
            </div>
            {linha.credenciais && (
              <div className="flex justify-between gap-2 text-[11px]">
                <dt className="text-white/40">Credenciais</dt>
                <dd
                  data-testid={`credenciais-${linha.slug}`}
                  className={cn(
                    "font-medium",
                    linha.credenciais.configurado
                      ? "text-emerald-400"
                      : "text-destructive",
                  )}
                  title={
                    linha.credenciais.configurado
                      ? "Segredos da Edge Function preenchidos"
                      : `Faltando: ${linha.credenciais.faltando.join(", ")}`
                  }
                >
                  {textoCredenciais(linha.credenciais)}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <dt className="text-white/40">Homologada</dt>
              <dd className="text-white/70">
                {linha.cadastro.homologada ? "sim" : "não"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-white/40">Homologação</dt>
              <dd className="text-white/70">
                {linha.cadastro.data_homologacao
                  ? formatarData(linha.cadastro.data_homologacao)
                  : "?"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-white/40">Prazo médio</dt>
              <dd className="text-white/70">
                {linha.cadastro.prazo_medio_dias != null
                  ? `${linha.cadastro.prazo_medio_dias} d`
                  : "?"}
              </dd>
            </div>
            <div className="flex justify-between gap-2 col-span-2">
              <dt className="text-white/40">Cadastro atualizado em</dt>
              <dd className="text-white/70">
                {formatarData(linha.cadastro.updated_at)}
              </dd>
            </div>
          </dl>
        )}

        <div className="space-y-2">
          {operacao === "coverage" && (
            <Input
              value={cep}
              onChange={(evento) => onCep(evento.target.value)}
              placeholder="CEP para o teste de cobertura"
              inputMode="numeric"
              maxLength={8}
              className="h-8 text-xs bg-black/60 border-white/10"
            />
          )}

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={onTestar}
              disabled={testando || !operacao}
              className="gap-2"
            >
              {testando ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plug className="w-3.5 h-3.5" />
              )}
              Testar conexão
            </Button>
            {tela && (
              <Button size="sm" variant="ghost" asChild className="gap-1.5">
                <Link to={tela.url}>
                  {tela.label}
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </Button>
            )}
          </div>

          {!operacao && linha.operations.length > 0 && (
            <p className="text-[11px] text-white/40">
              Nenhuma operação de leitura declarada: não há teste sem dado de
              negócio.
            </p>
          )}

          {resultado && Icone && (
            <div className="flex items-start gap-2 text-[11px]">
              <Icone
                className={cn("w-3.5 h-3.5 mt-0.5 shrink-0", CLASSE_DO_TESTE[resultado.estado])}
              />
              <div>
                <p className={cn("font-semibold", CLASSE_DO_TESTE[resultado.estado])}>
                  {resultado.titulo}
                </p>
                <p className="text-white/50">{resultado.detalhe}</p>
              </div>
            </div>
          )}

          <CarrierCallSummary resumo={resumoChamadas} />

        </div>
      </CardContent>
    </Card>
  );
}

export default function IntegracoesTransportadoras() {
  const {
    linhas,
    isLoading,
    isError,
    erro,
    refetch,
    testarConexao,
    testando,
    resultados,
    erroTeste,
  } = useSaudeTransportadoras();
  const { data: resumosDeChamadas } = useCarrierApiCalls();
  const [cep, setCep] = useState("01001000");

  const resumo = useMemo(() => {
    const integradas = linhas.filter((l) => l.situacao === "integrada").length;
    const pendentes = linhas.length - integradas;
    return { integradas, pendentes };
  }, [linhas]);

  return (
    <MainLayout>
      <div className="space-y-6">
        <PageHeader
          title="Integrações de transportadoras"
          description="Saúde de cada transportadora em uma tela: o que a integração faz, se o cadastro está homologado e se a API responde."
          icon={Cable}
          actions={
            <Button
              variant="outline"
              onClick={() => refetch()}
              disabled={isLoading}
              className="gap-2"
            >
              <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
              Atualizar
            </Button>
          }
        />

        {isError && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="flex items-start gap-3 py-4">
              <AlertTriangle className="w-4 h-4 text-destructive mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-destructive">
                  Não foi possível carregar as integrações
                </p>
                <p className="text-xs text-white/60">{erro}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                Tentar de novo
              </Button>
            </CardContent>
          </Card>
        )}

        {erroTeste && (
          <p className="text-xs text-destructive">{erroTeste}</p>
        )}

        {isLoading && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((indice) => (
              <Skeleton key={indice} className="h-64 w-full bg-white/5" />
            ))}
          </div>
        )}

        {!isLoading && linhas.length === 0 && (
          <EmptyState
            variant="data"
            title="Nenhuma transportadora no catálogo"
            description="O gateway não devolveu nenhuma transportadora. Confira se a função carrier-gateway está publicada."
            action={{ label: "Atualizar", onClick: () => refetch() }}
          />
        )}

        {!isLoading && linhas.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-3 text-xs text-white/50">
              <Badge
                variant="outline"
                className="border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
              >
                {resumo.integradas} integrada(s)
              </Badge>
              <Badge variant="outline" className="border-white/15 text-white/60">
                {resumo.pendentes} pendente(s)
              </Badge>
              <span>
                ?ltima carga:{" "}
                {new Date().toLocaleTimeString("pt-BR")}
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {linhas.map((linha) => (
                <CartaoIntegracao
                  key={linha.slug}
                  linha={linha}
                  testando={testando === linha.slug}
                  resultado={resultados[linha.slug]}
                  cep={cep}
                  onCep={setCep}
                  onTestar={() => testarConexao(linha, cep)}
                  resumoChamadas={resumosDeChamadas?.[linha.slug]}
                />
              ))}
            </div>

            <p className="text-[11px] text-white/40">
              O teste usa a operação de leitura mais barata de cada integração:
              resposta 4xx prova que a API respondeu e só recusou o payload de
              teste. As últimas chamadas e falhas por transportadora vêm do
              registro de chamadas do gateway (retenção de 30 dias).
            </p>
          </>
        )}
      </div>
    </MainLayout>
  );
}
