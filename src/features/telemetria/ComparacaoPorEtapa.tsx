/**
 * Etapa 198: tabela de comparacao por versao dentro do painel de navegacao.
 * Uma linha por etapa marcada na linha de base: semana antes × semana depois.
 */
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import type { EventoNavegacaoBruto } from "./calcularIndicadores";
import { compararEtapas, variacao, type Variacao } from "./comparacaoEtapas";
import type { MarcoNavegacao } from "./marcos";

const COLUNAS = [
  "Etapa",
  "Registrado",
  "Voltar",
  "Clique repetido",
  "Erro de campo",
  "Pessoas",
];

function BadgeVariacao({ valor }: { valor: Variacao }) {
  if (valor.pct === null) {
    return <span className="text-xs tabular-nums">{valor.depois} (sem base)</span>;
  }
  return (
    <span className="flex items-baseline gap-1.5 tabular-nums text-xs">
      <span>{valor.antes} → {valor.depois}</span>
      <Badge variant={valor.pct > 0 ? "destructive" : "secondary"} className="text-[10px]">
        {valor.pct > 0 ? "+" : ""}{valor.pct}%
      </Badge>
    </span>
  );
}

function formatarDia(iso: string): string {
  const data = new Date(iso);
  return Number.isNaN(data.getTime())
    ? "-"
    : data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

export function ComparacaoPorEtapa({
  eventos,
  marcos,
}: {
  eventos: EventoNavegacaoBruto[];
  marcos: MarcoNavegacao[];
}) {
  const comparacoes = compararEtapas(eventos, marcos);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Comparacao por versao</CardTitle>
        <p className="text-xs text-muted-foreground">
          Semana antes × semana depois de cada etapa marcada na linha de base. So
          aparece apos a semana seguinte ao marco fechar.
        </p>
      </CardHeader>
      <CardContent>
        {comparacoes.length === 0 ? (
          <p className="text-xs text-muted-foreground py-3">
            Nenhuma etapa marcada ainda. Registre uma linha de base para medir o efeito
            da proxima entrega.
          </p>
        ) : (
          <ResponsiveTable
            data={comparacoes}
            keyExtractor={(linha) => linha.etapa}
            ariaLabel="Comparacao por versao dos indicadores de navegacao"
            columns={[
              { key: "etapa", header: COLUNAS[0], priority: 1, className: "text-xs font-medium", render: (linha) => linha.etapa },
              { key: "marco", header: COLUNAS[1], priority: 2, mobileLabel: COLUNAS[1], className: "text-xs", render: (linha) => formatarDia(linha.marcoEm) },
              { key: "voltar", header: COLUNAS[2], priority: 1, render: (linha) => <BadgeVariacao valor={variacao(linha.antes.voltar, linha.depois.voltar)} /> },
              { key: "repeticao", header: COLUNAS[3], priority: 2, mobileLabel: COLUNAS[3], render: (linha) => <BadgeVariacao valor={variacao(linha.antes.repeticaoDeClique, linha.depois.repeticaoDeClique)} /> },
              { key: "erro", header: COLUNAS[4], priority: 2, mobileLabel: COLUNAS[4], render: (linha) => <BadgeVariacao valor={variacao(linha.antes.erroDeCampo, linha.depois.erroDeCampo)} /> },
              { key: "pessoas", header: COLUNAS[5], priority: 3, mobileLabel: COLUNAS[5], render: (linha) => <BadgeVariacao valor={variacao(linha.antes.pessoas, linha.depois.pessoas)} /> },
            ]}
          />
        )}
        <p className="text-xs text-muted-foreground mt-3">
          Queda em Voltar, clique repetido e erro de campo e o sinal esperado depois da
          correcao. Aumento em Pessoas pode ser mais gente usando, nao regressao.
        </p>
      </CardContent>
    </Card>
  );
}
