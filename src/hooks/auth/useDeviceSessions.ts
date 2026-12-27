import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { idDaSessaoDoToken } from "@/lib/gateMfa";
import { assertGravou } from "@/lib/conflitoVersao";
import { toast } from "sonner";
import { log } from "@/utils/logSeguro";

interface UserSession {
  id: string;
  user_id: string;
  device_name: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  ip_address: string | null;
  location: string | null;
  is_current: boolean;
  last_active_at: string;
  created_at: string;
  expires_at: string | null;
}

/**
 * Id da linha de `user_sessions` deste navegador.
 *
 * Antes, **toda** linha era gravada com `is_current: true` (`update` e `insert`),
 * então `otherSessions` ficava sempre vazio e "desconectar as outras sessões"
 * apagava zero linha: o botão existia e não fazia nada. Guardar o id localmente
 * é o que permite saber qual linha é esta — `is_current` no banco não distingue
 * navegador, porque qualquer um que registre sobrescreve para `true`.
 */
const CHAVE_SESSAO_LOCAL = "loggi-flow.session-row-id";

function lerIdSessaoLocal(userId: string | undefined): string | null {
  try {
    return window.localStorage.getItem(`${CHAVE_SESSAO_LOCAL}.${userId}`);
  } catch {
    return null;
  }
}

function guardarIdSessaoLocal(userId: string, id: string): void {
  try {
    window.localStorage.setItem(`${CHAVE_SESSAO_LOCAL}.${userId}`, id);
  } catch {
    // Navegador sem localStorage (aba privada bloqueada): a sessão desta aba
    // deixa de ser identificável, e o hook cai no fallback do `is_current`.
  }
}

function parseUserAgent(userAgent: string) {
  let browser = "Unknown";
  if (userAgent.includes("Firefox")) browser = "Firefox";
  else if (userAgent.includes("Chrome") && !userAgent.includes("Edg"))
    browser = "Chrome";
  else if (userAgent.includes("Safari") && !userAgent.includes("Chrome"))
    browser = "Safari";
  else if (userAgent.includes("Edg")) browser = "Edge";
  else if (userAgent.includes("Opera") || userAgent.includes("OPR"))
    browser = "Opera";

  let os = "Unknown";
  if (userAgent.includes("Windows")) os = "Windows";
  else if (userAgent.includes("Mac OS")) os = "macOS";
  else if (userAgent.includes("Linux")) os = "Linux";
  else if (userAgent.includes("Android")) os = "Android";
  else if (userAgent.includes("iOS") || userAgent.includes("iPhone"))
    os = "iOS";

  let deviceType = "Desktop";
  if (userAgent.includes("Mobile") || userAgent.includes("Android"))
    deviceType = "Mobile";
  else if (userAgent.includes("Tablet") || userAgent.includes("iPad"))
    deviceType = "Tablet";

  return { browser, os, deviceType };
}

/**
 * Este navegador se reconhece pelo id guardado, nunca por navegador + sistema:
 * duas maquinas iguais virariam uma linha so. Sem id, ou com a linha removida
 * da lista por outro aparelho, nasce uma nova.
 */
async function registrarSessao(userId: string): Promise<void> {
  const { browser, os, deviceType } = parseUserAgent(navigator.userAgent);
  const idLocal = lerIdSessaoLocal(userId);
  let idDesteNavegador: string | null = null;

  if (idLocal) {
    const { data, error } = await supabase
      .from("user_sessions")
      .update({
        last_active_at: new Date().toISOString(),
        is_current: true,
      })
      .eq("id", idLocal)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    idDesteNavegador = data?.id ?? null;
  }

  if (!idDesteNavegador) {
    const { data: inserida, error } = await supabase
      .from("user_sessions")
      .insert({
        user_id: userId,
        device_name: `${browser} on ${os}`,
        device_type: deviceType,
        browser,
        os,
        is_current: true,
        expires_at: new Date(
          Date.now() + 30 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      })
      .select("id")
      .single();

    if (error) throw error;
    idDesteNavegador = inserida.id;
  }

  guardarIdSessaoLocal(userId, idDesteNavegador);

  // As outras linhas deste usuário deixam de se dizer "atual": sem isto
  // todas ficavam `is_current: true` e a lista de outros aparelhos vinha
  // vazia, mesmo com sessão aberta em outro lugar.
  await supabase
    .from("user_sessions")
    .update({ is_current: false })
    .eq("user_id", userId)
    .eq("is_current", true)
    .neq("id", idDesteNavegador);
}

/**
 * Registro automatico: roda a cada login e recarga, por isso a falha nao vira
 * aviso na tela. O lock impede que duas abas criem duas linhas do mesmo
 * navegador.
 */
export function useRegistrarSessao() {
  const { user, session } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;
  // Muda quando a sessão sobe para aal2 (o id do usuário não): com 2FA o
  // servidor recusa o registro antes do código, e é preciso tentar de novo.
  const sessaoENivel = idDaSessaoDoToken(session?.access_token);

  useEffect(() => {
    if (!userId) return;
    const registrar = () => registrarSessao(userId);
    (navigator.locks
      ? navigator.locks.request(CHAVE_SESSAO_LOCAL, registrar)
      : registrar()
    )
      .then(() =>
        queryClient.invalidateQueries({ queryKey: ["user-sessions"] }),
      )
      .catch((e) => log.warn("[sessoes] falha ao registrar o acesso", e));
  }, [userId, sessaoENivel, queryClient]);
}

export function useDeviceSessions() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ["user-sessions", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("user_sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("last_active_at", { ascending: false });

      if (error) throw error;
      return data as UserSession[];
    },
    enabled: !!user?.id,
  });

  const revokeSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const ehEstaSessao = sessionId === lerIdSessaoLocal(user?.id);

      if (ehEstaSessao) {
        // Este navegador: dá para encerrar de verdade.
        const { error: erroSignOut } = await supabase.auth.signOut();
        if (erroSignOut) throw erroSignOut;
      }

      const { error, count } = await supabase
        .from("user_sessions")
        .delete({ count: "exact" })
        .eq("id", sessionId)
        .eq("user_id", user?.id || "");

      if (error) throw error;
      assertGravou(count, "Remover o aparelho da lista");
      return { ehEstaSessao };
    },
    onSuccess: ({ ehEstaSessao }) => {
      queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
      if (ehEstaSessao) {
        toast.success("Sessão encerrada");
        return;
      }
      // Verdade: o cliente não revoga a sessão de outro aparelho (isso exige a
      // admin API, no servidor). O que este botão faz é tirar da lista.
      toast.success("Aparelho removido da lista", {
        description:
          'O acesso dele só é cortado de verdade com "Desconectar todas as outras sessões".',
        duration: 8000,
      });
    },
    onError: () => {
      toast.error("Erro ao encerrar sessão");
    },
  });

  const revokeAllOtherSessionsMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error("User not authenticated");

      // Encerra de verdade: `scope: "others"` revoga os refresh tokens das
      // outras sessões no servidor. Antes o botão só apagava linha da tabela
      // `user_sessions` — e nem isso, porque nenhuma linha tinha
      // `is_current: false` (todas eram gravadas como atuais).
      const { error: erroSignOut } = await supabase.auth.signOut({
        scope: "others",
      });
      if (erroSignOut) throw erroSignOut;

      const idLocal = lerIdSessaoLocal(user.id);
      const consulta = supabase
        .from("user_sessions")
        .delete()
        .eq("user_id", user.id);
      const { error } = idLocal
        ? await consulta.neq("id", idLocal)
        : await consulta.eq("is_current", false);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
      toast.success("Todas as outras sessões foram encerradas");
    },
    onError: () => {
      toast.error("Erro ao encerrar sessões");
    },
  });

  // Deriva pelo id guardado neste navegador; `is_current` do banco é fallback
  // para quem nunca registrou nesta aba (ou está sem localStorage).
  const idLocal = lerIdSessaoLocal(user?.id);
  const currentSession = idLocal
    ? (sessions.find((s) => s.id === idLocal) ??
      sessions.find((s) => s.is_current))
    : sessions.find((s) => s.is_current);
  const otherSessions = sessions.filter((s) => s.id !== currentSession?.id);

  return {
    sessions,
    currentSession,
    otherSessions,
    isLoading,
    revokeSession: revokeSessionMutation.mutate,
    revokeAllOtherSessions: revokeAllOtherSessionsMutation.mutate,
    isRevoking: revokeSessionMutation.isPending,
    isRevokingAll: revokeAllOtherSessionsMutation.isPending,
  };
}
