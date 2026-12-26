import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { useNotificationPreferences } from "@/hooks/notifications/useNotificationPreferences";
import type { Notification as Aviso } from "@/hooks/notifications/useNotifications";
import { showBrowserNotification } from "@/hooks/logistics/slaAvisosBrowser";

/**
 * Eventos de negocio que viram aviso do navegador; o valor e a categoria das preferencias.
 * E lista de permitidos: alerta de banco/infraestrutura (e qualquer evento novo) fica so no sino.
 */
const CATEGORIA_POR_EVENTO = new Map([
  ["ocorrencia_registrada", "ocorrencia"],
  ["coleta_atrasada", "coleta"],
  ["entrega_atrasada", "entrega"],
  ["entrega_concluida", "entrega"],
  ["frete_interno_concluido", "entrega"],
  ["conquista_desbloqueada", "conquista"],
]);

/** Janela em que uma rajada vira um aviso so. */
const JANELA_MS = 2000;

/** Atraso usa a mesma tag do monitor de SLA: o navegador substitui em vez de empilhar dois. */
function tagDoAviso({ id, metadata }: Aviso): string {
  if (metadata.event === "entrega_atrasada")
    return `entrega-${String(metadata.numero_entrega)}`;
  if (metadata.event === "coleta_atrasada")
    return `coleta-${String(metadata.numero_coleta)}`;
  return id;
}

/**
 * Popup do navegador para notificacao nova. Escuta so o INSERT em tempo real: o que ja estava
 * no banco nunca dispara e nao ha consulta periodica (nem com a aba oculta).
 */
export function AvisosDoNavegador() {
  const userId = useAuth().user?.id;
  const navigate = useNavigate();
  const { isLoaded, shouldShowBrowserNotification } =
    useNotificationPreferences();

  const atual = useRef({ isLoaded, shouldShowBrowserNotification, navigate });
  useEffect(() => {
    atual.current = { isLoaded, shouldShowBrowserNotification, navigate };
  });

  useEffect(() => {
    if (!userId) return undefined;

    const vistos = new Set<string>();
    let fila: Aviso[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;

    const abrir = (destino: string | null) => () => {
      if (destino?.startsWith("/")) atual.current.navigate(destino);
    };

    const avisar = () => {
      timer = undefined;
      const lote = fila;
      fila = [];
      // Sem a preferencia carregada nao da para saber se a pessoa desligou.
      if (!atual.current.isLoaded) return;
      const permitidos = lote.filter((aviso) =>
        atual.current.shouldShowBrowserNotification(aviso.type, {
          ...aviso.metadata,
          category: CATEGORIA_POR_EVENTO.get(String(aviso.metadata.event)),
        }),
      );
      if (permitidos.length === 0) return;
      const [primeiro] = permitidos;
      if (permitidos.length === 1) {
        showBrowserNotification(primeiro.title, {
          body: primeiro.message,
          tag: tagDoAviso(primeiro),
          requireInteraction: false,
          onClick: abrir(primeiro.action_url),
        });
        return;
      }
      const resto = permitidos.length - 3;
      const linhas = permitidos.slice(0, 3).map((aviso) => aviso.title);
      if (resto > 0) linhas.push(`e mais ${resto}`);
      showBrowserNotification(`${permitidos.length} novos avisos`, {
        body: linhas.join("\n"),
        tag: `lote-${primeiro.id}`,
        requireInteraction: false,
        onClick: abrir("/notificacoes"),
      });
    };

    // Canal proprio, e nao `useRealtime`: a deduplicacao dele e por tabela e engoliria o evento
    // de um dos dois ouvintes quando a tela de notificacoes esta aberta.
    const canal = supabase
      .channel(`avisos-navegador:${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const aviso = payload.new as Aviso;
          if (!CATEGORIA_POR_EVENTO.has(String(aviso.metadata?.event))) return;
          if (vistos.has(aviso.id)) return;
          vistos.add(aviso.id);
          fila.push(aviso);
          timer ??= setTimeout(avisar, JANELA_MS);
        },
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(canal);
    };
  }, [userId]);

  return null;
}
