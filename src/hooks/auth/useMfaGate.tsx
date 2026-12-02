import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  type DecisaoGateMfa,
  type NivelAal,
  decidirGateMfa,
  decidirPorFatores,
} from "@/lib/gateMfa";

interface ResultadoGate {
  chave: string;
  decisao: DecisaoGateMfa;
  fatorId: string | null;
}

async function lerFatorVerificado(): Promise<{
  id: string | null;
  temFator: boolean | null;
  erro?: unknown;
}> {
  try {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) return { id: null, temFator: null, erro: error };
    const verificado = data?.totp?.find((f) => f.status === "verified");
    return { id: verificado?.id ?? null, temFator: !!verificado };
  } catch (erro) {
    return { id: null, temFator: null, erro };
  }
}

async function avaliarGate(): Promise<Omit<ResultadoGate, "chave">> {
  let primeira: DecisaoGateMfa;
  try {
    const { data, error } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    primeira = decidirGateMfa({
      currentLevel: data?.currentLevel as NivelAal,
      nextLevel: data?.nextLevel as NivelAal,
      erro: error,
    });
  } catch (erro) {
    primeira = decidirGateMfa({ currentLevel: null, nextLevel: null, erro });
  }

  if (primeira === "liberado") return { decisao: "liberado", fatorId: null };

  // Exigir ou desempatar: nos dois casos precisamos do id do fator para
  // mostrar o campo do código.
  const fator = await lerFatorVerificado();

  if (primeira === "exigir_segundo_fator") {
    // O nível já disse que falta elevar; sem o id não há como pedir o código.
    return {
      decisao: fator.id ? "exigir_segundo_fator" : "indeterminado",
      fatorId: fator.id,
    };
  }

  const segunda = decidirPorFatores({
    temFatorVerificado: fator.temFator,
    erro: fator.erro,
  });
  return {
    decisao:
      segunda === "exigir_segundo_fator" && !fator.id
        ? "indeterminado"
        : segunda,
    fatorId: fator.id,
  };
}

/**
 * Portão de 2FA de toda rota protegida (ficha 07-01).
 *
 * Antes disto o 2FA era decorativo: `src/pages/Auth.tsx` navegava para `/` assim
 * que a sessão existia (AAL1), antes de o `MFAVerify` renderizar, e
 * `ProtectedRoute` nunca olhava o nível da sessão — quem tinha 2FA ativado
 * entrava sem digitar o código.
 *
 * `getAuthenticatorAssuranceLevel()` é **local** (decodifica o JWT da sessão e
 * lê `session.user.factors`), então o portão não custa requisição no caminho
 * normal; a lista de fatores só é buscada para pegar o id do fator ou para
 * desempatar quando o nível não respondeu.
 *
 * O estado é guardado com a chave da sessão+tentativa e comparado no render, em
 * vez de `setState` no corpo do efeito: assim o React Compiler não acusa
 * render em cascata e uma resposta atrasada de outra sessão não é aproveitada.
 */
export function useMfaGate() {
  const { user, isLoading: carregandoAuth } = useAuth();
  const [tentativa, setTentativa] = useState(0);
  const [resultado, setResultado] = useState<ResultadoGate | null>(null);

  const chave = `${user?.id ?? ""}:${tentativa}`;
  const revalidar = useCallback(() => setTentativa((t) => t + 1), []);

  useEffect(() => {
    if (carregandoAuth || !user) return;
    let cancelado = false;
    void avaliarGate().then((r) => {
      if (!cancelado)
        setResultado({ chave, decisao: r.decisao, fatorId: r.fatorId });
    });
    return () => {
      cancelado = true;
    };
  }, [chave, carregandoAuth, user]);

  const atual = resultado?.chave === chave ? resultado : null;
  let decisao: DecisaoGateMfa | "carregando";
  if (carregandoAuth) {
    decisao = "carregando";
  } else if (!user) {
    // Sem sessão não há 2FA a exigir: o ProtectedRoute manda para /auth.
    decisao = "liberado";
  } else {
    decisao = atual?.decisao ?? "carregando";
  }

  return { decisao, fatorId: atual?.fatorId ?? null, revalidar };
}
