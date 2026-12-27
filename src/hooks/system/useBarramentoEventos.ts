import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { textoDeFalha } from "@/lib/mensagensErro";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { invokeEdge } from "@/lib/edgeClient";

/**
 * Barramento de eventos (outbox/inbox) na UI.
 *
 * Medido em 2026-12-17 sobre `docs/contexto/supabase/` (snapshot do banco ao
 * vivo) e o código: as tabelas `outbox`, `outbox_entregas`, `evento_destinos`,
 * `evento_inbox` e `evento_publicacao_falha`, mais a view `evento_fila_saude`,
 * não tinham **nenhuma** referência em `src/` — só as duas edge functions
 * (`eventos-inbox`, `eventos-despachante`) escreviam nelas. Quem operava o
 * barramento não tinha tela: fila parada, evento morto e falha de publicação só
 * apareciam em SQL manual.
 *
 * As RPCs de operação (`eventos_reenfileirar`, `eventos_reenviar_janela`,
 * `eventos_reprocessar_entrada`) têm EXECUTE só para `service_role`; por isso as
 * ações passam pela edge `eventos-admin`, que exige papel `admin`.
 *
 * A LEITURA passa pela mesma edge, pelo mesmo motivo: medido no snapshot de
 * 2026-12-17, as cinco tabelas têm RLS habilitada e **zero policies**, e o único
 * grant — tabelas e view `evento_fila_saude` — é para `service_role`. Consultar
 * direto do navegador devolve erro de permissão em todos os painéis.
 */

export interface FilaDeDestino {
  destino: string;
  ativo: boolean;
  pendentes: number;
  comErro: number;
  mortos: number;
  semDestino: number;
  idadeMinutos: number;
}

export interface EntregaDeEvento {
  eventoId: string;
  destino: string;
  status: string;
  tentativas: number;
  proximaTentativaEm: string;
  ultimoErro: string | null;
  entregueEm: string | null;
  tipo: string | null;
  origem: string | null;
  ocorridoEm: string | null;
}

export interface EntradaPendente {
  eventoId: string;
  tipo: string;
  origem: string | null;
  ocorridoEm: string | null;
  recebidoEm: string;
}

export interface FalhaDePublicacao {
  id: number;
  eventoId: string | null;
  tipo: string;
  chaveNegocio: string | null;
  origem: string | null;
  motivo: string;
  criadoEm: string;
}

export interface DestinoCadastrado {
  nome: string;
  url: string;
  tipos: string[];
  ativo: boolean;
  maxTentativas: number;
  segredoEnv: string;
  nomeChave: string;
}

/** Lê um painel pela edge `eventos-admin` (service_role do lado do servidor). */
async function lerPainel<T>(
  acao: string,
  extra: Record<string, unknown> = {},
): Promise<T[]> {
  const data = await invokeEdge("eventos-admin", { acao, ...extra });
  const corpo = data as {
    success?: boolean;
    error?: string;
    data?: { linhas?: unknown };
  } | null;
  if (!corpo?.success) throw new Error(corpo?.error ?? "LEITURA_FALHOU");
  const linhas = corpo.data?.linhas;
  return Array.isArray(linhas) ? (linhas as T[]) : [];
}

export interface SaudeDaRota {
  destino: string;
  ativo: boolean;
  situacao: "ok" | "sem_teste" | "aguardando" | "falhando" | "desligado";
  ultimo_teste_em: string | null;
  ultimo_teste_erro: string | null;
  ultima_entrega_real_em: string | null;
}

export function useSaudeDasRotas() {
  return useQuery({
    queryKey: ["barramento-eventos", "rotas"],
    queryFn: () => lerPainel<SaudeDaRota>("rotas"),
    staleTime: QUERY_STALE_TIME.DYNAMIC,
    // O despachante entrega o teste depois (cron por minuto): relê enquanto
    // houver teste em andamento, senão a tela fica parada em "aguardando".
    refetchInterval: (consulta) =>
      consulta.state.data?.some((r) => r.situacao === "aguardando")
        ? QUERY_STALE_TIME.REALTIME
        : false,
  });
}

/** Status de `outbox_entregas` que pedem atenção do operador. */
export const STATUS_TRAVADOS = [
  "pendente",
  "enviando",
  "erro",
  "morto",
] as const;

interface LinhaOutbox {
  tipo: string | null;
  origem: string | null;
  ocorrido_em: string | null;
}

/** A consulta embute `outbox` pela FK `outbox_entregas_evento_id_fkey`. */
function dadosDoEvento(bruto: unknown): LinhaOutbox {
  if (Array.isArray(bruto)) {
    return (
      (bruto[0] as LinhaOutbox | undefined) ?? {
        tipo: null,
        origem: null,
        ocorrido_em: null,
      }
    );
  }
  return (
    (bruto as LinhaOutbox | null) ?? {
      tipo: null,
      origem: null,
      ocorrido_em: null,
    }
  );
}

export function useFilaDeEventos() {
  return useQuery({
    queryKey: ["barramento-eventos", "fila"],
    queryFn: async (): Promise<FilaDeDestino[]> => {
      const linhas = await lerPainel<{
        destino: string | null;
        ativo: boolean | null;
        pendentes: number | null;
        com_erro: number | null;
        mortos: number | null;
        sem_destino: number | null;
        idade_minutos: number | null;
      }>("fila");
      return linhas.map((l) => ({
        destino: l.destino ?? "(sem nome)",
        ativo: l.ativo ?? false,
        pendentes: Number(l.pendentes ?? 0),
        comErro: Number(l.com_erro ?? 0),
        mortos: Number(l.mortos ?? 0),
        semDestino: Number(l.sem_destino ?? 0),
        idadeMinutos: Number(l.idade_minutos ?? 0),
      }));
    },
    staleTime: QUERY_STALE_TIME.DYNAMIC,
  });
}

export function useEntregasDeEventos(status: string[] = [...STATUS_TRAVADOS]) {
  return useQuery({
    queryKey: ["barramento-eventos", "entregas", status.join(",")],
    queryFn: async (): Promise<EntregaDeEvento[]> => {
      const linhas = await lerPainel<{
        evento_id: string;
        destino: string;
        status: string;
        tentativas: number | null;
        proxima_tentativa_em: string;
        ultimo_erro: string | null;
        entregue_em: string | null;
        outbox?: unknown;
      }>("entregas", { status });
      return linhas.map((l) => {
        const evento = dadosDoEvento((l as { outbox?: unknown }).outbox);
        return {
          eventoId: l.evento_id,
          destino: l.destino,
          status: l.status,
          tentativas: l.tentativas ?? 0,
          proximaTentativaEm: l.proxima_tentativa_em,
          ultimoErro: l.ultimo_erro,
          entregueEm: l.entregue_em,
          tipo: evento.tipo,
          origem: evento.origem,
          ocorridoEm: evento.ocorrido_em,
        };
      });
    },
    staleTime: QUERY_STALE_TIME.DYNAMIC,
  });
}

export function useEntradasPendentes() {
  return useQuery({
    queryKey: ["barramento-eventos", "inbox"],
    queryFn: async (): Promise<EntradaPendente[]> => {
      const linhas = await lerPainel<{
        evento_id: string;
        tipo: string;
        origem: string | null;
        ocorrido_em: string | null;
        recebido_em: string;
      }>("entradas");
      return linhas.map((l) => ({
        eventoId: l.evento_id,
        tipo: l.tipo,
        origem: l.origem,
        ocorridoEm: l.ocorrido_em,
        recebidoEm: l.recebido_em,
      }));
    },
    staleTime: QUERY_STALE_TIME.DYNAMIC,
  });
}

export function useFalhasDePublicacao() {
  return useQuery({
    queryKey: ["barramento-eventos", "falhas"],
    queryFn: async (): Promise<FalhaDePublicacao[]> => {
      const linhas = await lerPainel<{
        id: number;
        evento_id: string | null;
        tipo: string;
        chave_negocio: string | null;
        origem: string | null;
        motivo: string;
        criado_em: string;
      }>("falhas");
      return linhas.map((l) => ({
        id: l.id,
        eventoId: l.evento_id,
        tipo: l.tipo,
        chaveNegocio: l.chave_negocio,
        origem: l.origem,
        motivo: l.motivo,
        criadoEm: l.criado_em,
      }));
    },
    staleTime: QUERY_STALE_TIME.DYNAMIC,
  });
}

export function useDestinosDeEventos() {
  return useQuery({
    queryKey: ["barramento-eventos", "destinos"],
    queryFn: async (): Promise<DestinoCadastrado[]> => {
      const linhas = await lerPainel<{
        nome: string;
        url: string;
        tipos: string[] | null;
        ativo: boolean;
        max_tentativas: number;
        segredo_env: string;
        nome_chave: string;
      }>("destinos");
      return linhas.map((l) => ({
        nome: l.nome,
        url: l.url,
        tipos: l.tipos ?? [],
        ativo: l.ativo,
        maxTentativas: l.max_tentativas,
        segredoEnv: l.segredo_env,
        nomeChave: l.nome_chave,
      }));
    },
    staleTime: QUERY_STALE_TIME.DASHBOARD,
  });
}

export type AcaoDoBarramento =
  | { acao: "reenfileirar"; evento_id: string; destino: string }
  | { acao: "reenviar_janela"; destino: string; de: string; ate: string }
  | { acao: "reprocessar_entrada"; evento_id: string }
  | { acao: "reprocessar_inbox"; limite?: number }
  | { acao: "testar_rota"; destino: string };

const ROTULO: Record<AcaoDoBarramento["acao"], string> = {
  reenfileirar: "reenfileirar o evento",
  reenviar_janela: "reenviar a janela",
  reprocessar_entrada: "reprocessar a entrada",
  reprocessar_inbox: "reprocessar a fila de entrada",
  testar_rota: "testar a rota",
};

/** Dispara a ação na edge `eventos-admin` e recarrega os painéis. */
export function useAcaoDoBarramento() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (pedido: AcaoDoBarramento): Promise<number> => {
      const data = await invokeEdge("eventos-admin", pedido);
      const corpo = data as {
        success?: boolean;
        error?: string;
        data?: { resultado?: unknown };
      } | null;
      if (!corpo?.success) throw new Error(corpo?.error ?? "RPC_FALHOU");
      const resultado = corpo.data?.resultado;
      if (typeof resultado === "number") return resultado;
      // `testar_rota` devolve um item por destino; o desligado não recebe teste.
      if (Array.isArray(resultado)) {
        return resultado.filter(
          (r) => (r as { resultado?: string }).resultado !== "desligado",
        ).length;
      }
      return resultado === true ? 1 : 0;
    },
    onSuccess: (afetados, pedido) => {
      queryClient.invalidateQueries({ queryKey: ["barramento-eventos"] });
      // O teste de rota pode só achar um teste anterior ainda na fila: o aviso
      // não conta "eventos tratados".
      const feito =
        pedido.acao === "testar_rota"
          ? "Teste de rota na fila de envio"
          : `${afetados} evento(s) tratados ao ${ROTULO[pedido.acao]}`;
      toast.success(
        afetados > 0 ? feito : `Nada a fazer ao ${ROTULO[pedido.acao]}`,
      );
    },
    onError: (e: Error, pedido) =>
      toast.error(textoDeFalha(ROTULO[pedido.acao], e)),
  });
}
