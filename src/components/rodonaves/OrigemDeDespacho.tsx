import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Loader2, MapPin } from "lucide-react";
import { origemCompleta, type OrigemFrete } from "@/lib/rodonaves/origens";
import { useOrigensDespacho } from "@/hooks/logistics/useCadastrosCotacao";
import {
  recomendarOrigem,
  type OrigemCotada,
} from "@/lib/origemDeDespacho";

/** Etapa 160: mesma carga cotada a partir de cada origem cadastrada. */
export interface ParamsComparacaoOrigem {
  cepDestino: string;
  peso: number;
  volumes: number;
  valorMercadoria: number;
  documentoDestinatario?: string;
}

export interface CotacaoPorOrigem {
  success?: boolean;
  data?: {
    Valor?: number;
    ValorFrete?: number;
    PrazoEntrega?: number;
    PrazoPJ?: number;
  };
}

export interface ParametrosCotacaoOrigem {
  cepOrigem: string;
  cepDestino: string;
  peso: number;
  volumes: number;
  valorMercadoria: number;
  cnpjRemetente: string;
  documentoDestinatario?: string;
}

interface Props {
  params: ParamsComparacaoOrigem;
  cotar: (p: ParametrosCotacaoOrigem) => Promise<CotacaoPorOrigem>;
}

const reais = (valor: number | null) =>
  valor === null ? "—" : valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function cotarUmaOrigem(
  origem: OrigemFrete,
  params: ParamsComparacaoOrigem,
  cotar: Props["cotar"],
): Promise<OrigemCotada> {
  if (!origemCompleta(origem)) {
    return Promise.resolve({
      id: origem.id,
      nome: origem.nome,
      custo: null,
      prazoDias: null,
      erro: "origem incompleta: cadastre CEP e CNPJ",
    });
  }
  return cotar({
    cepOrigem: origem.cep,
    cepDestino: params.cepDestino,
    peso: params.peso,
    volumes: params.volumes,
    valorMercadoria: params.valorMercadoria,
    cnpjRemetente: origem.cnpj,
    documentoDestinatario: params.documentoDestinatario,
  })
    .then((resposta) => {
      const dados = resposta.data;
      const custo = dados?.ValorFrete ?? dados?.Valor ?? null;
      const prazo = dados?.PrazoEntrega ?? dados?.PrazoPJ ?? null;
      return {
        id: origem.id,
        nome: origem.nome,
        custo: typeof custo === "number" ? custo : null,
        prazoDias: typeof prazo === "number" ? prazo : null,
        erro: resposta.success === false ? "a RTE recusou a cotacao" : undefined,
      } satisfies OrigemCotada;
    })
    .catch((erro: unknown) => ({
      id: origem.id,
      nome: origem.nome,
      custo: null,
      prazoDias: null,
      erro: erro instanceof Error ? erro.message : "falha na cotacao",
    }));
}

export function OrigemDeDespacho({ params, cotar }: Props) {
  const { origens } = useOrigensDespacho();
  const [resultado, setResultado] = useState<OrigemCotada[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroGeral, setErroGeral] = useState<string | null>(null);

  const podeComparar = params.cepDestino.replace(/\D/g, "").length === 8;

  async function comparar() {
    setCarregando(true);
    setErroGeral(null);
    try {
      const cotadas = await Promise.all(
        origens.map((origem) => cotarUmaOrigem(origem, params, cotar)),
      );
      setResultado(cotadas);
    } catch (erro) {
      setErroGeral(erro instanceof Error ? erro.message : "falha ao comparar origens");
    } finally {
      setCarregando(false);
    }
  }

  const recomendacao = resultado ? recomendarOrigem(resultado) : null;
  const vencedoraId = recomendacao?.melhor?.id ?? null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <MapPin className="w-4 h-4" />
          De onde despachar
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Cota a mesma carga saindo de cada origem cadastrada e indica a mais
          barata dentro do prazo.
        </p>
        <Button
          size="sm"
          onClick={comparar}
          disabled={carregando || !podeComparar}
          title={podeComparar ? undefined : "Informe o CEP de destino para comparar"}
        >
          {carregando ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : null}
          Comparar origens
        </Button>
        {erroGeral ? <p className="text-xs text-destructive">{erroGeral}</p> : null}
        {recomendacao && recomendacao.melhor === null ? (
          <p className="text-xs text-muted-foreground">
            Nenhuma origem conseguiu cotar. Confira o cadastro em Origens.
          </p>
        ) : null}
        {recomendacao ? (
          <ResponsiveTable
            ariaLabel="Cotação da mesma carga por origem de despacho"
            data={recomendacao.origens}
            keyExtractor={(origem) => origem.id}
            columns={[
              {
                key: "origem",
                header: "Origem",
                priority: 1,
                render: (origem) => (
                  <>
                    {origem.nome}
                    {origem.id === vencedoraId ? (
                      <Badge variant="default" className="ml-2">
                        despachar daqui
                      </Badge>
                    ) : null}
                  </>
                ),
              },
              {
                key: "frete",
                header: "Frete",
                priority: 1,
                className: "text-right",
                headClassName: "text-right",
                render: (origem) => reais(origem.custo),
              },
              {
                key: "prazo",
                header: "Prazo",
                priority: 2,
                className: "text-right",
                headClassName: "text-right",
                render: (origem) =>
                  origem.prazoDias === null ? "—" : `${origem.prazoDias} dia(s)`,
              },
              {
                key: "situacao",
                header: "Situação",
                priority: 2,
                render: (origem) => origem.motivo,
              },
            ]}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}
