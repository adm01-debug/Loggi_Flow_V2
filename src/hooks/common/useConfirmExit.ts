import { useCallback, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { registrarGuardaSaida } from "@/lib/guardaSaida";

const MENSAGEM_PADRAO =
  "Você tem alterações não salvas. Deseja realmente sair?";

/**
 * Protege uma tela com formulario sujo: F5/fechar aba usa o dialogo nativo do
 * navegador; clicar em link interno (menu, barra inferior, breadcrumb) e os
 * controles de Voltar/Avancar do app (etapa 075) passam pelo ConfirmProvider.
 *
 * O app monta `BrowserRouter`, que nao suporta `useBlocker`; a retencao usa o
 * clique em link + a fila de `guardaSaida`. O botao Voltar do navegador nao e
 * interceptavel nesse modo -- para cobri-lo o app precisa migrar para roteador
 * de dados.
 */
export function useConfirmExit(
  isDirty: boolean,
  message: string = MENSAGEM_PADRAO,
) {
  const { confirm } = useConfirm();
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = message;
      return message;
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, message]);

  const pedirConfirmacao = useCallback(
    (continuar: () => void) => {
      confirm({
        title: "Sair sem salvar?",
        description: message,
        confirmText: "Sair sem salvar",
        cancelText: "Continuar editando",
        type: "warning",
        onConfirm: continuar,
        onCancel: () => undefined,
      });
    },
    [confirm, message],
  );

  useEffect(() => {
    if (!isDirty) return;
    const aoClicar = (evento: MouseEvent) => {
      if (evento.defaultPrevented || evento.button !== 0) return;
      if (
        evento.metaKey ||
        evento.ctrlKey ||
        evento.shiftKey ||
        evento.altKey
      ) {
        return;
      }
      const alvo = evento.target as Element | null;
      const link = alvo?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) {
        return;
      }
      const href = link.getAttribute("href") ?? "";
      if (!href.startsWith("/") || href.startsWith("//")) return;
      if (href === pathname + search + hash) return;
      evento.preventDefault();
      evento.stopPropagation();
      pedirConfirmacao(() => navigate(href));
    };
    document.addEventListener("click", aoClicar, true);
    return () => document.removeEventListener("click", aoClicar, true);
  }, [isDirty, pathname, search, hash, navigate, pedirConfirmacao]);

  useEffect(() => {
    if (!isDirty) return;
    return registrarGuardaSaida((continuar) => {
      pedirConfirmacao(continuar);
      return false;
    });
  }, [isDirty, pedirConfirmacao]);
}
