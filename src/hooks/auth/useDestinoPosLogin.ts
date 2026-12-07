import { useCallback, useRef } from "react";
import { consumeRememberedRoute } from "@/services/api/authService";

/**
 * Etapa 177 do plano de UX: o destino guardado pelo `ProtectedRoute` sobrevive
 * ao login.
 *
 * O `Auth` navega em dois caminhos (o efeito que reage a sessao e o fim do
 * `handleLogin`) e o consumo apaga o destino ao ler. Sem esta memoria, o
 * primeiro caminho levava a pessoa a rota certa e o segundo a jogava no inicio;
 * pior, a rede de seguranca do login sempre mandava para "/". O ref guarda a
 * leitura ate a tela desmontar, entao todos os caminhos concordam.
 */
export function useDestinoPosLogin(): () => string {
  const destino = useRef<string | null>(null);
  return useCallback(() => {
    if (destino.current === null) destino.current = consumeRememberedRoute();
    return destino.current;
  }, []);
}

export default useDestinoPosLogin;
