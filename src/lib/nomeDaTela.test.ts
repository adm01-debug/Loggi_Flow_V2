import { describe, expect, it } from "vitest";
import { nomeDaTela } from "./nomeDaTela";
import { rotas } from "./routes";

describe("nomeDaTela (etapa 121)", () => {
  it("acha o nome de uma rota do menu", () => {
    expect(nomeDaTela("/clientes")).toBe("Clientes");
  });

  it("registro filho herda o nome da lista", () => {
    const nome = nomeDaTela("/envios/abc-123");
    expect(nomeDaTela("/envios")).toBe(nome);
    expect(nome).not.toBeNull();
  });

  it("ignora barra final", () => {
    expect(nomeDaTela("/clientes/")).toBe("Clientes");
  });

  it("devolve null para rota fora do menu", () => {
    expect(nomeDaTela("/rota-que-nao-existe")).toBeNull();
  });

  // As tres listas do menu (secoes, gamificacao e administracao) nasceram em
  // exports separados e so a primeira chegava aqui: 22 telas nao tinham nome e
  // o anuncio caia no titulo da aba, que na SPA ainda era o da tela anterior.
  it("tela de administracao tem nome", () => {
    expect(nomeDaTela("/seguranca")).toBe("Segurança");
    expect(nomeDaTela("/admin/telemetria")).toBe("Telemetria");
    expect(nomeDaTela("/gerenciamento-usuarios")).toBe("Usuários");
  });

  it("tela de gamificacao tem nome", () => {
    expect(nomeDaTela("/ranking")).toBe("Ranking");
    expect(nomeDaTela("/conquistas")).toBe("Conquistas");
  });

  it("lista fora da sidebar tem nome, e o registro filho herda", () => {
    expect(nomeDaTela("/entregas")).toBe("Central de Rastreamento");
    expect(nomeDaTela("/entregas/abc-123")).toBe("Central de Rastreamento");
    expect(nomeDaTela("/rastreamento")).toBe("Central de Rastreamento");
  });

  it("toda rota do registro que nao e redirecionamento tem nome", () => {
    const semNome = rotas
      .filter((rota) => !rota.redirecionaPara && !rota.path.includes(":"))
      .filter((rota) => nomeDaTela(rota.path) === null)
      .map((rota) => rota.path);
    expect(semNome).toEqual([]);
  });

  it("endereco descontinuado nao anuncia: quem anuncia e o destino", () => {
    expect(nomeDaTela("/analytics")).toBeNull();
  });
});
