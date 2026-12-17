import { describe, expect, it, vi, beforeEach } from "vitest";

/**
 * Etapa 107 do PLANO_UX_NAVEGACAO_200_ETAPAS: o aviso antigo passa a ser
 * entregue no Sonner, com a mesma assinatura que as telas ja usavam.
 */
const sucesso = vi.fn();
const erro = vi.fn();
vi.mock("sonner", () => {
  const chamar = (...args: unknown[]) => {
    const [titulo] = args as [string, Record<string, unknown>?];
    if (titulo.startsWith("Falhou")) erro(...args);
    else sucesso(...args);
    return "id-1";
  };
  return { toast: Object.assign(chamar, { error: erro, dismiss: vi.fn() }) };
});

const { toast } = await import("./use-toast");

beforeEach(() => {
  sucesso.mockClear();
  erro.mockClear();
});

describe("toast unico (etapa 107)", () => {
  it("leva titulo e descricao para o Sonner", () => {
    toast({ title: "Sucesso", description: "Transportadora cadastrada!" });
    expect(sucesso).toHaveBeenCalledWith(
      "Sucesso",
      expect.objectContaining({ description: "Transportadora cadastrada!" }),
    );
  });

  it("variante destrutiva vira erro", () => {
    toast({ title: "Falhou", description: "Sem permissao", variant: "destructive" });
    expect(erro).toHaveBeenCalledWith(
      "Falhou",
      expect.objectContaining({ description: "Sem permissao" }),
    );
    expect(sucesso).not.toHaveBeenCalled();
  });

  it("respeita duracao e acao", () => {
    const aoClicar = vi.fn();
    toast({
      title: "Excluido",
      duration: 8000,
      action: { label: "Desfazer", onClick: aoClicar },
    });
    const [, extra] = sucesso.mock.calls[0] as [string, { duration: number; action: { label: string; onClick: () => void } }];
    expect(extra.duration).toBe(8000);
    extra.action.onClick();
    expect(aoClicar).toHaveBeenCalled();
  });
});
