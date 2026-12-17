import { supabase } from "@/integrations/supabase/client";

/**
 * Desfaz um fator TOTP que foi criado por `mfa.enroll` e nunca verificado.
 *
 * Etapa 103 do plano de UX (escrita no `MFAEnroll`, que nunca foi montado em tela): sair da ativação
 * deixava a linha `unverified` pendurada na conta. Aqui a saída limpa o fator de verdade.
 *
 * Devolve `null` quando o descarte deu certo, ou a mensagem de erro para a tela mostrar.
 */
export async function descartarFatorIniciadoMfa(
  factorId: string,
): Promise<string | null> {
  try {
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) throw error;
    return null;
  } catch (error: unknown) {
    return error instanceof Error ? error.message : "Erro desconhecido";
  }
}
