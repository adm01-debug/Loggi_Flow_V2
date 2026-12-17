import { beforeEach, describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { useDestinoPosLogin } from "./useDestinoPosLogin";
import { rememberRouteBeforeAuth } from "@/services/api/authService";

function Sonda({ vezes = 1 }: { vezes?: number }) {
  const destino = useDestinoPosLogin();
  const lido = Array.from({ length: vezes }, () => destino());
  return <span data-testid="lido">{lido.join("|")}</span>;
}

describe("useDestinoPosLogin (etapa 177)", () => {
  beforeEach(() => sessionStorage.clear());

  it("sem destino guardado devolve o inicio", () => {
    const { getByTestId } = render(<Sonda />);
    expect(getByTestId("lido").textContent).toBe("/");
  });

  it("devolve a rota guardada pelo ProtectedRoute e limpa a chave", () => {
    rememberRouteBeforeAuth("/envios?status=atrasado");
    const { getByTestId } = render(<Sonda />);
    expect(getByTestId("lido").textContent).toBe("/envios?status=atrasado");
    expect(sessionStorage.getItem("auth:returnTo")).toBeNull();
  });

  it("duas chamadas na mesma tela devolvem o mesmo destino", () => {
    rememberRouteBeforeAuth("/clientes?pagina=3");
    const { getByTestId } = render(<Sonda vezes={2} />);
    expect(getByTestId("lido").textContent).toBe(
      "/clientes?pagina=3|/clientes?pagina=3",
    );
  });

  it("a tela de login nunca e destino", () => {
    rememberRouteBeforeAuth("/auth");
    const { getByTestId } = render(<Sonda />);
    expect(getByTestId("lido").textContent).toBe("/");
  });
});
