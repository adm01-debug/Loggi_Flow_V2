import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

// Radix Select não abre em jsdom: troca por <select> nativo equivalente.
vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
    children?: React.ReactNode;
  }) => (
    <select
      value={value ?? ""}
      onChange={(e) => onValueChange?.(e.target.value)}
    >
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  SelectItem: ({
    value,
    children,
  }: {
    value: string;
    children?: React.ReactNode;
  }) => <option value={value}>{children}</option>,
}));

import { FreightTableManager } from "./FreightTableManager";

const base = {
  transportadora_id: "t-1",
  transportadora_nome: "Transportadora Teste",
  peso_min: 0,
  peso_max: 50,
  prazo_dias: 4,
};
const sp = { ...base, id: "tab-1", estado_destino: "SP", valor_kg: 3.5 };
const rj = { ...base, id: "tab-2", estado_destino: "RJ", valor_kg: 9.9 };

describe("FreightTableManager - exportar e importar CSV", () => {
  const onAdd = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function montar() {
    return render(
      <FreightTableManager
        tabelasList={[sp, rj]}
        transportadoras={[{ id: "t-1", nome_fantasia: "Transportadora Teste" }]}
        isLoading={false}
        onAdd={onAdd}
        onDelete={vi.fn()}
      />,
    );
  }

  const arquivoInput = () =>
    document.querySelector('input[type="file"]') as HTMLInputElement;

  function enviar(conteudo: string) {
    const arquivo = new File([conteudo], "t.csv", { type: "text/csv" });
    fireEvent.change(arquivoInput(), { target: { files: [arquivo] } });
  }

  it("exporta o CSV na ordem exibida, com cabeçalho e nome do arquivo", async () => {
    let blobGerado: Blob | undefined;
    Object.defineProperty(window.URL, "createObjectURL", {
      value: (b: Blob) => {
        blobGerado = b;
        return "blob:csv";
      },
      configurable: true,
    });
    const links: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      links.push(this);
    });
    montar();
    fireEvent.click(screen.getByRole("button", { name: /exportar csv/i }));

    expect(links).toHaveLength(1);
    expect(links[0].download).toBe("tabelas-frete.csv");
    expect(links[0].href).toBe("blob:csv");
    const texto = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsText(blobGerado as Blob);
    });
    expect(texto.split("\n")).toEqual([
      "ID,Transportadora,Estado,Peso Min,Peso Max,Valor/kg,Prazo",
      "tab-1,Transportadora Teste,SP,0,50,3.5,4",
      "tab-2,Transportadora Teste,RJ,0,50,9.9,4",
    ]);
  });

  it("Importar CSV abre o seletor de arquivo", () => {
    const clique = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => {});
    montar();
    fireEvent.click(screen.getByRole("button", { name: /importar csv/i }));
    expect(clique).toHaveBeenCalledTimes(1);
  });

  it("importar arquivo vazio avisa e não cria nada", async () => {
    montar();
    enviar("");
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Arquivo CSV vazio."),
    );
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("importar resume importados e ignorados, aceita CRLF e nome em outra caixa", async () => {
    montar();
    enviar(
      "cab\r\n" +
        "  TRANSPORTADORA teste ,PR,0,10,2.5,7\r\n" +
        "Outra,PR,0,10,2.5,7\r\n" +
        ",PR,0,10,2.5,7\r\n",
    );
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith(
        "Importados 1 registros (2 ignorados).",
      ),
    );
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith({
      transportadora_id: "t-1",
      estado_destino: "PR",
      regiao_destino: "PR",
      peso_min_kg: 0,
      peso_max_kg: 10,
      preco_por_kg: 2.5,
      prazo_dias: 7,
      taxa_fixa: 0,
      ativo: true,
    });
  });

  it("desabilita Importar CSV durante a leitura e libera ao terminar", async () => {
    montar();
    enviar("cab\nTransportadora Teste,SP,0,10,2.5,7\n");
    const botao = screen.getByRole("button", { name: /importar csv/i });
    expect(botao).toBeDisabled();
    await waitFor(() => expect(botao).toBeEnabled());
    expect(toastSuccess).toHaveBeenCalledWith("Importados 1 registros.");
  });

  it("erro de leitura avisa o usuário e libera o botão", async () => {
    class LeitorComErro {
      onload: ((e: unknown) => void) | null = null;
      onerror: (() => void) | null = null;
      readAsText() {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal("FileReader", LeitorComErro);
    montar();
    enviar("qualquer");
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Falha ao ler o arquivo CSV."),
    );
    expect(screen.getByRole("button", { name: /importar csv/i })).toBeEnabled();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("limpa o input após escolher, permitindo reenviar o mesmo arquivo", async () => {
    montar();
    enviar("cab\n");
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    expect(arquivoInput().value).toBe("");
  });
});
