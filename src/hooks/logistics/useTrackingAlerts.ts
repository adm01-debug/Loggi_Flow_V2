import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import { useServerPagination } from "@/hooks/common/useServerPagination";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";

/**
 * Alertas de rastreamento (`rastreamento_alertas`) — leitura e baixa.
 *
 * Três lugares gravam nesta tabela e **nenhum lia**:
 * - `supabase/functions/lalamove-webhook/index.ts:238` — pedido cancelado/expirado
 *   (`severity: "high"`);
 * - `supabase/functions/lalamove-webhook/index.ts:253` — evento de webhook não tratado
 *   (`severity: "medium"`), onde o comentário da própria edge diz "registra o alerta
 *   para alguém ver";
 * - `src/hooks/logistics/useLalamoveTracking.tsx:237` — alertas gerados na tela de
 *   rastreamento.
 *
 * A tabela tem `resolved` / `resolved_at` e duas policies de UPDATE
 * (`Authenticated users can update tracking alerts` e a de admin): o fluxo de baixa
 * foi desenhado no banco e nunca chegou à tela. Era funcionalidade pela metade —
 * grava e resolve existem, ver e dar baixa não existiam.
 *
 * Colunas conferidas em `docs/contexto/supabase/tables/public/rastreamento_alertas.md`
 * (coleta de 2026-12-06): id, lalamove_order_id, coleta_id, alert_type, severity,
 * message, latitude, longitude, resolved, resolved_at, created_at.
 *
 * Leitura liberada por `Authenticated users can view tracking alerts`
 * (SELECT, `auth.uid() IS NOT NULL`); baixa por `Authenticated users can update
 * tracking alerts` (UPDATE, mesma condição) — nenhum DDL foi preciso.
 */

export interface AlertaRastreamento {
  id: string;
  criadoEm: string;
  pedidoLalamove: string;
  coletaId: string | null;
  tipo: string;
  severidade: string;
  mensagem: string;
  resolvido: boolean;
  resolvidoEm: string | null;
  /** Só quando a edge/tela gravou coordenada; `null` quando faltou. */
  latitude: number | null;
  longitude: number | null;
}

/** "abertos" é o padrão: alerta já resolvido não muda decisão. */
export type FiltroAlerta = "abertos" | "todos";

const COLUNAS =
  "id, lalamove_order_id, coleta_id, alert_type, severity, message, latitude, longitude, resolved, resolved_at, created_at";

/**
 * `severity` não tem enum nem CHECK no banco (lacuna registrada em
 * `docs/contexto/regras/11-GLOSSARIO-E-LACUNAS.md`). Os gravadores usam "high" e
 * "medium"; qualquer outro valor é exibido como veio, sem ser reclassificado.
 */
export const SEVERIDADE_ALTA = "high";

interface LinhaAlerta {
  id: string;
  lalamove_order_id: string | null;
  coleta_id: string | null;
  alert_type: string;
  severity: string;
  message: string;
  latitude: number | null;
  longitude: number | null;
  resolved: boolean | null;
  resolved_at: string | null;
  created_at: string;
}

function numero(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) return valor;
  if (typeof valor === "string" && valor.trim() !== "") {
    const convertido = Number(valor);
    return Number.isFinite(convertido) ? convertido : null;
  }
  return null;
}

export function mapearAlerta(linha: LinhaAlerta): AlertaRastreamento {
  return {
    id: linha.id,
    criadoEm: linha.created_at,
    // A edge grava `lalamove_order_id: data?.orderId ?? null` no evento desconhecido,
    // então a coluna NOT NULL pode chegar como string vazia; a tela precisa de um rótulo.
    pedidoLalamove: linha.lalamove_order_id?.trim()
      ? linha.lalamove_order_id
      : "sem nº de pedido",
    coletaId: linha.coleta_id,
    tipo: linha.alert_type,
    severidade: linha.severity,
    mensagem: linha.message,
    resolvido: linha.resolved === true,
    resolvidoEm: linha.resolved_at,
    latitude: numero(linha.latitude),
    longitude: numero(linha.longitude),
  };
}

export interface ContagensAlerta {
  abertos: number;
  abertosAltos: number;
}

/**
 * Página de alertas, contagem de abertos e ação de baixa.
 *
 * Segue o contrato de `src/hooks/common/useServerPagination.ts`: faixa `.range(from, to)`,
 * total de `{ count: "exact" }` e ordenação com desempate por `id` — a edge grava vários
 * alertas no mesmo instante e, sem o desempate, a faixa repete e some linha entre páginas.
 */
export function useTrackingAlerts(
  filtro: FiltroAlerta = "abertos",
  pageSize = 10,
) {
  const queryClient = useQueryClient();

  const buscarPagina = useCallback(
    async ({ from, to }: { from: number; to: number }) => {
      let query = supabase
        .from("rastreamento_alertas")
        .select(COLUNAS, { count: "exact" });
      // `resolved` é nullable com default false: linha antiga pode ter NULL, e
      // `.eq("resolved", false)` deixaria essa linha de fora. `.not(..., "is", true)`
      // pega false e NULL — alerta nunca baixado continua aparecendo.
      if (filtro === "abertos") query = query.not("resolved", "is", true);
      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to);
      return {
        data: (data ?? []) as unknown as LinhaAlerta[],
        count,
        error,
      };
    },
    [filtro],
  );

  const pagina = useServerPagination<LinhaAlerta>(
    ["rastreamento_alertas", { filtro }],
    buscarPagina,
    { pageSize },
  );

  const {
    data: contagens = { abertos: 0, abertosAltos: 0 },
    // Sem esta flag o default zerado viraria "nenhum alerta aberto" quando o que houve
    // foi erro na contagem — tela mentindo no único número que o dono lê.
    isError: contagensFalhou,
    refetch: recarregarContagens,
  } = useQuery({
    queryKey: ["rastreamento_alertas", "contagens"],
    queryFn: async (): Promise<ContagensAlerta> => {
      const [abertos, altos] = await Promise.all([
        supabase
          .from("rastreamento_alertas")
          .select("id", { count: "exact", head: true })
          .not("resolved", "is", true),
        supabase
          .from("rastreamento_alertas")
          .select("id", { count: "exact", head: true })
          .not("resolved", "is", true)
          .eq("severity", SEVERIDADE_ALTA),
      ]);
      if (abertos.error) throw abertos.error;
      if (altos.error) throw altos.error;
      return {
        abertos: abertos.count ?? 0,
        abertosAltos: altos.count ?? 0,
      };
    },
  });

  const recarregar = useCallback(async () => {
    await Promise.all([pagina.refetch(), recarregarContagens()]);
  }, [pagina, recarregarContagens]);

  /**
   * Baixa do alerta. O `resolved_at` é escrito pela tela porque não existe default
   * nem trigger para ele no banco — sem isto a linha fica resolvida sem dizer quando.
   */
  const darBaixa = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("rastreamento_alertas")
        .update(
          { resolved: true, resolved_at: new Date().toISOString() },
          { count: "exact" },
        )
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Dar baixa no alerta");
      return id;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["rastreamento_alertas"],
      });
    },
      onError: (e) => toast.error("Erro: " + descreverFalha(e, "dar baixa no alerta de rastreamento")),
});

  return {
    ...pagina,
    alertas: pagina.rows.map(mapearAlerta),
    contagens,
    contagensFalhou,
    recarregar,
    darBaixa: darBaixa.mutateAsync,
    baixaEmCurso: darBaixa.isPending,
    idEmBaixa: darBaixa.isPending ? (darBaixa.variables ?? null) : null,
    erroBaixa: darBaixa.error,
  };
}

export default useTrackingAlerts;
