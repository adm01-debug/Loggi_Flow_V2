/**
 * Etapa 198: tabela de comparacao por versao dentro do painel de navegacao.
 * Uma linha por etapa marcada na linha de base: semana antes × semana depois.
 */
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
          <Table>
            <TableHeader>
              <TableRow>
                {COLUNAS.map((coluna) => (
                  <TableHead key={coluna} className="text-xs">{coluna}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {comparacoes.map((linha) => (
                <TableRow key={linha.etapa}>
                  <TableCell className="text-xs font-medium">{linha.etapa}</TableCell>
                  <TableCell className="text-xs">{formatarDia(linha.marcoEm)}</TableCell>
                  <TableCell><BadgeVariacao valor={variacao(linha.antes.voltar, linha.depois.voltar)} /></TableCell>
                  <TableCell><BadgeVariacao valor={variacao(linha.antes.repeticaoDeClique, linha.depois.repeticaoDeClique)} /></TableCell>
                  <TableCell><BadgeVariacao valor={variacao(linha.antes.erroDeCampo, linha.depois.erroDeCampo)} /></TableCell>
                  <TableCell><BadgeVariacao valor={variacao(linha.antes.pessoas, linha.depois.pessoas)} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <p className="text-xs text-muted-foreground mt-3">
          Queda em Voltar, clique repetido e erro de campo e o sinal esperado depois da
          correcao. Aumento em Pessoas pode ser mais gente usando, nao regressao.
        </p>
      </CardContent>
    </Card>
  );
}
