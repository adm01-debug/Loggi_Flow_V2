import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import { limparGuardasSaida } from "@/lib/guardaSaida";
import { useConfirmExit } from "./useConfirmExit";

// O app monta `BrowserRouter` (App.tsx), que NAO e roteador de dados. O teste
// anterior usava `createMemoryRouter` e por isso passava enquanto
// /configuracoes e /perfil quebravam em producao com `useBlocker`.
function Tela({ sujo }: { sujo: boolean }) {
  useConfirmExit(sujo);
  return (
    <div>
      <p>formulario</p>
      <a href="/outra-pagina">Outra pagina</a>
    </div>
  );
}

function monta(sujo: boolean) {
  return render(
    <ConfirmProvider>
      <BrowserRouter>
        <Tela sujo={sujo} />
      </BrowserRouter>
    </ConfirmProvider>,
  );
}

describe("useConfirmExit", () => {
  beforeEach(() => {
    limparGuardasSaida();
  });

  it("renderiza com BrowserRouter, sem roteador de dados", () => {
    expect(() => monta(true)).not.toThrow();
    expect(screen.getByText("formulario")).toBeTruthy();
  });

  it("marca o beforeunload quando ha dados nao salvos", () => {
    monta(true);
    const evento = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
  });

  it("nao bloqueia a saida quando o formulario esta limpo", () => {
    monta(false);
    const evento = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(false);
  });

  it("pede confirmacao antes de seguir um link interno com dados nao salvos", async () => {
    monta(true);
    fireEvent.click(screen.getByText("Outra pagina"));
    await waitFor(() => {
      expect(screen.getByText("Sair sem salvar?")).toBeTruthy();
    });
  });

  it("segue o link interno direto quando o formulario esta limpo", () => {
    monta(false);
    // Roda no bubble, depois do hook: evita a navegacao real que o jsdom nao
    // implementa, sem interferir na decisao do hook.
    const semNavegacao = (e: Event) => e.preventDefault();
    document.addEventListener("click", semNavegacao);
    fireEvent.click(screen.getByText("Outra pagina"));
    document.removeEventListener("click", semNavegacao);
    expect(screen.queryByText("Sair sem salvar?")).toBeNull();
  });
});
