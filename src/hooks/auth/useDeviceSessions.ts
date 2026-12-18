import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { assertGravou } from "@/lib/conflitoVersao";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";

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

function lerIdSessaoLocal(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_SESSAO_LOCAL);
  } catch {
    return null;
  }
}

function guardarIdSessaoLocal(id: string): void {
  try {
    window.localStorage.setItem(CHAVE_SESSAO_LOCAL, id);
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

  const registerSessionMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error("User not authenticated");

      const userAgent = navigator.userAgent;
      const { browser, os, deviceType } = parseUserAgent(userAgent);

      let ipAddress = null;
      let location = null;
      try {
        const response = await fetch("https://ipapi.co/json/");
        const data = await response.json();
        ipAddress = data.ip;
        location = `${data.city}, ${data.region}, ${data.country_name}`;
      } catch {
        // Silent fail
      }

      const { data: existingSession } = await supabase
        .from("user_sessions")
        .select("id")
        .eq("user_id", user.id)
        .eq("browser", browser)
        .eq("os", os)
        .eq("device_type", deviceType)
        .maybeSingle();

      let idDesteNavegador: string;

      if (existingSession) {
        const { error } = await supabase
          .from("user_sessions")
          .update({
            last_active_at: new Date().toISOString(),
            is_current: true,
            ip_address: ipAddress || undefined,
            location: location || undefined,
          })
          .eq("id", existingSession.id);

        if (error) throw error;
        idDesteNavegador = existingSession.id;
      } else {
        const { data: inserida, error } = await supabase
          .from("user_sessions")
          .insert({
            user_id: user.id,
            device_name: `${browser} on ${os}`,
            device_type: deviceType,
            browser,
            os,
            ip_address: ipAddress,
            location,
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

      guardarIdSessaoLocal(idDesteNavegador);

      // As outras linhas deste usuário deixam de se dizer "atual": sem isto
      // todas ficavam `is_current: true` e a lista de outros aparelhos vinha
      // vazia, mesmo com sessão aberta em outro lugar.
      await supabase
        .from("user_sessions")
        .update({ is_current: false })
        .eq("user_id", user.id)
        .neq("id", idDesteNavegador);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-sessions"] });
    },
      onError: (e) => toast.error("Erro: " + descreverFalha(e, "registrar o acesso")),
});

  const revokeSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const ehEstaSessao = sessionId === lerIdSessaoLocal();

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

      const idLocal = lerIdSessaoLocal();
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
  const idLocal = lerIdSessaoLocal();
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
    registerSession: registerSessionMutation.mutate,
    revokeSession: revokeSessionMutation.mutate,
    revokeAllOtherSessions: revokeAllOtherSessionsMutation.mutate,
    isRevoking: revokeSessionMutation.isPending,
    isRevokingAll: revokeAllOtherSessionsMutation.isPending,
  };
}
