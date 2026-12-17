import { useEffect, useRef } from "react";
import { CHAVE_SESSAO } from "@/lib/chaveSessao";

/**
 * Etapa 179 do plano de UX: sair numa aba derruba a sessao nas outras.
 *
 * O `@supabase/auth-js` ja avisa as outras abas por `BroadcastChannel`, mas
 * esse caminho nao existe onde a API nao esta disponivel (navegador antigo,
 * contexto sem suporte) — e ali a aba esquecida continuaria "logada". O evento
 * `storage` e o sinal que sempre existe: quando outra aba apaga a chave da
 * sessao (`newValue === null`), esta aba limpa o proprio estado.
 */
export function useSessaoEntreAbas(aoSair: () => void, ativa: boolean) {
  const saida = useRef(aoSair);

  useEffect(() => {
    saida.current = aoSair;
  }, [aoSair]);

  useEffect(() => {
    if (!ativa || typeof window === "undefined") return;

    const aoMudarArmazenamento = (evento: StorageEvent) => {
      if (evento.key !== CHAVE_SESSAO || evento.newValue !== null) return;
      saida.current();
    };

    window.addEventListener("storage", aoMudarArmazenamento);
    return () => window.removeEventListener("storage", aoMudarArmazenamento);
  }, [ativa]);
}

export default useSessaoEntreAbas;
