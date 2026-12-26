import type { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/**
 * O servidor recusa dados de sessão `aal1` de quem tem 2FA. O que foi consultado
 * entre a senha e o código ficou vazio ou com erro no cache: refaz ao elevar.
 */
export function recarregarAposSegundoFator(queryClient: QueryClient) {
  return supabase.auth.onAuthStateChange((evento) => {
    if (evento === "MFA_CHALLENGE_VERIFIED") {
      void queryClient.invalidateQueries();
    }
  });
}

async function sairSeSessaoDesatualizada() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return;
  if (data.session.user.factors?.some((f) => f.status === "verified")) return;
  toast.info("Entre novamente para digitar o código do 2FA.", {
    id: "reentrar-2fa",
  });
  await supabase.auth.signOut({ scope: "local" });
}

/**
 * Recusa do porteiro do servidor, que não é falha a mostrar. Entre a senha e o
 * código ela é esperada (o portão já pede o código). Se a sessão nem sabe que a
 * conta tem 2FA (ativado em outro aparelho), só entrando de novo.
 */
export function recusaPorSegundoFator(erro: unknown): boolean {
  const falha = erro as { hint?: string; message?: string } | null;
  const recusa =
    falha?.hint === "mfa_required" ||
    Boolean(falha?.message?.startsWith("Segundo fator obrigatorio"));
  if (recusa) void sairSeSessaoDesatualizada();
  return recusa;
}
