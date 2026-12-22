import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useDebounce } from "@/hooks/common/useDebounce";

async function sha1Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  // HIBP k-anonymity exige SHA-1 (protocolo) — não é hash de senha sensível.
  // eslint-disable-next-line sonarjs/hashing
  const buf = await crypto.subtle.digest("SHA-1", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Etapa 132 do plano de contratos: a checagem de vazamento (k-anonymity,
 * etapa 007) que morava em `PasswordStrengthIndicator.tsx` passa a viver aqui.
 * SHA-1 no cliente e envio apenas do prefixo de 5 hex: a senha nunca sai do
 * navegador.
 */
export function usePasswordBreachCheck(password: string) {
  const [isPwned, setIsPwned] = useState(false);
  const [pwnedCount, setPwnedCount] = useState(0);
  const [isCheckingPwned, setIsCheckingPwned] = useState(false);
  // A checagem de vazamento pode falhar (HIBP fora do ar, 503 da edge, rede do
  // usuário). Antes isso virava o aviso verde "não encontrada em vazamentos" —
  // afirmação que ninguém tinha verificado (ficha 07-11).
  const [checagemFalhou, setChecagemFalhou] = useState(false);
  const debouncedPassword = useDebounce(password, 500);

  useEffect(() => {
    let cancelled = false;

    const checkPwned = async () => {
      if (debouncedPassword.length < 8) {
        setIsPwned(false);
        setPwnedCount(0);
        setChecagemFalhou(false);
        return;
      }

      setIsCheckingPwned(true);
      setChecagemFalhou(false);
      try {
        const fullHash = (await sha1Hex(debouncedPassword)).toUpperCase();
        const prefix = fullHash.slice(0, 5);
        const suffix = fullHash.slice(5);

        const { data, error } = await supabase.functions.invoke(
          "check-password-breach",
          { body: { prefix } },
        );

        if (cancelled) return;
        if (error || !data || data.unavailable) {
          setChecagemFalhou(true);
          setIsPwned(false);
          setPwnedCount(0);
          return;
        }

        // comparar o sufixo localmente contra o que a edge devolveu
        const match = (data.hashes ?? []).find(
          (h: { suffix: string }) => h.suffix.toUpperCase() === suffix,
        );
        const count = match ? match.count : 0;
        setIsPwned(count > 0);
        setPwnedCount(count);
      } catch {
        // Não dá para afirmar nada sobre vazamento: diz isso na tela.
        if (!cancelled) setChecagemFalhou(true);
      } finally {
        if (!cancelled) setIsCheckingPwned(false);
      }
    };

    checkPwned();
    return () => {
      cancelled = true;
    };
  }, [debouncedPassword]);

  return { isPwned, pwnedCount, isCheckingPwned, checagemFalhou };
}
