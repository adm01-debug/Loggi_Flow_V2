import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Calculator, Download } from "lucide-react";
import { useRodonavesTracking } from "@/hooks/logistics/useRodonavesTracking";
import { canDispatch, dispatchBlockReason } from "@/lib/rodonaves";
import { origemPadrao } from "@/lib/rodonaves/origens";
import {
  executarLote,
  paraCsvLote,
  parseLoteCsv,
  type LinhaDoLote,
  type ResultadoDoLote,
} from "@/lib/rodonaves/loteCotacao";

/**
 * Etapa 050 — cotação em lote por CSV.
 *
 * O item da fila (etapa 033) segue aberto: a fila pgmq ainda não existe no
 * banco. Até lá o lote roda no navegador com concorrência limitada, que já
 * evita travar a tela em dezenas de pedidos.
 */
export function RTELoteCotacao() {
  const rte = useRodonavesTracking();
  const [csv, setCsv] = useState("");
  const [linhas, setLinhas] = useState<LinhaDoLote[]>([]);
  const [errosDeLeitura, setErrosDeLeitura] = useState<string[]>([]);
  const [resultados, setResultados] = useState<ResultadoDoLote[]>([]);
  const [executando, setExecutando] = useState(false);
  const [progresso, setProgresso] = useState(0);
  const [concorrencia, setConcorrencia] = useState("3");

  const origem = origemPadrao();
  const cepOrigem = (origem?.cep ?? "").replace(/\D/g, "");
  const permitido = canDispatch("quotation");
  const motivo = dispatchBlockReason("quotation") ?? undefined;

  const lerCsv = useCallback((texto: string) => {
    const leitura = parseLoteCsv(texto);
    setLinhas(leitura.linhas);
    setErrosDeLeitura(leitura.erros);
    setResultados([]);
    setProgresso(0);
    if (leitura.linhas.length === 0) {
      toast.error(
        leitura.erros[0] ?? "Nenhuma linha válida encontrada no CSV.",
      );
    } else {
      toast.success(`${leitura.linhas.length} pedido(s) prontos para cotar.`);
    }
  }, []);

  const carregarArquivo = useCallback(
    (arquivo: File | null) => {
      if (!arquivo) return;
      const leitor = new FileReader();
      leitor.onload = () => {
        const texto = String(leitor.result ?? "");
        setCsv(texto);
        lerCsv(texto);
      };
      leitor.onerror = () => toast.error("Não foi possível ler o arquivo.");
      leitor.readAsText(arquivo, "utf-8");
    },
    [lerCsv],
  );

  const cotar = useCallback(async () => {
    if (!permitido) {
      toast.error(motivo ?? "Cotação indisponível.");
      return;
    }
    if (!cepOrigem) {
      toast.error(
        "Configure a origem (CEP) na aba Gerar TMS antes de cotar em lote.",
      );
      return;
    }
    if (linhas.length === 0) {
      toast.error("Carregue um CSV com pedidos.");
      return;
    }
    const limite = Number.parseInt(concorrencia, 10);
    setExecutando(true);
    setProgresso(0);
    setResultados([]);
    try {
      const saida = await executarLote(
        linhas,
        async (linha) => {
          const resposta = await rte.cotarEmLote({
            cepOrigem,
            cepDestino: linha.cepDestino,
            peso: linha.peso,
            volumes: linha.volumes,
            valorMercadoria: linha.valorMercadoria,
            cnpjRemetente: (origem?.cnpj ?? "").replace(/\D/g, "") || undefined,
            documentoDestinatario: linha.documentoDestinatario,
          });
          return resposta;
        },
        {
          concorrencia: Number.isFinite(limite) ? limite : 3,
          aoProgredir: setProgresso,
        },
      );
      const consolidado: ResultadoDoLote[] = saida.map((item) => {
        const dados = item.resultado?.data;
        return {
          referencia: item.item.referencia,
          cepDestino: item.item.cepDestino,
          peso: item.item.peso,
          frete: typeof dados?.Valor === "number" ? dados.Valor : null,
          prazo: typeof dados?.PrazoEntrega === "number"
            ? dados.PrazoEntrega
            : null,
          cubado: dados?.Cubado === true,
          erro:
            item.erro ?? item.resultado?.error ?? null,
        };
      });
      setResultados(consolidado);
      const falhas = consolidado.filter((linha) => linha.erro).length;
      if (falhas > 0) {
        toast.warning(
          `${consolidado.length - falhas} cotados, ${falhas} com erro.`,
        );
      } else {
        toast.success(`${consolidado.length} pedido(s) cotados.`);
      }
    } finally {
      setExecutando(false);
    }
  }, [cepOrigem, concorrencia, linhas, motivo, origem, permitido, rte]);

  const exportar = useCallback(() => {
    if (resultados.length === 0) return;
    const blob = new Blob([paraCsvLote(resultados)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cotacoes-lote-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }, [resultados]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Cole ou envie um CSV com as colunas <code>cep_destino</code> e{" "}
        <code>peso</code> (obrigatórias), mais <code>referencia</code>,{" "}
        <code>volumes</code>, <code>valor_mercadoria</code> e{" "}
        <code>documento_destinatario</code> (opcionais). A cotação sai da
        origem padrão configurada.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <Label>Arquivo CSV</Label>
          <Input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => carregarArquivo(e.target.files?.[0] ?? null)}
          />
        </div>
        <div className="space-y-1">
          <Label>Cotações simultâneas</Label>
          <Input
            type="number"
            min={1}
            max={8}
            value={concorrencia}
            onChange={(e) => setConcorrencia(e.target.value)}
          />
        </div>
      </div>
      <div className="space-y-1">
        <Label>Conteúdo do CSV</Label>
        <textarea
          className="min-h-[120px] w-full rounded-md border bg-background p-2 font-mono text-xs"
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          onBlur={() => csv.trim() && lerCsv(csv)}
          placeholder="referencia,cep_destino,peso,volumes\n1001,01310100,12.5,1"
        />
      </div>
      {errosDeLeitura.length > 0 && (
        <ul className="list-disc pl-5 text-xs text-destructive">
          {errosDeLeitura.map((erro) => (
            <li key={erro}>{erro}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={!permitido || executando || linhas.length === 0}
          title={motivo}
          onClick={cotar}
        >
          <Calculator className="mr-2 h-4 w-4" />
          {executando
            ? `Cotando ${progresso}/${linhas.length}`
            : `Cotar ${linhas.length || ""} pedido(s)`}
        </Button>
        <Button
          variant="outline"
          disabled={resultados.length === 0}
          onClick={exportar}
        >
          <Download className="mr-2 h-4 w-4" />
          Exportar CSV
        </Button>
        {!cepOrigem && (
          <span className="text-xs text-destructive">
            Origem sem CEP: configure na aba Gerar TMS.
          </span>
        )}
      </div>
      {resultados.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                <th className="py-1">Referência</th>
                <th className="py-1">CEP destino</th>
                <th className="py-1">Peso</th>
                <th className="py-1">Frete</th>
                <th className="py-1">Prazo</th>
                <th className="py-1">Cubado</th>
                <th className="py-1">Erro</th>
              </tr>
            </thead>
            <tbody>
              {resultados.map((linha) => (
                <tr key={`${linha.referencia}-${linha.cepDestino}`} className="border-b">
                  <td className="py-1">{linha.referencia}</td>
                  <td className="py-1">{linha.cepDestino}</td>
                  <td className="py-1">{linha.peso}</td>
                  <td className="py-1">
                    {linha.frete === null
                      ? "—"
                      : linha.frete.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                  </td>
                  <td className="py-1">
                    {linha.prazo === null ? "—" : `${linha.prazo} dia(s)`}
                  </td>
                  <td className="py-1">{linha.cubado ? "sim" : "não"}</td>
                  <td className="py-1 text-destructive">{linha.erro ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        A execução pela fila pgmq (etapa 033) substitui esta rodada no
        navegador quando a fila existir; a exportação e o CSV não mudam.
      </p>
    </div>
  );
}
