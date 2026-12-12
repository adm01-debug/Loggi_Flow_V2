import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Loader2, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import {
  INDICADORES,
  METAS_COBERTURA,
  ROTULO_COBERTURA,
  agregaCobertura,
  abaixoDaMeta,
  type EnvioParaCobertura,
} from "@/lib/rodonaves/coberturaDados";

/** Teto da amostra: a tela mede o ciclo recente, nao o historico inteiro. */
const LIMITE_ENVIOS = 5000;

interface LinhaBruta {
  protocolo: string | null;
  transportadoras: { nome: string } | null;
  entregas: {
    chave_nfe: string | null;
    comprovante_entrega_url: string | null;
    valor_frete: number | null;
  } | null;
}

const corDoPercentual = (valor: number | null, indicador: (typeof INDICADORES)[number]) => {
  if (valor === null) return "bg-muted text-muted-foreground";
  if (abaixoDaMeta(valor, indicador)) {
    return "bg-amber-500/15 text-amber-600 border-amber-500/30";
  }
  return "bg-emerald-500/15 text-emerald-600 border-emerald-500/30";
};

/**
 * Etapa 195 — painel de cobertura de dados por transportadora.
 *
 * Responde "quanto do ciclo esta automatizado": protocolo, chave NF-e,
 * comprovante e frete cobrado sobre os envios reais. Cada indicador e comparado
 * com a meta; abaixo dela o numero fica ambar, nunca verde.
 */
export function RTECoberturaDadosPanel() {
  const { data: envios = [], isLoading, error } = useQuery({
    queryKey: ["rte-cobertura-dados"],
    queryFn: async (): Promise<EnvioParaCobertura[]> => {
      const { data, error: falha } = await supabase
        .from("envios_transportadora")
        .select(
          "protocolo, transportadoras(nome), entregas(chave_nfe, comprovante_entrega_url, valor_frete)",
        )
        .is("deleted_at", null)
        .is("cancelado_em", null)
        .order("updated_at", { ascending: false })
        .limit(LIMITE_ENVIOS);
      if (falha) throw falha;
      return ((data ?? []) as unknown as LinhaBruta[])
        .filter((linha) => Boolean(linha.entregas))
        .map((linha) => ({
          transportadora: linha.transportadoras?.nome ?? "Sem transportadora",
          protocolo: linha.protocolo,
          chaveNfe: linha.entregas?.chave_nfe ?? null,
          comprovanteUrl: linha.entregas?.comprovante_entrega_url ?? null,
          valorFrete: linha.entregas?.valor_frete ?? null,
        }));
    },
  });

  const resumo = useMemo(() => agregaCobertura(envios), [envios]);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Medindo cobertura de dados...
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-6 flex items-start gap-2 text-sm">
          <AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
          <span>Nao foi possivel medir a cobertura: {(error as Error).message}</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary" />
          Cobertura de dados
          <Badge variant="outline" className="text-[10px]">
            {resumo.total} envios
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {resumo.total === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum envio registrado ainda — nada a medir.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {INDICADORES.map((indicador) => {
                const valor = resumo.percentuais[indicador];
                return (
                  <div key={indicador} className="rounded-lg border border-border/60 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      {ROTULO_COBERTURA[indicador]}
                    </p>
                    <p className="text-xl font-semibold">
                      {valor === null ? "—" : `${valor}%`}
                    </p>
                    <Badge variant="outline" className={`text-[10px] ${corDoPercentual(valor, indicador)}`}>
                      meta {METAS_COBERTURA[indicador]}%
                    </Badge>
                  </div>
                );
              })}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Transportadora</th>
                    <th className="py-2 pr-3 font-medium">Envios</th>
                    {INDICADORES.map((indicador) => (
                      <th key={indicador} className="py-2 pr-3 font-medium">
                        {ROTULO_COBERTURA[indicador]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {resumo.linhas.map((linha) => (
                    <tr key={linha.transportadora} className="border-t border-border/40">
                      <td className="py-2 pr-3">{linha.transportadora}</td>
                      <td className="py-2 pr-3 tabular-nums">{linha.total}</td>
                      {INDICADORES.map((indicador) => {
                        const valor = linha.percentuais[indicador];
                        return (
                          <td key={indicador} className="py-2 pr-3">
                            <Badge
                              variant="outline"
                              className={`text-[10px] tabular-nums ${corDoPercentual(valor, indicador)}`}
                            >
                              {valor === null ? "—" : `${valor}%`}
                            </Badge>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Base: envios nao cancelados (ultimos {LIMITE_ENVIOS}). Frete cobrado so conta valor acima de zero.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
