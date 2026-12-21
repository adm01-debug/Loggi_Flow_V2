/**
 * Etapa 196: painel de navegacao. Le `telemetry_logs` categoria `navegacao`,
 * mostra os seis indicadores da etapa 195 e separa celular de computador.
 * A semana atual aparece ao lado da anterior para dar a leitura de tendencia.
 */
import { useMemo, useState } from "react";
import { AlertCircle, Loader2, RotateCw, Smartphone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { FLUXOS } from "./indicadores";
import {
  calcularIndicadores,
  eventosEntre,
  type IndicadoresCalculados,
  type TipoDispositivo,
} from "./calcularIndicadores";
import { useEventosNavegacao } from "./useEventosNavegacao";
import { LinhaDeBaseNavegacao } from "./LinhaDeBaseNavegacao";
import { ComparacaoPorEtapa } from "./ComparacaoPorEtapa";
import { useMarcosNavegacao } from "./useMarcosNavegacao";
import { ComentariosConfusao } from "./ComentariosConfusao";
import { WebVitalsPorRota } from "./WebVitalsPorRota";

const DISPOSITIVOS: TipoDispositivo[] = ["celular", "computador"];

function tituloDoFluxo(id: string): string {
  return FLUXOS.find((fluxo) => fluxo.id === id)?.titulo ?? id;
}

function Numero({ valor, anterior }: { valor: number; anterior: number }) {
  const variacao = anterior === 0 ? null : Math.round(((valor - anterior) / anterior) * 100);
  return (
    <span className="flex items-baseline gap-2 tabular-nums">
      <span className="text-2xl font-semibold">{valor}</span>
      {variacao !== null && (
        <Badge variant={variacao > 0 ? "destructive" : "secondary"} className="text-[10px]">
          {variacao > 0 ? "+" : ""}{variacao}%
        </Badge>
      )}
    </span>
  );
}

function BlocoVazio({ linhas }: { linhas: number }) {
  if (linhas > 0) return null;
  return <p className="text-xs text-muted-foreground py-3">Sem eventos no periodo.</p>;
}

interface TabelaProps {
  titulo: string;
  pergunta: string;
  colunas: string[];
  linhas: string[][];
}

function prioridadeColuna(posicao: number): 1 | 2 | 3 {
  if (posicao === 0) return 1;
  if (posicao === 1) return 2;
  return 3;
}

function TabelaIndicador({ titulo, pergunta, colunas, linhas }: TabelaProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{titulo}</CardTitle>
        <p className="text-xs text-muted-foreground">{pergunta}</p>
      </CardHeader>
      <CardContent>
        <BlocoVazio linhas={linhas.length} />
        {linhas.length > 0 && (
          <ResponsiveTable
            data={linhas.map((celulas, indice) => ({ id: String(indice), celulas }))}
            keyExtractor={(linha) => linha.id}
            ariaLabel={titulo}
            columns={colunas.map((coluna, posicao) => ({
              key: `c${posicao}`,
              header: coluna,
              priority: prioridadeColuna(posicao),
              mobileLabel: posicao === 0 ? undefined : coluna,
              className: posicao === 0 ? "text-xs" : "text-xs tabular-nums",
              render: (linha: { id: string; celulas: string[] }) => linha.celulas[posicao],
            }))}
          />
        )}
      </CardContent>
    </Card>
  );
}

function linhasVoltar(calc: IndicadoresCalculados): string[][] {
  return calc.voltarPorTela.map((linha) => [
    linha.tela,
    linha.origem,
    String(linha.total),
    String(linha.pessoas),
  ]);
}

function linhasAbandono(calc: IndicadoresCalculados): string[][] {
  return calc.abandonoPorEtapa
    .filter((linha) => linha.chegaram > 0)
    .map((linha) => [
      tituloDoFluxo(linha.fluxo),
      String(linha.etapa) + " · " + linha.tela,
      String(linha.chegaram),
      String(linha.avancaram),
      linha.abandonoPct + "%",
    ]);
}

function linhasTempo(calc: IndicadoresCalculados): string[][] {
  return calc.tempoPrimeiraAcao.map((linha) => [
    linha.tela,
    String(linha.mediaSegundos) + "s",
    String(linha.pessoas),
  ]);
}

function linhasRepeticao(calc: IndicadoresCalculados): string[][] {
  return calc.repeticaoDeClique.map((linha) => [
    linha.tela,
    linha.elemento,
    linha.rotulo,
    String(linha.repeticoes),
  ]);
}

function linhasErro(calc: IndicadoresCalculados): string[][] {
  return calc.erroPorCampo.map((linha) => [
    tituloDoFluxo(linha.fluxo),
    linha.campo,
    String(linha.erros),
    String(linha.pessoas),
  ]);
}

function linhasConclusao(calc: IndicadoresCalculados): string[][] {
  return calc.conclusaoPorFluxo
    .filter((linha) => linha.entraram > 0)
    .map((linha) => [
      tituloDoFluxo(linha.fluxo),
      String(linha.entraram),
      String(linha.concluiram),
      Math.round((linha.concluiram / linha.entraram) * 100) + "%",
    ]);
}

const TABELAS: {
  titulo: string;
  pergunta: string;
  colunas: string[];
  linhas: (calc: IndicadoresCalculados) => string[][];
}[] = [
  {
    titulo: "Uso do Voltar por tela",
    pergunta: "Em que telas as pessoas voltam mais, e por qual controle?",
    colunas: ["Tela", "Controle", "Voltar", "Pessoas"],
    linhas: linhasVoltar,
  },
  {
    titulo: "Abandono por etapa",
    pergunta: "Onde cada fluxo perde a pessoa entre uma etapa e a seguinte?",
    colunas: ["Fluxo", "Etapa", "Chegaram", "Avancaram", "Abandono"],
    linhas: linhasAbandono,
  },
  {
    titulo: "Tempo ate a primeira acao",
    pergunta: "Quanto tempo a pessoa gasta so olhando a tela antes de agir?",
    colunas: ["Tela", "Media", "Acoes"],
    linhas: linhasTempo,
  },
  {
    titulo: "Repeticao de clique",
    pergunta: "Onde a pessoa clica de novo porque o primeiro clique nao respondeu?",
    colunas: ["Tela", "Elemento", "Rotulo", "Repeticoes"],
    linhas: linhasRepeticao,
  },
  {
    titulo: "Erro de formulario por campo",
    pergunta: "Quais campos barram a conclusao dos formularios?",
    colunas: ["Fluxo", "Campo", "Erros", "Pessoas"],
    linhas: linhasErro,
  },
  {
    titulo: "Conclusao por fluxo",
    pergunta: "De quem entra no fluxo, quantos chegam ao fim?",
    colunas: ["Fluxo", "Entraram", "Concluiram", "Taxa"],
    linhas: linhasConclusao,
  },
];

export function NavegacaoIndicadores() {
  const { eventos, carregando, erro, atualizadoEm, recarregar } = useEventosNavegacao();
  const { marcos } = useMarcosNavegacao();
  const [dispositivo, setDispositivo] = useState<TipoDispositivo | "todos">("todos");

  const atual = useMemo(
    () => eventosEntre(eventos, 0, 7).filter((evento) =>
      dispositivo === "todos" || evento.dispositivo === dispositivo),
    [eventos, dispositivo],
  );
  const anterior = useMemo(
    () => eventosEntre(eventos, 7, 14).filter((evento) =>
      dispositivo === "todos" || evento.dispositivo === dispositivo),
    [eventos, dispositivo],
  );

  const calcAtual = useMemo(() => calcularIndicadores(atual), [atual]);
  const calcAnterior = useMemo(() => calcularIndicadores(anterior), [anterior]);

  if (carregando && eventos.length === 0) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-10 justify-center">
        <Loader2 className="h-4 w-4 animate-spin" />
        Carregando indicadores de navegacao…
      </div>
    );
  }

  if (erro) {
    return (
      <div className="flex flex-col gap-3 p-4 rounded-lg border border-destructive/30 bg-destructive/5">
        <p className="flex items-center gap-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" />
          Nao foi possivel carregar os eventos de navegacao: {erro}
        </p>
        <Button size="sm" variant="outline" onClick={() => void recarregar()}>
          <RotateCw className="h-3.5 w-3.5 mr-1.5" />
          Tentar de novo
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={dispositivo === "todos" ? "default" : "outline"}
          onClick={() => setDispositivo("todos")}
        >
          Tudo
        </Button>
        {DISPOSITIVOS.map((tipo) => (
          <Button
            key={tipo}
            size="sm"
            variant={dispositivo === tipo ? "default" : "outline"}
            onClick={() => setDispositivo(tipo)}
          >
            <Smartphone className="h-3.5 w-3.5 mr-1.5" />
            {tipo === "celular" ? "Celular" : "Computador"}
          </Button>
        ))}
        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => void recarregar()}>
          <RotateCw className="h-3.5 w-3.5 mr-1.5" />
          Atualizar
        </Button>
        {atualizadoEm && (
          <span className="text-xs text-muted-foreground">
            {atualizadoEm.toLocaleTimeString("pt-BR")}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {(["celular", "computador"] as TipoDispositivo[]).map((tipo) => (
          <Card key={tipo}>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {tipo === "celular" ? "Celular" : "Computador"} · semana atual
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <Numero
                valor={calcAtual.porDispositivo[tipo].pessoas}
                anterior={calcAnterior.porDispositivo[tipo].pessoas}
              />
              <p className="text-xs text-muted-foreground">
                {calcAtual.porDispositivo[tipo].eventos} eventos ·{" "}
                {calcAtual.porDispositivo[tipo].telas} telas
              </p>
            </CardContent>
          </Card>
        ))}
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Semana anterior
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <Numero
              valor={calcAnterior.porDispositivo.celular.pessoas + calcAnterior.porDispositivo.computador.pessoas}
              anterior={0}
            />
            <p className="text-xs text-muted-foreground">
              {anterior.length} eventos entre 7 e 14 dias atras
            </p>
          </CardContent>
        </Card>
      </div>

      <LinhaDeBaseNavegacao calc={calcAtual} />

      <ComparacaoPorEtapa eventos={eventos} marcos={marcos} />

      <WebVitalsPorRota />

      <ComentariosConfusao />

      <div className="grid gap-4 lg:grid-cols-2">
        {TABELAS.map((tabela) => (
          <TabelaIndicador
            key={tabela.titulo}
            titulo={tabela.titulo}
            pergunta={tabela.pergunta}
            colunas={tabela.colunas}
            linhas={tabela.linhas(calcAtual)}
          />
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Fonte: `telemetry_logs` (categoria navegacao · ultimos {atual.length + anterior.length} eventos de 14 dias).
        Comparacao: semana atual × semana anterior.
      </p>
    </div>
  );
}
