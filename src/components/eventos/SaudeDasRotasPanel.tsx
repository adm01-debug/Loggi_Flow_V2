import { Route } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  useAcaoDoBarramento,
  useSaudeDasRotas,
  type SaudeDaRota,
} from "@/hooks/system/useBarramentoEventos";

const SITUACAO: Record<SaudeDaRota["situacao"], string> = {
  ok: "Entregando",
  sem_teste: "Nunca testada",
  aguardando: "Teste em andamento",
  falhando: "Falhando",
  desligado: "Desligada",
};

const quando = (instante: string | null) =>
  instante ? new Date(instante).toLocaleString("pt-BR") : "nunca";

function Rotas({ rotas }: Readonly<{ rotas: SaudeDaRota[] }>) {
  const acao = useAcaoDoBarramento();
  if (rotas.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum destino cadastrado.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {rotas.map((rota) => (
        <li
          key={rota.destino}
          className="rounded-lg border border-border/60 p-3 text-sm"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{rota.destino}</span>
            <Badge
              variant={rota.situacao === "falhando" ? "destructive" : "outline"}
            >
              {SITUACAO[rota.situacao] ?? rota.situacao}
            </Badge>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="ml-auto"
              disabled={!rota.ativo || acao.isPending}
              aria-label={`Testar rota ${rota.destino}`}
              onClick={() =>
                acao.mutate({ acao: "testar_rota", destino: rota.destino })
              }
            >
              Testar rota
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Último teste: {quando(rota.ultimo_teste_em)} · última entrega real:{" "}
            {quando(rota.ultima_entrega_real_em)}
          </p>
          {rota.ultimo_teste_erro && (
            <p className="text-xs text-destructive">{rota.ultimo_teste_erro}</p>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Distingue o destino que já entregou do que nunca foi testado. */
export function SaudeDasRotasPanel() {
  const { data: rotas, isLoading, error, refetch } = useSaudeDasRotas();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Route className="h-4 w-4 text-primary" />
          Saúde das rotas
        </CardTitle>
        <CardDescription>
          O teste envia um aviso sem efeito de negócio; o resultado aparece em
          instantes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <ErrorState
            title="Não foi possível ler as rotas"
            description={(error as Error).message}
            onRetry={() => void refetch()}
          />
        )}
        {isLoading && (
          <p className="text-sm text-muted-foreground">Carregando rotas...</p>
        )}
        {rotas && <Rotas rotas={rotas} />}
      </CardContent>
    </Card>
  );
}
