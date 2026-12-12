import { describe, expect, it, vi, afterEach } from "vitest";
import {
  buscarBrasilApi,
  buscarEnderecoPorCep,
  buscarViaCep,
} from "@/lib/rodonaves/cepLookup";

const respostaJson = (body: unknown, ok = true) => ({
  ok,
  json: async () => body,
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("autopreenchimento por CEP", () => {
  it("traduz a resposta do ViaCEP para o formato do formulário", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        respostaJson({
          logradouro: "Avenida Paulista",
          bairro: "Bela Vista",
          localidade: "São Paulo",
          uf: "SP",
        }) as unknown as Response,
      ),
    );

    expect(await buscarViaCep("01310100")).toEqual({
      rua: "Avenida Paulista",
      bairro: "Bela Vista",
      cidade: "São Paulo",
      uf: "SP",
      cep: "01310100",
    });
  });

  it("trata CEP inexistente do ViaCEP como ausência de endereço", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => respostaJson({ erro: true }) as unknown as Response),
    );

    expect(await buscarViaCep("99999999")).toBeNull();
  });

  it("usa a BrasilAPI quando o ViaCEP falha", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("viacep")) return respostaJson({ erro: true });
      return respostaJson({
        street: "Avenida Paulista",
        neighborhood: "Bela Vista",
        city: "São Paulo",
        state: "SP",
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    expect(await buscarEnderecoPorCep("01310100")).toEqual({
      rua: "Avenida Paulista",
      bairro: "Bela Vista",
      cidade: "São Paulo",
      uf: "SP",
      cep: "01310100",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("devolve null quando o provedor responde erro HTTP", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => respostaJson({}, false) as unknown as Response),
    );

    expect(await buscarViaCep("01310100")).toBeNull();
    expect(await buscarBrasilApi("01310100")).toBeNull();
    expect(await buscarEnderecoPorCep("01310100")).toBeNull();
  });

  it("não transforma campos vazios do provedor em string vazia", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        respostaJson({
          logradouro: "",
          bairro: "",
          localidade: "Curitiba",
          uf: "PR",
        }) as unknown as Response,
      ),
    );

    expect(await buscarViaCep("80000000")).toEqual({
      rua: undefined,
      bairro: undefined,
      cidade: "Curitiba",
      uf: "PR",
      cep: "80000000",
    });
  });

  it("para no ViaCEP quando ele responde (sem chamada duplicada)", async () => {
    const fetchMock = vi.fn(async () =>
      respostaJson({
        logradouro: "Rua A",
        bairro: "Centro",
        localidade: "Recife",
        uf: "PE",
      }) as unknown as Response,
    );
    vi.stubGlobal("fetch", fetchMock);

    await buscarEnderecoPorCep("50000000");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
