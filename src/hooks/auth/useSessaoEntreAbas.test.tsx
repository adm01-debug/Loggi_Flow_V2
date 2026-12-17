import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { useSessaoEntreAbas } from "./useSessaoEntreAbas";
import { CHAVE_SESSAO } from "@/lib/chaveSessao";

function Sonda({ aoSair, ativa }: { aoSair: () => void; ativa: boolean }) {
  useSessaoEntreAbas(aoSair, ativa);
  return null;
}

function apagarSessaoEmOutraAba(chave = CHAVE_SESSAO, newValue: string | null = null) {
  window.dispatchEvent(new StorageEvent("storage", { key: chave, newValue }));
}

describe("useSessaoEntreAbas (etapa 179)", () => {
  it("sair em outra aba limpa o estado desta aba", () => {
    const aoSair = vi.fn();
    render(<Sonda aoSair={aoSair} ativa />);

    apagarSessaoEmOutraAba();

    expect(aoSair).toHaveBeenCalledTimes(1);
  });

  it("outra chave do navegador nao derruba a sessao", () => {
    const aoSair = vi.fn();
    render(<Sonda aoSair={aoSair} ativa />);

    apagarSessaoEmOutraAba("tema");

    expect(aoSair).not.toHaveBeenCalled();
  });

  it("renovar a sessao em outra aba (valor novo) nao derruba esta", () => {
    const aoSair = vi.fn();
    render(<Sonda aoSair={aoSair} ativa />);

    apagarSessaoEmOutraAba(CHAVE_SESSAO, "{\"access_token\":\"novo\"}");

    expect(aoSair).not.toHaveBeenCalled();
  });

  it("sem usuario nesta aba nao ha o que limpar", () => {
    const aoSair = vi.fn();
    render(<Sonda aoSair={aoSair} ativa={false} />);

    apagarSessaoEmOutraAba();

    expect(aoSair).not.toHaveBeenCalled();
  });
});
